import { notFound, redirect } from "next/navigation";
import { visibleOrders } from "@/lib/commerce";
import { formatDate, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import type { IdParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Invoice" };

/** Printable demo invoice. In VTEX, the ERP posts the invoice to OMS and the invoice URL comes from packageAttachment. */
export default async function InvoicePage({ params }: { params: IdParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const { id } = await params;
  const o = visibleOrders(s).find((x) => x.id === id);
  if (!o?.invoice) notFound();
  const unit = world().orgUnits.find((u) => u.id === o.orgUnitId);
  const org = world().organizations.find((x) => x.id === o.organizationId);
  return (
    <article data-capability="09" className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-8 text-sm">
      <header className="flex justify-between">
        <div>
          <p className="text-xl font-bold">Tidewalk Footwear</p>
          <p className="text-slate-500">Wholesale Division · demo invoice</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Invoice {o.invoice.number}</p>
          <p>Issued {formatDate(o.invoice.issuedAt)}</p>
          <p>Order {o.id}</p>
        </div>
      </header>
      <section className="mt-6">
        <p className="text-slate-500">Bill to</p>
        <p>{org?.name}<br />{unit?.name}<br />{unit?.address.street}<br />{unit?.address.city}, {unit?.address.state} {unit?.address.zip}</p>
        <p className="mt-2">Terms: {o.paymentTerm}</p>
      </section>
      <table className="dense mt-6 w-full">
        <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Unit</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {o.lines.map((l) => (
            <tr key={l.skuId}><td>{l.productName}, {l.size} <code className="text-xs">{l.skuId}</code></td><td className="num">{l.quantity}</td><td className="num">{formatUsd(l.unitPrice)}</td><td className="num">{formatUsd(l.total)}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={3} className="text-right font-semibold">Amount due</td><td className="num font-semibold">{formatUsd(o.invoice.amount)}</td></tr></tfoot>
      </table>
      <p className="mt-6 text-xs text-slate-500">Fictional document for a product demo. Not a tax document.</p>
    </article>
  );
}
