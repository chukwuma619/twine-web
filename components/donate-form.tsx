"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import {
  currencyLabel,
  donationAmount,
  type DonationInvoice,
  type DonationStatus,
} from "@/lib/donation";

const PRESETS = ["1000", "5000", "10000", "25000"];
const STORAGE_KEY = "twine-donation";

type InvoiceView = DonationInvoice & { status: DonationStatus };

export function DonateForm() {
  const [amount, setAmount] = useState("1000");
  const invoice = useSyncExternalStore(subscribeInvoice, readInvoice, emptyInvoice);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const paymentHash = invoice?.paymentHash;
  const status = invoice?.status;

  useEffect(() => {
    if (!paymentHash || !status || finished(status)) return;
    const hash = paymentHash;
    let stop = false;

    async function poll() {
      try {
        const response = await fetch(
          `/api/donate/${encodeURIComponent(hash)}`,
          { cache: "no-store" },
        );
        if (stop) return;
        if (response.status === 404) {
          const current = readInvoice();
          if (
            current &&
            current.paymentHash === hash &&
            !finished(current.status) &&
            current.expiresAt * 1000 <= Date.now()
          ) {
            publishInvoice({ ...current, status: "expired" });
          }
          return;
        }
        const body = (await response.json()) as unknown;
        if (stop || !response.ok || !isInvoiceView(body)) return;
        publishInvoice(body);
      } catch {
      }
    }

    const timer = window.setInterval(() => {
      void poll();
    }, 4_000);
    void poll();
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [paymentHash, status]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosen = donationAmount(amount);
    if (!chosen) {
      setError("Enter at least 1,000 CKB.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/donate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountCkb: chosen }),
      });
      const body = (await response.json()) as unknown;
      if (!response.ok) {
        setError(readError(body));
        return;
      }
      if (typeof body !== "object" || body === null) {
        setError("Could not create an invoice. Try again.");
        return;
      }
      const next = { ...(body as Record<string, unknown>), status: "open" as const };
      if (!isInvoiceView(next)) {
        setError("Could not create an invoice. Try again.");
        return;
      }
      publishInvoice(next);
    } catch {
      setError("Could not create an invoice. Try again.");
    } finally {
      setPending(false);
    }
  }

  const valid = donationAmount(amount) !== null;

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <form onSubmit={onSubmit} className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="font-sans text-sm text-ink-soft">Amount</legend>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const pressed = amount === preset;
              return (
                <Button
                  key={preset}
                  type="button"
                  variant={pressed ? "secondary" : "outline"}
                  aria-pressed={pressed}
                  onClick={() => {
                    setAmount(preset);
                    setError(null);
                  }}
                >
                  {Number(preset).toLocaleString("en-US")}
                </Button>
              );
            })}
          </div>
          <label className="flex flex-col gap-2">
            <span className="sr-only">Amount in CKB</span>
            <input
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setError(null);
              }}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={amount.trim().length > 0 && !valid}
              className="h-14 border border-rule bg-transparent px-4 font-sans text-base text-white outline-none focus:border-white aria-invalid:border-cut"
            />
          </label>
          <p className="font-sans text-sm text-ink-soft">At least 1,000 CKB.</p>
        </fieldset>
        <Button type="submit" size="lg" disabled={pending || !valid} className="w-fit">
          {pending ? "Creating" : "Create invoice"}
        </Button>
        {error ? (
          <p role="alert" className="font-sans text-sm text-cut">
            {error}
          </p>
        ) : null}
      </form>

      <div className="border border-rule bg-cloth-2 p-6" aria-live="polite">
        {invoice ? (
          <InvoicePanel invoice={invoice} />
        ) : (
          <p className="font-sans text-sm leading-relaxed text-ink-soft">
            The invoice shows up here, with a code any Fiber wallet can scan.
            The CKB settles in the Twine hub channel.
          </p>
        )}
      </div>
    </div>
  );
}

function InvoicePanel({ invoice }: { invoice: InvoiceView }) {
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const invoiceText = useRef<HTMLParagraphElement>(null);
  const copiedTimer = useRef<number | undefined>(undefined);
  const waiting = invoice.status === "open" || invoice.status === "pending";

  useEffect(() => {
    return () => window.clearTimeout(copiedTimer.current);
  }, []);

  async function copyInvoice() {
    setManualCopy(false);
    try {
      await navigator.clipboard.writeText(invoice.invoice);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
      const node = invoiceText.current;
      if (!node) return;
      window.getSelection()?.selectAllChildren(node);
      setManualCopy(true);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="eyebrow">{statusLabel(invoice.status)}</p>
        <p className="mt-3 font-display text-3xl tracking-[-0.04em]">
          {invoice.amountCkb}{" "}
          <span className="font-sans text-base text-ink-soft">
            {currencyLabel(invoice.currency)}
          </span>
        </p>
        <p className="mt-2 font-sans text-sm text-ink-soft">
          {statusDetail(invoice)}
        </p>
      </div>
      {waiting ? (
        <div className="w-fit bg-white p-3">
          <QRCodeSVG
            value={invoice.invoice}
            size={220}
            bgColor="#ffffff"
            fgColor="#111111"
            level="M"
            marginSize={1}
            title="Donation invoice"
          />
        </div>
      ) : null}
      <p
        ref={invoiceText}
        className="font-mono text-sm leading-relaxed break-all text-ink-mid"
      >
        {invoice.invoice}
      </p>
      {manualCopy ? (
        <p className="font-sans text-sm text-ink-soft">
          Clipboard unavailable. The invoice is selected so you can copy it.
        </p>
      ) : null}
      <Button type="button" variant="outline" onClick={() => void copyInvoice()} className="w-fit">
        {copied ? "Copied" : "Copy invoice"}
      </Button>
    </div>
  );
}

function statusLabel(status: DonationStatus): string {
  switch (status) {
    case "open":
    case "pending":
      return "Waiting for payment";
    case "paid":
      return "Paid";
    case "expired":
      return "Expired";
    case "cancelled":
      return "Cancelled";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function statusDetail(invoice: InvoiceView): string {
  const when = new Date(invoice.expiresAt * 1000).toLocaleString();
  switch (invoice.status) {
    case "open":
    case "pending":
      return `Pay it from any Fiber wallet before ${when}.`;
    case "paid":
      return "Thank you. This donation reached the Twine hub.";
    case "expired":
      return "This invoice expired. Create another one.";
    case "cancelled":
      return "This invoice was cancelled. Create another one.";
    default: {
      const exhaustive: never = invoice.status;
      return exhaustive;
    }
  }
}

function finished(status: DonationStatus): boolean {
  switch (status) {
    case "paid":
    case "expired":
    case "cancelled":
      return true;
    case "open":
    case "pending":
      return false;
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

const invoiceListeners = new Set<() => void>();
let invoiceRaw: string | null = null;
let invoiceCached: InvoiceView | null = null;

function emptyInvoice(): InvoiceView | null {
  return null;
}

function subscribeInvoice(listener: () => void) {
  invoiceListeners.add(listener);
  return () => {
    invoiceListeners.delete(listener);
  };
}

function readInvoice(): InvoiceView | null {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === invoiceRaw) return invoiceCached;
  invoiceRaw = raw;
  invoiceCached = parseInvoice(raw);
  return invoiceCached;
}

function publishInvoice(invoice: InvoiceView) {
  const raw = JSON.stringify(invoice);
  if (raw === invoiceRaw) return;
  invoiceRaw = raw;
  invoiceCached = invoice;
  try {
    sessionStorage.setItem(STORAGE_KEY, raw);
  } catch {
  }
  for (const listener of invoiceListeners) listener();
}

function parseInvoice(raw: string | null): InvoiceView | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isInvoiceView(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function readError(body: unknown): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string" &&
    body.error.length > 0 &&
    body.error.length < 200
  ) {
    return body.error;
  }
  return "Could not create an invoice. Try again.";
}

function isInvoiceView(value: unknown): value is InvoiceView {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.invoice === "string" &&
    typeof record.paymentHash === "string" &&
    typeof record.amountCkb === "string" &&
    typeof record.expiresAt === "number" &&
    typeof record.currency === "string" &&
    isStatus(record.status)
  );
}

function isStatus(value: unknown): value is DonationStatus {
  return (
    value === "open" ||
    value === "paid" ||
    value === "expired" ||
    value === "cancelled" ||
    value === "pending"
  );
}
