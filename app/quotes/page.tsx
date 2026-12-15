import Link from "next/link";
import { b2bGate, BffProblem, Empty, read, usd } from "@/components/account/B2bState";
import { QUOTE_LABELS, quoteTone } from "@/components/account/status";
import { Badge, PageHeader, btn } from "@/components/account/ui";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Quotes" };

export default async function QuotesPage() {
  const header = (
    <PageHeader
      capability="Capability 5 · Quotes"
      title="Quotes"
      subtitle="Save a cart as a quote, negotiate it with your sales rep, then accept it into a locked cart."
      actions={<Link href="/cart" className={btn.primary}>New quote from cart</Link>}
    />
  );
  const g = await b2bGate("your quotes");
  if (!g.ok) return <div data-capability="05">{header}{g.view}</div>;
  const quotes = await read(() => g.bff.listQuotes({ pageSize: 50 }));

  return (
    <div data-capability="05">
      {header}
      {quotes.data === null ? <BffProblem message={quotes.error ?? ""} /> : quotes.data.items.length === 0 ? (
        <Empty>No quotes yet. Add products to the cart and choose &quot;Save cart as quote&quot;.</Empty>
      ) : (
        <table className="dense w-full">
          <thead><tr><th>Quote</th><th>Name</th><th>Status</th><th>Created</th><th>Expires</th><th className="num">Asked</th><th className="num">Offered</th><th className="num">Total</th></tr></thead>
          <tbody>
            {quotes.data.items.map((q) => (
              <tr key={q.id}>
                <td><Link href={`/quotes/${encodeURIComponent(q.id)}`} className={btn.link}>{q.id}</Link></td>
                <td>{q.name}<div className="text-xs text-[var(--tw-muted)]">by {q.createdBy}</div></td>
                <td><Badge tone={quoteTone(q.status)}>{QUOTE_LABELS[q.status] ?? q.status}</Badge></td>
                <td>{formatDate(q.createdAt)}</td>
                <td>{q.expiresAt ? formatDate(q.expiresAt) : "—"}</td>
                <td className="num">{q.requestedDiscountPct}%</td>
                <td className="num">{q.offeredDiscountPct ? `${q.offeredDiscountPct}%` : "—"}</td>
                <td className="num font-semibold">{usd(q.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
