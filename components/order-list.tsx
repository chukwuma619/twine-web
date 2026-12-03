import {
  currencyFlag,
  formatAmount,
  formatType,
  shortKey,
  type Listing,
} from "@/lib/book";

const head =
  "px-4 py-3 text-left font-sans text-xs font-normal tracking-[0.04em] text-ink-soft uppercase";
const cell = "px-4 py-4 align-middle font-sans text-sm whitespace-nowrap";
const userCell =
  "px-4 py-4 text-left align-middle font-mono text-sm font-normal whitespace-nowrap text-ink";

export function OrderList({ orders }: { orders: Listing[] }) {
  if (orders.length === 0) {
    return (
      <p className="mt-10 border border-rule bg-cloth-2 px-6 py-10 font-sans text-sm leading-relaxed text-ink-soft">
        Nothing is listed. A seller posts from the app, and the post shows up
        here.
      </p>
    );
  }

  return (
    <div className="mt-10 overflow-x-auto border border-rule">
      <table className="w-full min-w-[56rem] border-collapse">
        <caption className="sr-only">
          Open CKB posts. Taking one happens in the app.
        </caption>
        <thead className="border-b border-rule bg-cloth-2">
          <tr>
            <th scope="col" className={head}>
              Type
            </th>
            <th scope="col" className={head}>
              Currency
            </th>
            <th scope="col" className={head}>
              Price per CKB
            </th>
            <th scope="col" className={head}>
              Available
            </th>
            <th scope="col" className={head}>
              Limits
            </th>
            <th scope="col" className={head}>
              Payment
            </th>
            <th scope="col" className={head}>
              User
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id} className="border-b border-rule last:border-b-0">
              <td className={`${cell} text-ink`}>{formatType(order.type)}</td>
              <td className={cell}>
                <CurrencyCode code={order.currency} />
              </td>
              <td className={`${cell} font-mono text-ink`}>
                {formatAmount(order.price)}
              </td>
              <td className={cell}>
                <span className="block font-mono">
                  {formatAmount(order.available)} CKB
                </span>
                {order.reserved ? (
                  <span className="mt-1 block font-mono text-xs text-ink-soft">
                    {formatAmount(order.reserved)} reserved
                  </span>
                ) : null}
              </td>
              <td className={`${cell} font-mono text-ink-mid`}>
                {formatAmount(order.min)}–{formatAmount(order.max)}
              </td>
              <td className={`${cell} text-ink-mid`}>
                {order.paymentMethod || "—"}
              </td>
              <th scope="row" className={userCell}>
                {order.seller ? (
                  <span title={order.seller}>{shortKey(order.seller)}</span>
                ) : (
                  "—"
                )}
              </th>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CurrencyCode({ code }: { code: string }) {
  const flag = currencyFlag(code);
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      {flag ? (
        <span aria-hidden="true" className="text-base leading-none">
          {flag}
        </span>
      ) : null}
      <span className="font-mono">{code}</span>
    </span>
  );
}
