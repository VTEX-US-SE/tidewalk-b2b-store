import Link from "next/link";
import { redirect } from "next/navigation";
import { reorder } from "@/app/actions";
import { Card, OrderStatusBadge, PageHeader, SourceNote, btn } from "@/components/account/ui";
import { visibleOrders } from "@/lib/commerce";
import { getData } from "@/lib/data";
import type { OrderStatus } from "@/lib/domain/types";
import { formatDate, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Orders" };

const STATUSES: OrderStatus[] = ["pending-approval", "approved", "handling", "invoiced", "shipped", "delivered", "rejected"];

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const sp = await searchParams;
  const status = STATUSES.includes(str(sp.status) as OrderStatus) ? (str(sp.status) as OrderStatus) : null;
  const q = str(sp.q).trim().toLowerCase();
  const orders = visibleOrders(s).filter((o) => (!status || o.status === status) && (!q || o.id.toLowerCase().includes(q) || o.tracking?.number.toLowerCase().includes(q) || o.invoice?.number.toLowerCase().includes(q)));
  const internal = s.can.seeAllOrders;
  const platform = internal ? await getData().listPlatformOrders() : null;

  return (
    <div data-capability="09">
      <PageHeader
        capability="Capabilities 4 and 9 · Reorder and order tracking"
        title={internal ? "Orders (internal view)" : "Orders"}
        subtitle={internal ? "All orders of the accounts you serve, with tracking and invoices." : "Orders of your organization unit with status, tracking and invoices."}
      />
      <form className="mb-3 flex flex-wrap items-end gap-2 text-sm" role="search">
        <div className="flex flex-col">
          <label htmlFor="oq" className="text-xs text-slate-600">Order, tracking or invoice number</label>
          <input id="oq" name="q" defaultValue={str(sp.q)} className="rounded-md border border-slate-300 px-2 py-1.5" />
        </div>
        <div className="flex flex-col">
          <label htmlFor="os" className="text-xs text-slate-600">Status</label>
          <select id="os" name="status" defaultValue={status ?? ""} className="rounded-md border border-slate-300 px-2 py-1.5">
            <option value="">All</option>
            {STATUSES.map((x) => <option key={x} value={x}>{x.replace("-", " ")}</option>)}
          </select>
        </div>
        <button className={btn.primary}>Filter</button>
      </form>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="dense w-full text-sm">
          <thead>
            <tr>
              <th>Order</th><th>Date</th>{internal ? <th>Customer</th> : null}<th>Unit</th><th>Placed by</th><th>Status</th>
              <th>Ships from</th><th>Tracking</th><th>Invoice</th><th className="num">Total</th><th />
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan={11} className="py-6 text-center text-slate-500">No orders match.</td></tr>
            ) : orders.map((o) => {
              const placer = world().users.find((u) => u.id === o.placedBy);
              const rep = world().users.find((u) => u.id === o.placedByRepId);
              const canReorder = s.context && o.organizationId === s.context.organization.id && s.can.buy;
              return (
                <tr key={o.id}>
                  <td><Link href={`/orders/${o.id}`} className="font-medium text-tide hover:underline">{o.id}</Link></td>
                  <td>{formatDate(o.createdAt)}</td>
                  {internal ? <td>{world().organizations.find((x) => x.id === o.organizationId)?.name}</td> : null}
                  <td>{world().orgUnits.find((x) => x.id === o.orgUnitId)?.name}</td>
                  <td>{placer?.name}{rep ? <div className="text-xs text-slate-500">via {rep.name}</div> : null}</td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td>{world().distributionCenters.find((d) => d.id === o.distributionCenterId)?.city ?? ""}</td>
                  <td>{o.tracking ? <a href={o.tracking.url} target="_blank" rel="noopener noreferrer" className={btn.link}>{o.tracking.carrier}</a> : <span className="text-slate-400">n/a</span>}</td>
                  <td>{o.invoice ? <Link href={`/orders/${o.id}/invoice`} className={btn.link}>{o.invoice.number}</Link> : <span className="text-slate-400">n/a</span>}</td>
                  <td className="num">{formatUsd(o.total)}</td>
                  <td>
                    {canReorder ? (
                      <form action={reorder}><input type="hidden" name="orderId" value={o.id} /><button className="text-xs text-tide hover:underline">Reorder</button></form>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {platform ? (
        <Card title="Latest orders in the VTEX account (OMS)" className="mt-4">
          {platform.orders.length ? (
            <table className="dense w-full text-sm">
              <thead><tr><th>Order</th><th>Date</th><th>Client</th><th>Status</th><th className="num">Total</th></tr></thead>
              <tbody>
                {platform.orders.map((o) => (
                  <tr key={o.id}><td>{o.id}</td><td>{formatDate(o.createdAt)}</td><td>{o.placedBy}</td><td>{o.history[0]?.note}</td><td className="num">{formatUsd(o.total)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-slate-600">No VTEX account configured, or no orders yet. Demo orders above are kept locally.</p>
          )}
          <SourceNote source={platform.source} error={platform.error} />
        </Card>
      ) : null}
    </div>
  );
}
