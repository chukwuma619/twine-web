import { NextResponse } from "next/server";
import { allowCreate, clientKey } from "@/lib/donation-limit";
import { DonationError, createDonation } from "@/lib/donation-server";

const noStore = { "cache-control": "no-store" };

export async function POST(request: Request) {
  if (!allowCreate(clientKey(request))) {
    return NextResponse.json(
      { error: "Too many invoices. Wait a minute and try again." },
      { status: 429, headers: noStore },
    );
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Enter at least 1,000 CKB." },
      { status: 400, headers: noStore },
    );
  }
  if (text.length > 512) {
    return NextResponse.json(
      { error: "Enter at least 1,000 CKB." },
      { status: 400, headers: noStore },
    );
  }
  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    return NextResponse.json(
      { error: "Enter at least 1,000 CKB." },
      { status: 400, headers: noStore },
    );
  }
  const amountCkb =
    isRecord(body) && typeof body.amountCkb === "string" ? body.amountCkb : "";
  try {
    const invoice = await createDonation(amountCkb);
    return NextResponse.json(invoice, { headers: noStore });
  } catch (error) {
    return failure(error);
  }
}

function failure(error: unknown) {
  if (error instanceof DonationError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status, headers: noStore },
    );
  }
  return NextResponse.json(
    { error: "Could not create an invoice. Try again." },
    { status: 503, headers: noStore },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
