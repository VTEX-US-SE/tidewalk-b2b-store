import Link from "next/link";
import { reorder } from "@/app/actions";
import { b2bGate, BffProblem, Empty, read, usd } from "@/components/account/B2bState";
import { statusTone } from "@/components/account/status";
import { Alert, Badge, PageHeader, btn, input } from "@/components/account/ui";
import { formatDate } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";

export const metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const status = str(sp.status);
  const page = Math.max(1, Number(str(sp.page)) || 1);
  const header = (
    <PageHeader
      capability="Capabilities 4 and 9 · Reorder and order tracking"
      title="Orders"
      subtitle="Your organization's orders from VTEX, with status, tracking and invoices. Reorder puts an order's items back in the cart."
    />
  );
  const g = await b2bGate("your orders");
  if (!g.ok) return <div data-capability="09">{header}{g.view}</div>;
  const orders = await read(() => g.bff.listOrders({ status: status || undefined, page, pageSize: 25 }));

  return (
    <div data-capability="09">
      {header}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}
      <form className="mb-3 flex flex-wrap items-end gap-2" role="search">
        <label className="text-sm">Status<br />
          <select name="status" defaultValue={status} className={input}>
            <option value="">All</option>
            <option value="waiting-for-authorization">Waiting for approval</option>
            <option value="ready-for-handling">Ready for handling</option>
            <option value="handling">Handling</option>
            <option value="invoiced">Invoiced</option>
            <option value="canceled">Canceled</option>
          </select>
        </label>
        <button className={btn.secondary}>Filter</button>
      </form>
      {orders.data === null ? <BffProblem message={orders.error ?? ""} /> : orders.data.items.length === 0 ? <Empty>No orders yet.</Empty> : (
        <>
          <table className="dense w-full">
            <thead><tr><th>Order</th><th>Date</th><th>Unit</th><th>Placed by</th><th>Status</th><th>Ships from</th><th className="num">Total</th><th /></tr></thead>
            <tbody>
              {orders.data.items.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/orders/${encodeURIComponent(o.id)}`} className={btn.link}>{o.id}</Link></td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>{o.unitName}</td>
                  <td>{o.placedBy}{o.placedByRep ? <div className="text-xs text-[var(--tw-muted)]">via {o.placedByRep}</div> : null}</td>
                  <td><Badge tone={statusTone(o.status)}>{o.statusLabel}</Badge></td>
                  <td>{o.warehouseId ?? "—"}</td>
                  <td className="num font-semibold">{usd(o.totalCents)}</td>
                  <td>
                    <form action={reorder}><input type="hidden" name="orderId" value={o.id} /><button className={btn.secondary}>Reorder</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav aria-label="Pages" className="mt-3 flex gap-2 text-sm">
            {page > 1 ? <Link className={btn.link} href={`/orders?page=${page - 1}${status ? `&status=${status}` : ""}`}>Previous</Link> : null}
            <span className="text-[var(--tw-muted)]">Page {page} · {orders.data.total} orders</span>
            {page * orders.data.pageSize < orders.data.total ? <Link className={btn.link} href={`/orders?page=${page + 1}${status ? `&status=${status}` : ""}`}>Next</Link> : null}
          </nav>
        </>
      )}
    </div>
  );
}
