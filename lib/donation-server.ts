import "server-only";
import { connection } from "next/server";

import {
  donationAmount,
  paymentHashOk,
  type DonationInvoice,
  type DonationStatus,
} from "./donation";

export class DonationError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const STATUSES: readonly DonationStatus[] = [
  "open",
  "paid",
  "expired",
  "cancelled",
  "pending",
];

export async function createDonation(amountCkb: string): Promise<DonationInvoice> {
  const amount = donationAmount(amountCkb);
  if (!amount) {
    throw new DonationError("Enter at least 1,000 CKB.", 400);
  }
  const payload = await callDaemon("/donate", {
    method: "POST",
    body: JSON.stringify({ amount_ckb: amount }),
  });
  return readInvoice(payload);
}

export async function donationStatus(paymentHash: string): Promise<DonationInvoice> {
  if (!paymentHashOk(paymentHash)) {
    throw new DonationError("That invoice is not one of ours.", 404);
  }
  const payload = await callDaemon(`/donate/${encodeURIComponent(paymentHash)}`, {
    method: "GET",
  });
  const invoice = readInvoice(payload);
  const status = readStatus(payload);
  return { ...invoice, status };
}

async function callDaemon(path: string, init: { method: string; body?: string }): Promise<unknown> {
  await connection();
  const target = listener(path);
  let response: Response;
  try {
    response = await fetch(target, {
      method: init.method,
      headers: {
        authorization: `Bearer ${token()}`,
        ...(init.body ? { "content-type": "application/json" } : {}),
      },
      body: init.body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    console.error("donation listener did not answer", errorName(error));
    throw new DonationError("Could not create an invoice. Try again.", 503);
  }
  if (response.status === 401) {
    console.error("donation listener rejected the website token");
    throw new DonationError("Donations are not open right now.", 503);
  }
  if (!response.ok) {
    throw new DonationError(messageFor(response.status), publicStatus(response.status));
  }
  return response.json() as Promise<unknown>;
}

function listener(path: string): string {
  const raw = process.env.TWINE_DONATE_URL?.trim();
  if (!raw || !token()) {
    throw new DonationError("Donations are not open right now.", 503);
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    console.error("TWINE_DONATE_URL is not a URL");
    throw new DonationError("Donations are not open right now.", 503);
  }
  const loopback =
    url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "[::1]" || url.hostname === "::1";
  if (url.protocol === "http:" && !loopback) {
    console.error("TWINE_DONATE_URL must be localhost or https");
    throw new DonationError("Donations are not open right now.", 503);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    console.error("TWINE_DONATE_URL must be http or https");
    throw new DonationError("Donations are not open right now.", 503);
  }
  if (url.username || url.password || url.search || url.hash) {
    console.error("TWINE_DONATE_URL must not carry user info or a query");
    throw new DonationError("Donations are not open right now.", 503);
  }
  return new URL(path, url).toString();
}

function token(): string {
  const value = process.env.TWINE_DONATE_TOKEN?.trim() ?? "";
  if (value.length < 32 || /\s/.test(value)) {
    return "";
  }
  return value;
}

function readInvoice(payload: unknown): DonationInvoice {
  if (!isRecord(payload)) {
    throw new DonationError("Could not create an invoice. Try again.", 503);
  }
  const invoice = payload.invoice;
  const paymentHash = payload.payment_hash;
  const amountCkb = payload.amount_ckb;
  const expiresAt = payload.expires_at;
  const currency = payload.currency;
  if (
    typeof invoice !== "string" ||
    invoice.length === 0 ||
    invoice.length > 4096 ||
    controlChars(invoice) ||
    typeof paymentHash !== "string" ||
    !paymentHashOk(paymentHash) ||
    typeof amountCkb !== "string" ||
    donationAmount(amountCkb) === null ||
    typeof expiresAt !== "number" ||
    !Number.isSafeInteger(expiresAt) ||
    typeof currency !== "string" ||
    currency.length === 0 ||
    currency.length > 8
  ) {
    throw new DonationError("Could not create an invoice. Try again.", 503);
  }
  return { invoice, paymentHash, amountCkb, expiresAt, currency };
}

function readStatus(payload: unknown): DonationStatus {
  if (!isRecord(payload) || typeof payload.status !== "string") {
    return "pending";
  }
  const found = STATUSES.find((status) => status === payload.status);
  return found ?? "pending";
}

function publicStatus(status: number): number {
  if (status === 400 || status === 404 || status === 429) return status;
  return 503;
}

function messageFor(status: number): string {
  switch (status) {
    case 400:
      return "Enter at least 1,000 CKB.";
    case 404:
      return "That invoice is not one of ours.";
    case 429:
      return "Too many invoices. Wait a minute and try again.";
    default:
      return "Could not create an invoice. Try again.";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function controlChars(value: string): boolean {
  return [...value].some((char) => {
    const code = char.charCodeAt(0);
    return code < 32 || code === 127;
  });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "Error";
}
