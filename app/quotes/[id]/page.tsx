import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { Breadcrumb, Card, PageSkeleton, Pill, statusTone } from "@/components/store/ui";
import { QUOTE_QUERY, type B2BQuote } from "@/lib/graphql/operations";
import { formatCents, formatDate } from "@/lib/store/product";
import { gqlOrNull, requireViewer } from "@/lib/store/server";

import { CommentForm, QuoteActions } from "./QuoteActions";

export const metadata: Metadata = { title: "Quote" };

export default function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AccountShell>
      <Suspense fallback={<PageSkeleton />}>
        <QuoteDetail params={params} />
      </Suspense>
    </AccountShell>
  );
}

async function QuoteDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireViewer(`/quotes/${id}`);
  const data = await gqlOrNull<{ quote: B2BQuote | null }>(QUOTE_QUERY, { id }).catch(() => null);
  const q = data?.quote;
  if (!q) notFound();
  const savings = q.items.reduce((s, i) => s + (i.listUnitPriceCents - i.unitPriceCents) * i.quantity, 0);

  return (
    <>
      <Breadcrumb items={[{ label: "Quotes", href: "/quotes" }, { label: q.label || q.id.slice(0, 8) }]} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl text-ink">{q.label || "Quote"}</h1>
        <Pill tone={statusTone(q.status)}>{q.status.replace(/([a-z])([A-Z])/g, "$1 $2")}</Pill>
      </div>
      {q.warnings.length > 0 && (
        <p className="mb-4 rounded-md bg-warning-bg p-3 text-sm text-warning">Some items changed since this quote was created ({q.warnings.join(", ")}).</p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card>
            <div className="overflow-x-auto">
              <table className="data">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">List</th>
                    <th className="text-right">Quoted</th>
                    <th className="text-right">Discount</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {q.items.map((i) => (
                    <tr key={`${i.skuId}-${i.seller}`}>
                      <td>
                        <p className="font-medium text-ink">{i.name ?? `SKU ${i.skuId}`}</p>
                        <p className="text-xs text-muted">SKU {i.skuId}</p>
                      </td>
                      <td className="text-right">{i.quantity}</td>
                      <td className="text-right text-muted">{formatCents(i.listUnitPriceCents)}</td>
                      <td className="text-right font-medium">{formatCents(i.unitPriceCents)}</td>
                      <td className="text-right">{i.discountPct > 0 ? <span className="text-success">{i.discountPct}%</span> : "—"}</td>
                      <td className="text-right font-medium">{formatCents(i.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="font-display text-lg text-ink">Conversation</h2>
            {q.description && <p className="mt-2 rounded-md bg-panel p-3 text-sm text-body">{q.description}</p>}
            <ul className="mt-4 space-y-3">
              {q.comments.length === 0 && <li className="text-sm text-muted">No messages yet.</li>}
              {q.comments.map((c) => (
                <li key={c.id} className={`max-w-[85%] rounded-lg p-3 text-sm ${c.mine ? "ml-auto bg-brand text-white" : "bg-panel text-body"}`}>
                  <p>{c.content}</p>
                  <p className={`mt-1 text-[11px] ${c.mine ? "text-brand-pale" : "text-muted"}`}>
                    {c.authorType === "Admin" ? "Tidewalk sales" : c.mine ? "You" : "Your organization"} · {formatDate(c.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
            <CommentForm id={q.id} />
          </Card>
        </div>
        <div className="space-y-4">
          <Card className="p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Units</dt>
                <dd>{q.totalQuantity}</dd>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Savings</dt>
                  <dd>{formatCents(savings)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
                <dt>Total</dt>
                <dd>{formatCents(q.totalCents)}</dd>
              </div>
              <div className="flex justify-between pt-2 text-xs text-muted">
                <dt>Created</dt>
                <dd>{formatDate(q.createdAt)}</dd>
              </div>
              <div className="flex justify-between text-xs text-muted">
                <dt>Expires</dt>
                <dd>{formatDate(q.expiresAt)}</dd>
              </div>
              {q.declineReason && <p className="rounded-md bg-danger-bg p-2 text-xs text-danger">Declined: {q.declineReason}</p>}
            </dl>
          </Card>
          <QuoteActions id={q.id} perms={{ canSubmit: q.canSubmit, canRetract: q.canRetract, canDecline: q.canDecline, canConvert: q.canConvert }} />
        </div>
      </div>
    </>
  );
}
