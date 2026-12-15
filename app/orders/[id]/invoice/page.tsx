import { b2bGate, BffProblem, read, usd } from "@/components/account/B2bState";
import { PageHeader, btn } from "@/components/account/ui";
import { formatDate } from "@/lib/format";
import type { IdParams } from "@/lib/params";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: IdParams }) {
  const { id } = await params;
  const orderId = decodeURIComponent(id);
  const header = <PageHeader capability="Capability 9 · Order tracking" title={`Invoice for order ${orderId}`} />;
  const g = await b2bGate("this invoice");
  if (!g.ok) return <div data-capability="09">{header}{g.view}</div>;
  const [inv, order] = await Promise.all([read(() => g.bff.getInvoice(orderId)), read(() => g.bff.getOrder(orderId))]);
  if (inv.data === null) return <div data-capability="09">{header}<BffProblem message={inv.error ?? ""} /></div>;

  return (
    <article data-capability="09" className="tw-acc-card max-w-3xl p-8">
      <header className="flex flex-wrap justify-between gap-4">
        <div>
          <p className="text-xl font-bold">TIDEWALK</p>
          <p className="text-xs text-[var(--tw-muted)]">Tidewalk Footwear Co.</p>
        </div>
        <div className="text-right text-sm">
          <p className="font-bold">Invoice {inv.data.number}</p>
          <p>Issued {formatDate(inv.data.issuedAt)}</p>
          <p>Order {inv.data.orderId}</p>
        </div>
      </header>
      {order.data ? (
        <table className="dense mt-6 w-full">
          <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Unit</th><th className="num">Total</th></tr></thead>
          <tbody>{order.data.items.map((i) => <tr key={i.skuId}><td>{i.name}</td><td className="num">{i.quantity}</td><td className="num">{usd(i.unitPriceCents)}</td><td className="num">{usd(i.totalCents)}</td></tr>)}</tbody>
        </table>
      ) : null}
      <p className="mt-6 text-right text-lg font-bold">Amount due {usd(inv.data.amountCents)}</p>
      {order.data ? <p className="text-right text-sm text-[var(--tw-muted)]">Payment: {order.data.paymentMethod}</p> : null}
      {inv.data.url ? <p className="mt-4"><a href={inv.data.url} target="_blank" rel="noopener noreferrer" className={btn.secondary}>Download the invoice file</a></p> : null}
    </article>
  );
}
