import Link from "next/link";
import type { ReactNode } from "react";
import { reorder } from "@/app/actions";
import { QuickOrderForm } from "@/components/QuickOrderForm";
import { Button } from "@/components/site/Button";
import { formatDate, formatUsd } from "@/lib/format";
import type { DashboardView, Viewer } from "./b2b-view";
import { ConnectNote } from "./ConnectState";

/**
 * The B2B home's account block: what a buyer acts on before browsing. Each
 * panel traces to one capability (data-capability) and reads only BFF data;
 * a panel without data shows why (BFF not connected, signed out, failed).
 */
export function AccountDashboard({ v, d }: { v: Viewer; d: DashboardView }) {
  const s = v.session;
  const ctx = s?.context ?? null;
  const st = v.state;
  const attention = (d.approvals?.length ?? 0) + (d.quotes?.length ?? 0);
  const limit = d.credit?.limitCents ?? null;
  const muted = { color: "var(--tw-muted)" };

  return (
    <section aria-labelledby="dash-title" className="tw-container" style={{ paddingTop: 24, paddingBottom: 8 }}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12px] uppercase tracking-[0.12em]" style={muted}>
            {ctx ? [ctx.organization.profile, ctx.unit.name, ctx.priceList.name].filter(Boolean).join(" · ") : "Wholesale account"}
          </p>
          <h1 id="dash-title" className="text-[26px] font-medium uppercase leading-tight tracking-tight md:text-[32px]">
            {ctx?.organization.name || (s ? `Welcome, ${s.user.name.split(" ")[0]}` : "Your wholesale account")}
          </h1>
          {s?.isImpersonating ? <p className="mt-1 text-[13px]" style={{ color: "var(--tw-red-dark)" }}>You are ordering on behalf of {ctx?.organization.name}.</p> : null}
        </div>
        <div className="flex flex-wrap gap-2 text-[13px]">
          {s?.can.sell && !ctx ? <Button href="/assisted" variant="dark">Shop for a customer</Button> : <Button href="/catalog" variant="dark">Shop the catalog</Button>}
          {s ? <Button href="/orders" variant="secondary">Track orders</Button> : <Button href="/login" variant="secondary">Sign in</Button>}
        </div>
      </div>

      {!s ? (
        <div data-capability="01">
          <ConnectNote state={st} what="your account: quick order, reorders, quotes, approvals, credit and allocations" compact={false} />
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Panel title="Quick order" capability="04" className="lg:col-span-5"
          action={<Link href="/quick-order" className="underline underline-offset-2">CSV upload</Link>}>
          {s?.can.buy ? (
            <>
              <p className="mb-2 text-[12px]" style={muted}>One SKU and quantity per line.</p>
              <QuickOrderForm compact />
            </>
          ) : s ? <p className="text-[13px]" style={muted}>Your role can view prices but not place orders.</p> : <ConnectNote state={st} what="quick order" />}
        </Panel>

        <Panel title="Buy again" capability="04" className="lg:col-span-4"
          action={s ? <Link href="/orders" className="underline underline-offset-2">All orders</Link> : undefined}>
          {d.orders === null ? <ConnectNote state={st} what="your recent orders" /> : d.orders.length === 0 ? (
            <p className="text-[13px]" style={muted}>No orders yet. Your first order will show here.</p>
          ) : (
            <ul className="divide-y divide-[var(--tw-gray-100)]">
              {d.orders.map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-3 py-2 text-[13px]" data-capability="09">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link href={`/orders/${o.id}`} className="font-bold hover:underline">{o.id}</Link>
                      <span className="rounded-[24px] bg-[var(--tw-gray-100)] px-2 py-0.5 text-[11px]">{o.statusLabel}</span>
                    </p>
                    <p className="text-[12px]" style={muted}>{formatDate(o.createdAt)} · {o.unitName} · {formatUsd(o.totalCents)}</p>
                  </div>
                  {s?.can.buy ? (
                    <form action={reorder}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <Button type="submit" variant="secondary" size="sm">Reorder</Button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={`Needs your action${attention ? ` (${attention})` : ""}`} capability="05" className="lg:col-span-3">
          {d.quotes === null && d.approvals === null ? <ConnectNote state={st} what="quotes and approvals" /> : (
            <ul className="space-y-2 text-[13px]">
              {(d.approvals ?? []).map((a) => (
                <li key={a.orderId} data-capability="07" className="flex items-center justify-between gap-2">
                  <Link href="/approvals" className="hover:underline">Approve {a.orderId}</Link>
                  <span className="tabular-nums">{formatUsd(a.totalCents)}</span>
                </li>
              ))}
              {(d.quotes ?? []).map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-2">
                  <Link href={`/quotes/${q.id}`} className="truncate hover:underline">{q.name || q.id}</Link>
                  <span className="text-[11px]">{q.status === "Reviewed" ? "Rep replied" : "Draft"}</span>
                </li>
              ))}
              {attention === 0 ? <li style={muted}>Nothing waiting for you.</li> : null}
            </ul>
          )}
          {s ? <Link href="/quotes" className="mt-3 inline-block text-[12px] underline underline-offset-2">All quotes</Link> : null}
        </Panel>

        <Panel title="Credit and terms" capability="02" className="lg:col-span-4">
          {d.credit === null ? <ConnectNote state={st} what="your credit limit and payment terms" /> : (
            <dl className="grid grid-cols-2 gap-y-1 text-[13px]">
              <dt style={muted}>Credit limit</dt>
              <dd className="text-right tabular-nums">{limit === null ? "Not set" : formatUsd(limit)}</dd>
              <dt style={muted}>Payment terms</dt>
              <dd className="text-right">{d.credit.paymentTerms.length ? d.credit.paymentTerms.join(" / ") : "Not set"}</dd>
              <dt style={muted}>Price table</dt>
              <dd className="text-right">{ctx?.priceList.name || "Not set"}</dd>
            </dl>
          )}
        </Panel>

        <Panel title="Distribution centers" capability="10" className="lg:col-span-4"
          action={s ? <Link href="/distribution" className="underline underline-offset-2">Coverage</Link> : undefined}>
          {d.dcs === null ? <ConnectNote state={st} what="the distribution centers that serve you" /> : d.dcs.length === 0 ? (
            <p className="text-[13px]" style={muted}>No distribution centers configured.</p>
          ) : (
            <ul className="space-y-1 text-[13px]">
              {d.dcs.map((dc) => <li key={dc.id}><strong>{dc.name}</strong> <span style={muted}>· serves the {dc.serves}</span></li>)}
            </ul>
          )}
        </Panel>

        <Panel title="New-style allocation" capability="08" className="lg:col-span-4"
          action={s?.can.sell ? <Link href="/quotas" className="underline underline-offset-2">Quotas</Link> : undefined}>
          {d.quotas === null ? <ConnectNote state={st} what="new-product allocations" /> : d.quotas.length === 0 ? (
            <p className="text-[13px]" style={muted}>No new styles allocated this season.</p>
          ) : (
            <ul className="space-y-1 text-[13px]">
              {d.quotas.slice(0, 4).map((q) => (
                <li key={q.productId} className="flex justify-between gap-2">
                  <span className="truncate">{q.productName}</span>
                  <span className="tabular-nums" style={{ color: q.remaining > 0 ? undefined : "var(--tw-red-dark)" }}>{q.remaining}/{q.allocated} pairs</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      )}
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
        <h2 className="font-semibold uppercase tracking-[0.08em]">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
