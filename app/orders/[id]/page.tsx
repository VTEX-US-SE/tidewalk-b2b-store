import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { reorder } from "@/app/actions";
import { Alert, Badge, Card, OrderStatusBadge, PageHeader, btn } from "@/components/account/ui";
import { visibleOrders } from "@/lib/commerce";
import type { OrderStatus } from "@/lib/domain/types";
import { formatDateTime, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { str, type IdParams, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "approved", label: "Approved" },
  { status: "handling", label: "In handling" },
  { status: "invoiced", label: "Invoiced" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

export default async function OrderPage({ params, searchParams }: { params: IdParams; searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const { id } = await params;
  const sp = await searchParams;
  const o = visibleOrders(s).find((x) => x.id === id);
  if (!o) notFound();
  const unit = world().orgUnits.find((u) => u.id === o.orgUnitId);
  const org = world().organizations.find((x) => x.id === o.organizationId);
  const dc = world().distributionCenters.find((d) => d.id === o.distributionCenterId);
  const placer = world().users.find((u) => u.id === o.placedBy);
  const rep = world().users.find((u) => u.id === o.placedByRepId);
  const reached = new Set(o.history.map((h) => h.status));
  const costCenter = unit?.costCenters.find((c) => c.id === o.costCenterId);

  return (
    <div data-capability="09">
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-slate-500"><Link href="/orders" className="hover:underline">Orders</Link> / {o.id}</nav>
      <PageHeader
        capability="Capability 9 · Order tracking"
        title={`Order ${o.id}`}
        subtitle={<span className="flex flex-wrap items-center gap-2"><OrderStatusBadge status={o.status} /> Placed {formatDateTime(o.createdAt)} by {placer?.name}{rep ? <Badge tone="tide">via sales rep {rep.name}</Badge> : null}{o.quoteId ? <Link href={`/quotes/${o.quoteId}`} className={btn.link}>from quote {o.quoteId}</Link> : null}</span>}
        actions={s.context?.organization.id === o.organizationId && s.can.buy ? (
          <form action={reorder}><input type="hidden" name="orderId" value={o.id} /><button className={btn.secondary}>Reorder</button></form>
        ) : null}
      />
      {str(sp.placed) ? (
        o.status === "pending-approval"
          ? <Alert tone="amber">Order received and waiting for approval: {o.approval?.reason}.</Alert>
          : <Alert tone="green">Order placed and auto-approved.</Alert>
      ) : null}

      {o.status === "rejected" ? (
        <Alert tone="red">Rejected. {o.history[o.history.length - 1]?.note}</Alert>
      ) : (
        <ol className="mb-4 grid grid-cols-5 gap-1 text-center text-xs" aria-label="Order progress">
          {STEPS.map((step) => {
            const done = reached.has(step.status);
            return (
              <li key={step.status} className={`rounded px-1 py-2 ${done ? "bg-tide text-white" : "bg-slate-100 text-slate-500"}`} aria-current={o.status === step.status ? "step" : undefined}>
                {step.label}
              </li>
            );
          })}
        </ol>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="dense w-full text-sm">
              <thead><tr><th>Item</th><th>SKU</th><th className="num">Qty</th><th className="num">List</th><th className="num">Price</th><th className="num">Total</th></tr></thead>
              <tbody>
                {o.lines.map((l) => (
                  <tr key={l.skuId}>
                    <td>{l.productName}<div className="text-xs text-slate-500">{l.size}</div></td>
                    <td><code className="text-xs">{l.skuId}</code></td>
                    <td className="num">{l.quantity}</td>
                    <td className="num text-slate-500">{formatUsd(l.listUnitPrice)}</td>
                    <td className="num">{formatUsd(l.unitPrice)}</td>
                    <td className="num">{formatUsd(l.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={5} className="text-right text-slate-500">Discounts</td><td className="num text-emerald-700">-{formatUsd(o.discountTotal)}</td></tr>
                <tr><td colSpan={5} className="text-right font-semibold">Total</td><td className="num font-semibold">{formatUsd(o.total)}</td></tr>
              </tfoot>
            </table>
          </div>
          <Card title="History">
            <ol className="space-y-2 text-sm">
              {o.history.map((h, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-44 shrink-0 text-slate-500">{formatDateTime(h.at)}</span>
                  <span><OrderStatusBadge status={h.status} /> {h.note}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <aside className="space-y-4">
          <Card title="Shipping and tracking">
            <dl className="grid gap-1 text-sm">
              <dt className="text-slate-500">Ship to</dt>
              <dd>{org?.name}<br />{unit?.name}<br />{unit?.address.street}, {unit?.address.city}, {unit?.address.state} {unit?.address.zip}</dd>
              <dt className="mt-2 text-slate-500">Ships from</dt>
              <dd>{dc ? `${dc.name}, ${dc.city}, ${dc.state}` : "n/a"}</dd>
              <dt className="mt-2 text-slate-500">Tracking</dt>
              <dd>{o.tracking ? <a href={o.tracking.url} target="_blank" rel="noopener noreferrer" className={btn.link}>{o.tracking.carrier} {o.tracking.number}</a> : "Available once shipped"}</dd>
            </dl>
          </Card>
          <Card title="Billing">
            <dl className="grid gap-1 text-sm">
              <dt className="text-slate-500">Payment terms</dt><dd>{o.paymentTerm}</dd>
              <dt className="mt-2 text-slate-500">Cost center</dt><dd>{costCenter ? `${costCenter.code} · ${costCenter.name}` : o.costCenterId}</dd>
              <dt className="mt-2 text-slate-500">Invoice</dt>
              <dd>{o.invoice ? <Link href={`/orders/${o.id}/invoice`} className={btn.link}>{o.invoice.number} ({formatUsd(o.invoice.amount)})</Link> : "Issued at shipment"}</dd>
            </dl>
          </Card>
          {o.approval ? (
            <Card title="Approval">
              <p className="text-sm">{o.approval.reason}</p>
              {o.approval.decidedBy ? <p className="mt-1 text-xs text-slate-500">Decided by {world().users.find((u) => u.id === o.approval?.decidedBy)?.name} on {formatDateTime(o.approval.decidedAt!)}</p> : null}
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
