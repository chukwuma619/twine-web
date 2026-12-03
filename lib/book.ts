import { cacheLife, cacheTag } from "next/cache";
import { nip19, verifyEvent, type Event } from "nostr-tools";

/** Official desk. A new app install offers this key and relay. */
const DESK_NPUB =
  "npub1dg302h2mvtqr4a6nhe6r6g4293hvha8udyn6yg7h9hmczr9cgk6skza5m4";
const DESK_RELAY = "wss://relay.backr.site";
const ORDER_KIND = 31420;

export type PostType = "sell" | "buy";

export type Listing = {
  id: string;
  type: PostType;
  price: string;
  currency: string;
  available: string;
  min: string;
  max: string;
  paymentMethod: string;
  reserved: string | null;
  seller: string;
  updatedAt: number;
  tradable: boolean;
};

export async function getOrders(): Promise<Listing[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("twine-book");

  const author = deskPubkey();
  const events = await readRelay(author);
  return listingsFrom(events, author);
}

function deskPubkey(): string {
  const decoded = nip19.decode(DESK_NPUB);
  if (decoded.type !== "npub") {
    throw new Error("The desk key is not an npub.");
  }
  return decoded.data;
}

function readRelay(author: string): Promise<Event[]> {
  return new Promise((resolve, reject) => {
    const events: Event[] = [];
    let settled = false;
    const ws = new WebSocket(DESK_RELAY);
    const timer = setTimeout(() => {
      fail(new Error("The relay did not answer."));
    }, 8000);

    function finish() {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(events);
      ws.close();
    }

    function fail(error: Error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
      ws.close();
    }

    ws.addEventListener("open", () => {
      ws.send(
        JSON.stringify([
          "REQ",
          "twine-book",
          { kinds: [ORDER_KIND], authors: [author], limit: 500 },
        ]),
      );
    });

    ws.addEventListener("message", (message) => {
      const frame = parseFrame(message.data);
      if (!frame) return;
      const [type, sub, payload] = frame;
      if (type === "EVENT" && sub === "twine-book" && isEvent(payload)) {
        events.push(payload);
        return;
      }
      if (type === "EOSE" && sub === "twine-book") finish();
    });

    ws.addEventListener("error", () => {
      fail(new Error("The relay did not answer."));
    });

    ws.addEventListener("close", () => {
      if (settled) return;
      if (events.length > 0) finish();
      else fail(new Error("The relay did not answer."));
    });
  });
}

function parseFrame(data: unknown): unknown[] | null {
  const text =
    typeof data === "string"
      ? data
      : data instanceof ArrayBuffer
        ? new TextDecoder().decode(data)
        : data instanceof Uint8Array
          ? new TextDecoder().decode(data)
          : null;
  if (text === null) return null;
  try {
    const frame = JSON.parse(text) as unknown;
    return Array.isArray(frame) ? frame : null;
  } catch {
    return null;
  }
}

function isEvent(value: unknown): value is Event {
  if (typeof value !== "object" || value === null) return false;
  const event = value as Record<string, unknown>;
  return (
    event.kind === ORDER_KIND &&
    typeof event.id === "string" &&
    typeof event.pubkey === "string" &&
    typeof event.sig === "string" &&
    typeof event.content === "string" &&
    typeof event.created_at === "number" &&
    Array.isArray(event.tags)
  );
}

function listingsFrom(events: Event[], author: string): Listing[] {
  const latest = new Map<string, { at: number; listing: Listing | null }>();

  for (const event of events) {
    if (event.pubkey !== author || !verifyEvent({ ...event })) continue;
    const parsed = readOrder(event);
    if (!parsed) continue;
    const current = latest.get(parsed.id);
    if (!current || event.created_at >= current.at) {
      latest.set(parsed.id, { at: event.created_at, listing: parsed.listing });
    }
  }

  return [...latest.values()]
    .flatMap((item) => (item.listing ? [item.listing] : []))
    .sort(compareListings);
}

function readOrder(event: Event): { id: string; listing: Listing | null } | null {
  const id = tagValue(event.tags, "d");
  if (!id) return null;

  let body: unknown;
  try {
    body = JSON.parse(event.content) as unknown;
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  if (text(record.order_id) !== id) return null;

  const status = text(record.status);
  const type = postType(record.side);
  if (status === "canceled") return { id, listing: null };
  if (status !== "open" || !type) return null;

  const maker = text(record.maker_nostr_pubkey);
  const available = text(record.available_ckb);
  const currency = currencyCode(record.fiat_currency);
  const price = text(record.price_per_ckb);
  const min = text(record.min);
  const max = text(record.max);
  if (!maker || !available || !currency || !price || !min || !max) {
    return null;
  }

  const amount = Number(available);
  const reserved = text(record.reserved_ckb);
  const reservedAmount = reserved === null ? 0 : Number(reserved);

  return {
    id,
    listing: {
      id,
      type,
      price,
      currency,
      available,
      min,
      max,
      paymentMethod: text(record.payment_method) ?? "",
      reserved:
        reserved !== null && Number.isFinite(reservedAmount) && reservedAmount > 0
          ? reserved
          : null,
      seller: sellerNpub(maker),
      updatedAt: event.created_at,
      tradable: !Number.isFinite(amount) || amount > 0,
    },
  };
}

function compareListings(a: Listing, b: Listing): number {
  if (a.tradable !== b.tradable) return a.tradable ? -1 : 1;
  const currency = a.currency.localeCompare(b.currency);
  if (currency !== 0) return currency;
  if (a.type !== b.type) return a.type === "sell" ? -1 : 1;
  const price =
    a.type === "buy"
      ? Number(b.price) - Number(a.price)
      : Number(a.price) - Number(b.price);
  if (price !== 0 && Number.isFinite(price)) return price;
  if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
  const size = Number(b.available) - Number(a.available);
  if (size !== 0 && Number.isFinite(size)) return size;
  return a.seller.localeCompare(b.seller) || a.id.localeCompare(b.id);
}

function postType(value: unknown): PostType | null {
  const side = text(value);
  if (side === "sell" || side === "buy") return side;
  return null;
}

export function formatType(type: PostType): string {
  switch (type) {
    case "sell":
      return "Sell";
    case "buy":
      return "Buy";
    default: {
      const unknown: never = type;
      return unknown;
    }
  }
}

function sellerNpub(hex: string): string {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return "";
  try {
    return nip19.npubEncode(hex.toLowerCase());
  } catch {
    return "";
  }
}

function tagValue(tags: string[][], name: string): string | null {
  for (const tag of tags) {
    if (tag[0] === name && typeof tag[1] === "string" && tag[1].trim()) {
      return tag[1].trim();
    }
  }
  return null;
}

function currencyCode(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  return /^[A-Za-z]{3}$/.test(raw) ? raw.toUpperCase() : raw;
}

const regions = new Intl.DisplayNames("en", { type: "region" });

export function currencyFlag(code: string): string | null {
  if (!/^[A-Z]{3}$/.test(code)) return null;
  const country = code.slice(0, 2);
  const name = regions.of(country);
  if (
    !name ||
    name === country ||
    name.startsWith("Pseudo") ||
    name === "Unknown Region" ||
    name === "Outlying Oceania"
  ) {
    return null;
  }
  return [...country]
    .map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65))
    .join("");
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function formatAmount(raw: string): string {
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  const fraction = raw.split(".")[1] ?? "";
  const digits = fraction.replace(/0+$/, "").length;
  return new Intl.NumberFormat("en-US", {
    useGrouping: true,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function shortKey(npub: string): string {
  if (npub.length <= 20) return npub;
  return `${npub.slice(0, 12)}…${npub.slice(-4)}`;
}
