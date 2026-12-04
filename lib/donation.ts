export type DonationStatus = "open" | "paid" | "expired" | "cancelled" | "pending";

export type DonationInvoice = {
  invoice: string;
  paymentHash: string;
  amountCkb: string;
  expiresAt: number;
  currency: string;
  status?: DonationStatus;
};

const AMOUNT = /^\d+(\.\d{1,8})?$/;
const PAYMENT_HASH = /^(?:0x)?[0-9a-fA-F]{64}$/;
const MIN_SHANNONS = BigInt(1000) * BigInt(100_000_000);
const MAX_SHANNONS = BigInt("9223372036854775807");

export function donationAmount(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 20 || !AMOUNT.test(trimmed)) {
    return null;
  }
  const [whole, frac = ""] = trimmed.split(".");
  if (whole.length > 11 || (whole.length > 1 && whole.startsWith("0"))) {
    return null;
  }
  const shannons =
    BigInt(whole) * BigInt(100_000_000) + BigInt(frac.padEnd(8, "0"));
  if (shannons < MIN_SHANNONS || shannons > MAX_SHANNONS) {
    return null;
  }
  return trimmed;
}

export function paymentHashOk(value: string): boolean {
  return PAYMENT_HASH.test(value);
}

export function currencyLabel(currency: string): string {
  if (currency === "Fibt") return "testnet CKB";
  if (currency === "Fibb") return "CKB";
  if (currency === "Fibd") return "devnet CKB";
  return currency;
}
