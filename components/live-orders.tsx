import Link from "next/link";
import { Suspense } from "react";
import { OrderList } from "@/components/order-list";
import { getOrders, type Listing } from "@/lib/book";

const moreLink =
  "mt-6 inline-block font-sans text-sm font-semibold tracking-tight text-ink-soft underline decoration-ink/20 underline-offset-4 transition-colors hover:text-cord hover:decoration-cord focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-cord";

export function BookSection() {
  return (
    <section id="book" className="section">
      <div className="shell">
        <p className="eyebrow">The book</p>
        <h2 className="section-title">Posts on the relay.</h2>
        <p className="lede mt-5">
          Open listings from the public desk. Taking one, the chat, and the
          Fiber lock happen in the app.
        </p>
        <Suspense fallback={<OrderBookFallback />}>
          <LiveOrders limit={6} moreHref="/book" />
        </Suspense>
      </div>
    </section>
  );
}

export function OrderBookFallback() {
  return (
    <div
      className="mt-10 h-40 animate-pulse border border-rule bg-cloth-2"
      aria-hidden="true"
    />
  );
}

export async function LiveOrders({
  limit,
  moreHref,
}: {
  limit?: number;
  moreHref?: string;
}) {
  let orders: Listing[];
  try {
    orders = await getOrders();
  } catch {
    return (
      <p className="mt-10 border border-rule bg-cloth-2 px-6 py-10 font-sans text-sm leading-relaxed text-ink-soft">
        The relay did not answer. The book is on Nostr, and the app reads it
        too.
      </p>
    );
  }

  const shown = limit === undefined ? orders : orders.slice(0, limit);
  const rest = orders.length - shown.length;

  return (
    <>
      <OrderList orders={shown} />
      {rest > 0 && moreHref ? (
        <Link href={moreHref} className={moreLink}>
          All {orders.length} posts
        </Link>
      ) : null}
    </>
  );
}
