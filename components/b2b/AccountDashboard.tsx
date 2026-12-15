import Link from "next/link";
import type { ReactNode } from "react";
import { reorder } from "@/app/actions";
import { QuickOrderForm } from "@/components/QuickOrderForm";
import { Button } from "@/components/site/Button";
import { OrderStatusBadge, QuoteStatusBadge } from "@/components/ui";
import type { DistributionCenter, Order, Quote, SavedCart, User } from "@/lib/domain/types";
import { formatDate, formatUsd } from "@/lib/format";

/**
 * The B2B home's first block: what a buyer acts on before browsing. Each panel
 * traces to one capability (data-capability).
 */
export function AccountDashboard({
  orgName, profile, unitName, priceListName, isImpersonating, actingAsName, canBuy,
  quickOrderExamples, recentOrders, quotes, approvals, savedCarts,
  credit, paymentTerms, dc, dcEta, rep,
}: {
  orgName: string;
  profile: string;
  unitName: string;
  priceListName: string;
  isImpersonating: boolean;
  actingAsName?: string;
  canBuy: boolean;
  quickOrderExamples: string[];
  recentOrders: Order[];
  quotes: Quote[];
  approvals: Order[];
  savedCarts: SavedCart[];
  credit: { limit: number; open: number };
  paymentTerms: string[];
  dc: DistributionCenter;
  dcEta: string;
  rep: User | null;
}) {
  const available = Math.max(0, credit.limit - credit.open);
  const usedPct = credit.limit ? Math.min(100, Math.round((credit.open / credit.limit) * 100)) : 0;
  const attention = approvals.length + quotes.length;

  return (
    <section aria-labelledby="dash-title" className="tw-container" style={{ paddingTop: 24, paddingBottom: 8 }}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12px] uppercase tracking-[0.12em] text-black/60">{profile} · {unitName} · {priceListName}</p>
          <h1 id="dash-title" className="text-[26px] font-medium uppercase leading-tight tracking-tight md:text-[32px]">{orgName}</h1>
          {isImpersonating ? <p className="mt-1 text-[13px] text-[#b4472f]">Your sales rep is ordering on behalf of {actingAsName}.</p> : null}
        </div>
        <div className="flex flex-wrap gap-2 text-[13px]">
          <Button href="/catalog" variant="dark">Shop the catalog</Button>
          <Button href="/orders" variant="secondary">Track orders</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Panel title="Quick order" capability="04" className="lg:col-span-5"
          action={<Link href="/quick-order" className="underline underline-offset-2">CSV upload</Link>}>
          {canBuy ? (
            <>
              <p className="mb-2 text-[12px] text-black/60">One SKU and quantity per line. Quantities round to the case pack.</p>
              <QuickOrderForm compact examples={quickOrderExamples} />
            </>
          ) : <p className="text-[13px] text-black/60">Your role can view prices but not place orders.</p>}
        </Panel>

        <Panel title="Buy again" capability="04" className="lg:col-span-4"
          action={<Link href="/orders" className="underline underline-offset-2">All orders</Link>}>
          {recentOrders.length === 0 ? <p className="text-[13px] text-black/60">No orders yet. Your first order will show here.</p> : (
            <ul className="divide-y divide-black/10">
              {recentOrders.slice(0, 3).map((o) => {
                const pairs = o.lines.reduce((n, l) => n + l.quantity, 0);
                const names = [...new Set(o.lines.map((l) => l.productName))];
                return (
                  <li key={o.id} className="flex items-start justify-between gap-3 py-2 text-[13px]">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <Link href={`/orders/${o.id}`} className="font-semibold hover:underline">{o.id}</Link>
                        <OrderStatusBadge status={o.status} />
                      </p>
                      <p className="truncate text-black/70" title={names.join(", ")}>{names.slice(0, 2).join(", ")}{names.length > 2 ? ` +${names.length - 2} more` : ""}</p>
                      <p className="text-[12px] text-black/50">{formatDate(o.createdAt)} · {pairs.toLocaleString("en-US")} pairs · {formatUsd(o.total)}</p>
                    </div>
                    {canBuy ? (
                      <form action={reorder}>
                        <input type="hidden" name="orderId" value={o.id} />
                        <Button type="submit" variant="secondary" size="sm">Reorder</Button>
                      </form>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title={`Needs your action${attention ? ` (${attention})` : ""}`} capability="05" className="lg:col-span-3">
          <ul className="space-y-2 text-[13px]">
            {approvals.map((o) => (
              <li key={o.id} data-capability="07" className="flex items-center justify-between gap-2">
                <Link href="/approvals" className="hover:underline">Approve order {o.id}</Link>
                <span className="tabular-nums">{formatUsd(o.total)}</span>
              </li>
            ))}
            {quotes.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-2">
                <Link href={`/quotes/${q.id}`} className="truncate hover:underline">{q.id} {q.name}</Link>
                <QuoteStatusBadge status={q.status} />
              </li>
            ))}
            {savedCarts.slice(0, 2).map((c) => (
              <li key={c.id} data-capability="04" className="flex items-center justify-between gap-2">
                <Link href="/lists" className="truncate hover:underline">List: {c.name}</Link>
                <span className="text-[12px] text-black/50">{c.lines.reduce((n, l) => n + l.quantity, 0)} pairs</span>
              </li>
            ))}
            {attention + savedCarts.length === 0 ? <li className="text-black/60">Nothing waiting for you.</li> : null}
          </ul>
          <Link href="/quotes" className="mt-3 inline-block text-[12px] underline underline-offset-2">All quotes</Link>
        </Panel>

        <Panel title="Credit and terms" capability="02" className="lg:col-span-4">
          <dl className="grid grid-cols-2 gap-y-1 text-[13px]">
            <dt className="text-black/60">Credit limit</dt><dd className="text-right tabular-nums">{formatUsd(credit.limit)}</dd>
            <dt className="text-black/60">Open balance</dt><dd className="text-right tabular-nums">{formatUsd(credit.open)}</dd>
            <dt className="font-semibold">Available</dt><dd className="text-right font-semibold tabular-nums">{formatUsd(available)}</dd>
            <dt className="text-black/60">Payment terms</dt><dd className="text-right">{paymentTerms.join(" / ")}</dd>
          </dl>
          <div className="mt-2 h-1.5 bg-black/10" role="progressbar" aria-label="Credit used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usedPct}>
            <div className={`h-1.5 ${usedPct > 85 ? "bg-[#c23a32]" : "bg-black"}`} style={{ width: `${usedPct}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-black/50">{usedPct}% of the limit in use</p>
        </Panel>

        <Panel title="Ships from" capability="10" className="lg:col-span-4"
          action={<Link href="/distribution" className="underline underline-offset-2">Coverage</Link>}>
          <p className="text-[15px] font-semibold">{dc.name}</p>
          <p className="text-[13px] text-black/70">{dc.city}, {dc.state} · serves the {dc.serves} region</p>
          <p className="mt-2 text-[13px]">Delivery to {unitName}: <strong>{dcEta}</strong></p>
          <p className="text-[12px] text-black/50">Out-of-stock sizes can ship from the other DC, with a longer lead time.</p>
        </Panel>

        <Panel title="Your sales rep" capability="06" className="lg:col-span-4">
          {rep ? (
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--tw-ink)] text-[14px] font-semibold text-white">
                {rep.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
              </span>
              <div className="min-w-0 text-[13px]">
                <p className="font-semibold">{rep.name}</p>
                <p className="text-black/60">{rep.title}</p>
                <p className="mt-1"><a href={`mailto:${rep.email}`} className="underline underline-offset-2">{rep.email}</a></p>
                {rep.phone ? <p><a href={`tel:${rep.phone.replace(/\D/g, "")}`} className="underline underline-offset-2">{rep.phone}</a></p> : null}
                <p className="mt-1 text-[12px] text-black/50">Can place orders and counter quotes for you.</p>
              </div>
            </div>
          ) : <p className="text-[13px] text-black/60">No rep assigned. Contact customer operations.</p>}
        </Panel>
      </div>
    </section>
  );
}

function Panel({ title, capability, className = "", action, children }: {
  title: string;
  capability: string;
  className?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section data-capability={capability} className={`min-w-0 rounded-[4px] border border-[var(--tw-gray-300)] bg-white p-4 ${className}`}>
      <header className="mb-3 flex items-center justify-between gap-2 text-[12px]">
        <h2 className="font-semibold uppercase tracking-[0.08em] text-black">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
