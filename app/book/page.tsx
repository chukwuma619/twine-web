import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveOrders, OrderBookFallback } from "@/components/live-orders";

export const metadata: Metadata = {
  title: "Book",
  description:
    "Open CKB posts on the Twine desk. The posts are public on Nostr. Taking one happens in the app.",
};

export default function BookPage() {
  return (
    <main id="top" className="flex-1">
      <div className="shell py-14 sm:py-20 lg:py-24">
        <h1 className="display">
          <span className="block">The book.</span>
        </h1>
        <p className="lede mt-6">
          These posts are on the public Nostr relay. This site can show them.
          Taking a post, the chat, and the Fiber lock happen in the app.
        </p>
        <Suspense fallback={<OrderBookFallback />}>
          <LiveOrders />
        </Suspense>
      </div>
    </main>
  );
}
