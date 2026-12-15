import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, PageHeader, QuoteStatusBadge } from "@/components/account/ui";
import { buyerContextForQuote } from "@/lib/quote-pricing";
import { visibleQuotes } from "@/lib/quotes";
import { formatDate, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { getSession } from "@/lib/session";

export const metadata = { title: "Quotes" };

export default async function QuotesPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const quotes = visibleQuotes(s);
  const rows = await Promise.all(quotes.map(async (q) => ({ q, priced: await buyerContextForQuote(q) })));

  return (
    <div data-capability="05">
      <PageHeader
        capability="Capabilities 5 and 6 · Quotes and assisted selling"
        title="Quotes"
        subtitle={s.can.sell ? "Quotes from your accounts. Open one to counter-offer." : "Save a cart as a quote from the cart page, then negotiate it with your sales rep."}
      />
      {rows.length === 0 ? (
        <Card><p className="text-sm text-slate-600">No quotes yet.</p></Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="dense w-full text-sm">
            <thead><tr><th>Quote</th><th>Customer</th><th>Created</th><th>Status</th><th className="num">Asked</th><th className="num">Offered</th><th className="num">Value</th><th>Last note</th></tr></thead>
            <tbody>
              {rows.map(({ q, priced }) => {
                const last = q.notes[q.notes.length - 1];
                return (
                  <tr key={q.id}>
                    <td><Link href={`/quotes/${q.id}`} className="font-medium text-tide hover:underline">{q.id}</Link><div className="text-xs">{q.name}</div></td>
                    <td>{world().organizations.find((o) => o.id === q.organizationId)?.name}</td>
                    <td>{formatDate(q.createdAt)}<div className="text-xs text-slate-500">{world().users.find((u) => u.id === q.createdBy)?.name}</div></td>
                    <td><QuoteStatusBadge status={q.status} /></td>
                    <td className="num">{q.requestedDiscountPct}%</td>
                    <td className="num">{q.discountPct}%</td>
                    <td className="num">{priced ? formatUsd(priced.total) : "n/a"}</td>
                    <td className="max-w-xs truncate text-xs text-slate-600">{last ? `${world().users.find((u) => u.id === last.by)?.name}: ${last.text}` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
