import { acceptQuote, acknowledgeQuote, addQuoteNote, counterQuote, declineQuote, requestChanges, submitQuote } from "@/app/actions";
import { b2bGate, BffProblem, read, usd } from "@/components/account/B2bState";
import { QUOTE_LABELS, quoteTone } from "@/components/account/status";
import { Alert, Badge, Card, PageHeader, btn, input } from "@/components/account/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { str, type IdParams, type SearchParams } from "@/lib/params";

export const metadata = { title: "Quote" };

export default async function QuotePage({ params, searchParams }: { params: IdParams; searchParams: SearchParams }) {
  const { id } = await params;
  const quoteId = decodeURIComponent(id);
  const sp = await searchParams;
  const header = <PageHeader capability="Capability 5 · Quotes" title={`Quote ${quoteId}`} />;
  const g = await b2bGate("this quote");
  if (!g.ok) return <div data-capability="05">{header}{g.view}</div>;
  const r = await read(() => g.bff.getQuote(quoteId));
  if (r.data === null) return <div data-capability="05">{header}<BffProblem message={r.error ?? ""} /></div>;
  const q = r.data;
  const rep = g.session.can.sell;
  const hidden = <input type="hidden" name="quoteId" value={q.id} />;
  const list = q.items.reduce((n, i) => n + i.listUnitPriceCents * i.quantity, 0);

  return (
    <div data-capability="05">
      <PageHeader
        capability="Capability 5 · Quotes"
        title={q.name}
        subtitle={<>Quote {q.id} · version {q.version} · created {formatDate(q.createdAt)} by {q.createdBy}{q.expiresAt ? ` · expires ${formatDate(q.expiresAt)}` : ""} <Badge tone={quoteTone(q.status)}>{QUOTE_LABELS[q.status] ?? q.status}</Badge></>}
        actions={
          <>
            {!rep && q.status === "Draft" ? <form action={submitQuote}>{hidden}<button className={btn.primary}>Submit to sales rep</button></form> : null}
            {rep && q.status === "Requested" ? <form action={acknowledgeQuote}>{hidden}<button className={btn.primary}>Start review</button></form> : null}
            {!rep && q.status === "Reviewed" ? <form action={acceptQuote}>{hidden}<button className={btn.primary}>Accept and go to cart</button></form> : null}
            {!rep && q.status === "Reviewed" ? <form action={requestChanges}>{hidden}<button className={btn.secondary}>Ask again</button></form> : null}
          </>
        }
      />
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card title="Items">
            <table className="dense w-full">
              <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">List</th><th className="num">Quoted</th><th className="num">Total</th></tr></thead>
              <tbody>
                {q.items.map((i) => (
                  <tr key={i.skuId}><td>{i.name}<div className="text-xs text-[var(--tw-muted)]">{i.skuId}</div></td><td className="num">{i.quantity}</td><td className="num">{usd(i.listUnitPriceCents)}</td><td className="num">{usd(i.quotedUnitPriceCents)}</td><td className="num">{usd(i.quotedUnitPriceCents * i.quantity)}</td></tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={4} className="num">At list prices</td><td className="num">{usd(list)}</td></tr>
                <tr><td colSpan={4} className="num font-bold">Quote total</td><td className="num font-bold">{usd(q.totalCents)}</td></tr>
              </tfoot>
            </table>
            <p className="mt-2 text-sm">Asked: <strong>{q.requestedDiscountPct}%</strong> · Offered: <strong>{q.offeredDiscountPct ? `${q.offeredDiscountPct}%` : "—"}</strong></p>
          </Card>
          {rep && q.status === "InReview" ? (
            <Card title="Counter-offer">
              <form action={counterQuote} className="flex flex-wrap items-end gap-2">
                {hidden}
                <label className="text-sm">Discount %<br /><input name="discountPct" type="number" min={0} max={90} step={0.5} defaultValue={q.requestedDiscountPct} className={`${input} w-24`} /></label>
                <label className="flex-1 text-sm">Note to the buyer<br /><input name="note" className={`${input} w-full`} placeholder="e.g. 10% is our best for this volume" /></label>
                <button className={btn.primary}>Send offer</button>
              </form>
            </Card>
          ) : null}
          {!["Declined", "Expired", "ConvertedToCart"].includes(q.status) ? (
            <form action={declineQuote} className="flex items-center gap-2">
              {hidden}
              <input name="note" className={`${input} flex-1`} placeholder="Reason (optional)" aria-label="Reason for declining" />
              <button className={btn.danger}>Decline quote</button>
            </form>
          ) : null}
        </div>
        <Card title="Conversation">
          <ol className="space-y-3 text-sm">
            {q.comments.length === 0 ? <li className="text-[var(--tw-muted)]">No messages yet.</li> : null}
            {q.comments.map((c) => (
              <li key={c.id}><strong>{c.author}</strong> <span className="text-xs text-[var(--tw-muted)]">{formatDateTime(c.createdAt)}</span><p>{c.text}</p></li>
            ))}
          </ol>
          <form action={addQuoteNote} className="mt-3 space-y-2">
            {hidden}
            <label className="sr-only" htmlFor="text">Message</label>
            <textarea id="text" name="text" rows={3} className={`${input} w-full`} placeholder="Write a message" />
            <button className={btn.secondary}>Send</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
