import Link from "next/link";
import { reorder } from "@/app/actions";
import { b2bGate, BffProblem, read, usd } from "@/components/account/B2bState";
import { statusTone } from "@/components/account/status";
import { Alert, Badge, Card, PageHeader, btn } from "@/components/account/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { str, type IdParams, type SearchParams } from "@/lib/params";

export const metadata = { title: "Order" };

export default async function OrderPage({ params, searchParams }: { params: IdParams; searchParams: SearchParams }) {
  const { id } = await params;
  const orderId = decodeURIComponent(id);
  const sp = await searchParams;
  const header = <PageHeader capability="Capability 9 · Order tracking" title={`Order ${orderId}`} />;
  const g = await b2bGate("this order");
  if (!g.ok) return <div data-capability="09">{header}{g.view}</div>;
  const o = await read(() => g.bff.getOrder(orderId));
  if (o.data === null) return <div data-capability="09">{header}<BffProblem message={o.error ?? ""} /></div>;
  const order = o.data;

  return (
    <div data-capability="09">
      <PageHeader
        capability="Capability 9 · Order tracking"
        title={`Order ${order.id}`}
        subtitle={<>Placed {formatDateTime(order.createdAt)} by {order.placedBy}{order.placedByRep ? ` (via ${order.placedByRep})` : ""}. <Badge tone={statusTone(order.status)}>{order.statusLabel}</Badge></>}
        actions={<form action={reorder}><input type="hidden" name="orderId" value={order.id} /><button className={btn.primary}>Reorder</button></form>}
      />
      {str(sp.placed) ? <Alert tone="green">Order placed. It shows here as VTEX processes it.</Alert> : null}
      {order.approval ? (
        <Alert tone="amber">
          Approval: {order.approval.reason} ({order.approval.rule}) · steps:{" "}
          {order.approval.steps.map((st) => `${st}${order.approval!.approvedSteps.includes(st) ? " ✓" : ""}`).join(" → ")}
          {order.approval.decidedBy ? ` · decided by ${order.approval.decidedBy}` : ""}
        </Alert>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <Card title="Items">
          <table className="dense w-full">
            <thead><tr><th>Item</th><th>SKU</th><th className="num">Qty</th><th className="num">Unit</th><th className="num">Total</th></tr></thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.skuId}><td>{i.name}</td><td>{i.skuId}</td><td className="num">{i.quantity}</td><td className="num">{usd(i.unitPriceCents)}</td><td className="num">{usd(i.totalCents)}</td></tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4} className="num">Subtotal</td><td className="num">{usd(order.totals.subtotalCents)}</td></tr>
              <tr><td colSpan={4} className="num">Discounts</td><td className="num">-{usd(order.totals.discountCents)}</td></tr>
              <tr><td colSpan={4} className="num">Shipping</td><td className="num">{usd(order.totals.shippingCents)}</td></tr>
              <tr><td colSpan={4} className="num font-bold">Total</td><td className="num font-bold">{usd(order.totals.totalCents)}</td></tr>
            </tfoot>
          </table>
        </Card>
        <div className="space-y-4">
          <Card title="Shipping and tracking">
            <p className="text-sm">Ships from <strong>{order.warehouseId ?? "—"}</strong> · paid by {order.paymentMethod}</p>
            {order.packages.length === 0 ? <p className="mt-2 text-sm text-[var(--tw-muted)]">Tracking and invoice appear once the order is invoiced.</p> : (
              <ul className="mt-2 space-y-2 text-sm">
                {order.packages.map((p) => (
                  <li key={p.invoiceNumber}>
                    Invoice <Link href={`/orders/${encodeURIComponent(order.id)}/invoice`} className={btn.link}>{p.invoiceNumber}</Link> · {formatDate(p.issuedAt)}
                    {p.trackingNumber ? (
                      <div>{p.courier ?? "Carrier"}: {p.trackingUrl ? <a href={p.trackingUrl} target="_blank" rel="noopener noreferrer" className={btn.link}>{p.trackingNumber}</a> : p.trackingNumber}</div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="History">
            <ol className="space-y-2 text-sm">
              {order.history.map((h, i) => (
                <li key={i}><Badge tone={statusTone(h.status)}>{h.status}</Badge> <span className="text-xs text-[var(--tw-muted)]">{formatDateTime(h.at)}</span><div>{h.note}{h.by ? ` · ${h.by}` : ""}</div></li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
