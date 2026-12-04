import { NextResponse } from "next/server";
import { allowStatus, clientKey } from "@/lib/donation-limit";
import { DonationError, donationStatus } from "@/lib/donation-server";

const noStore = { "cache-control": "no-store" };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ paymentHash: string }> },
) {
  if (!allowStatus(clientKey(request))) {
    return NextResponse.json(
      { error: "Too many invoices. Wait a minute and try again." },
      { status: 429, headers: noStore },
    );
  }
  const { paymentHash } = await params;
  try {
    const invoice = await donationStatus(decodeURIComponent(paymentHash));
    return NextResponse.json(invoice, { headers: noStore });
  } catch (error) {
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
}
