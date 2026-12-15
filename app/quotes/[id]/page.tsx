import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { acceptQuote, addQuoteNote, counterQuote, declineQuote, requestChanges, submitQuote } from "@/app/actions";
import { Alert, Badge, Card, PageHeader, QuoteStatusBadge, btn, input } from "@/components/account/ui";
import { evaluateApproval } from "@/lib/domain/approval";
import { formatDateTime, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { str, type IdParams, type SearchParams } from "@/lib/params";
import { buyerContextForQuote } from "@/lib/quote-pricing";
import { visibleQuotes } from "@/lib/quotes";
import { getSession } from "@/lib/session";

export default async function QuotePage({ params, searchParams }: { params: IdParams; searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const { id } = await params;
  const sp = await searchParams;
  const q = visibleQuotes(s).find((x) => x.id === id);
  if (!q) notFound();
  const priced = await buyerContextForQuote(q);
  const asked = await buyerContextForQuote(q, q.requestedDiscountPct);
  const tier = await buyerContextForQuote(q, 0);
  const org = world().organizations.find((o) => o.id === q.organizationId);
  const isRep = s.can.sell && s.user.accountIds?.includes(q.organizationId);
  const buyerSide = !isRep && (s.user.organizationId === q.organizationId);
  const repActing = s.isImpersonating && s.buyer?.organizationId === q.organizationId;
  const canOrder = (buyerSide || repActing) && s.context?.organization.id === q.organizationId && s.can.buy;
  const approval = priced ? evaluateApproval({ total: priced.total, discountPct: q.discountPct }, priced.ctx.unit) : null;
  const open = !["ordered", "declined"].includes(q.status);

  return (
    <div data-capability="05">
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-slate-500"><Link href="/quotes" className="hover:underline">Quotes</Link> / {q.id}</nav>
      <PageHeader
        capability="Capability 5 · Quotes"
        title={q.name}
        subtitle={<span className="flex flex-wrap items-center gap-2"><QuoteStatusBadge status={q.status} /> {q.id} · {org?.name} · created by {world().users.find((u) => u.id === q.createdBy)?.name}</span>}
      />
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="dense w-full text-sm">
              <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Tier price</th><th className="num">Quoted</th><th className="num">Total</th></tr></thead>
              <tbody>
                {(priced?.lines ?? []).map((l) => (
                  <tr key={l.skuId}>
                    <td>{l.productName}<div className="text-xs text-slate-500">{l.size} · <code>{l.skuId}</code></div></td>
                    <td className="num">{l.quantity}</td>
                    <td className="num text-slate-500">{formatUsd(tier?.lines.find((t) => t.skuId === l.skuId)?.unitPrice ?? l.unitPrice)}</td>
                    <td className="num">{formatUsd(l.unitPrice)}</td>
                    <td className="num">{formatUsd(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Card title="Negotiation">
            <ol className="space-y-3">
              {q.notes.map((n, i) => {
                const author = world().users.find((u) => u.id === n.by);
                const fromRep = author?.roles.includes("sales-rep");
                return (
                  <li key={i} className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${fromRep ? "ml-auto bg-teal-50" : "bg-slate-100"}`}>
                    <p className="text-xs text-slate-500">{author?.name}{fromRep ? " (Tidewalk)" : ""} · {formatDateTime(n.at)}</p>
                    <p>{n.text}</p>
                  </li>
                );
              })}
              {q.notes.length === 0 ? <li className="text-sm text-slate-500">No messages yet.</li> : null}
            </ol>
            {open ? (
              <form action={addQuoteNote} className="mt-3 flex gap-2">
                <input type="hidden" name="quoteId" value={q.id} />
                <label className="sr-only" htmlFor="note">Message</label>
                <input id="note" name="text" required placeholder="Write a message" className={`${input} flex-1`} />
                <button className={btn.secondary}>Send</button>
              </form>
            ) : null}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card title="Terms">
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-slate-500">Tier subtotal</dt><dd className="text-right">{tier ? formatUsd(tier.total) : "n/a"}</dd>
              <dt className="text-slate-500">Buyer asked</dt><dd className="text-right">{q.requestedDiscountPct}% ({asked ? formatUsd(asked.total) : "n/a"})</dd>
              <dt className="text-slate-500">Rep offer</dt><dd className="text-right">{q.discountPct}%</dd>
              <dt className="font-semibold">Quote total</dt><dd className="text-right font-semibold">{priced ? formatUsd(priced.total) : "n/a"}</dd>
            </dl>
            {approval?.outcome === "pending-approval" && open ? (
              <p className="mt-3 rounded bg-amber-50 p-2 text-xs text-amber-900">If accepted, the order goes to approval: {approval.reasons.join("; ")}.</p>
            ) : null}
            {q.orderId ? <p className="mt-3 text-sm">Ordered as <Link href={`/orders/${q.orderId}`} className={btn.link}>{q.orderId}</Link>.</p> : null}
          </Card>

          {q.status === "draft" && (buyerSide || repActing) ? (
            <Card title="Submit to your sales rep">
              <form action={submitQuote} className="grid gap-2">
                <input type="hidden" name="quoteId" value={q.id} />
                <label className="text-xs text-slate-600" htmlFor="qn">Quote name</label>
                <input id="qn" name="name" defaultValue={q.name} className={input} />
                <label className="text-xs text-slate-600" htmlFor="qd">Discount you are asking for (%)</label>
                <input id="qd" name="requestedDiscountPct" type="number" min={0} max={50} step={0.5} defaultValue={10} className={`${input} w-28`} />
                <label className="text-xs text-slate-600" htmlFor="qnote">Note</label>
                <textarea id="qnote" name="note" rows={2} className={input} />
                <button className={btn.primary} disabled={q.lines.length === 0}>Submit quote</button>
              </form>
            </Card>
          ) : null}

          {isRep && ["submitted", "countered"].includes(q.status) ? (
            <Card title={<span>Counter-offer <Badge tone="tide">Sales rep</Badge></span>}>
              <form action={counterQuote} className="flex items-end gap-2">
                <input type="hidden" name="quoteId" value={q.id} />
                <div className="flex flex-col">
                  <label className="text-xs text-slate-600" htmlFor="cd">Discount off tier prices (%)</label>
                  <input id="cd" name="discountPct" type="number" min={0} max={50} step={0.5} defaultValue={q.discountPct || Math.min(q.requestedDiscountPct, 8)} className={`${input} w-28`} />
                </div>
                <button className={btn.primary}>Send offer</button>
              </form>
              <p className="mt-2 text-xs text-slate-500">The unit&apos;s discount limit is {priced?.ctx.unit.discountLimitPct}%: above it, the order needs the buyer&apos;s approver.</p>
            </Card>
          ) : null}

          {q.status === "countered" && (buyerSide || repActing) ? (
            <Card title="Respond to the offer">
              {canOrder && s.context ? (
                <form action={acceptQuote} className="grid gap-2">
                  <input type="hidden" name="quoteId" value={q.id} />
                  <label className="text-xs text-slate-600" htmlFor="acc">Cost center</label>
                  <select id="acc" name="costCenterId" className={input}>
                    {s.context.unit.costCenters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
                  </select>
                  <label className="text-xs text-slate-600" htmlFor="apt">Payment terms</label>
                  <select id="apt" name="paymentTerm" className={input}>
                    {s.context.contract.paymentTerms.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <button className={btn.primary}>Accept and place order</button>
                </form>
              ) : (
                <p className="text-sm text-slate-600">Switch to the quote&apos;s organization unit to place the order.</p>
              )}
              <form action={requestChanges} className="mt-3 flex items-end gap-2">
                <input type="hidden" name="quoteId" value={q.id} />
                <div className="flex flex-col">
                  <label className="text-xs text-slate-600" htmlFor="rc">Counter with (%)</label>
                  <input id="rc" name="requestedDiscountPct" type="number" min={0} max={50} step={0.5} defaultValue={q.requestedDiscountPct} className={`${input} w-24`} />
                </div>
                <button className={btn.secondary}>Ask again</button>
              </form>
            </Card>
          ) : null}

          {open && (isRep || buyerSide || repActing) ? (
            <form action={declineQuote}>
              <input type="hidden" name="quoteId" value={q.id} />
              <button className={btn.danger}>Decline quote</button>
            </form>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
