import Link from "next/link";
import { redirect } from "next/navigation";
import { reorder } from "@/app/actions";
import { QuickOrderForm } from "@/components/QuickOrderForm";
import { Card, OrderStatusBadge, PageHeader, btn } from "@/components/account/ui";
import { visibleOrders } from "@/lib/commerce";
import { formatDate, formatUsd } from "@/lib/format";
import { getSession } from "@/lib/session";
import { catalogQuery } from "@/lib/commerce";
import { getData } from "@/lib/data";

export const metadata = { title: "Quick order" };

export default async function QuickOrderPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.context) redirect("/assisted");
  const examples = (await getData().searchProducts(catalogQuery(s.context))).products.filter((p) => !p.isNew).flatMap((p) => p.skus.slice(0, 1).map((k) => k.id)).slice(0, 3);
  const past = visibleOrders(s).filter((o) => o.organizationId === s.context!.organization.id).slice(0, 6);

  return (
    <div data-capability="04">
      <PageHeader
        capability="Capability 4 · Bulk and repeat orders"
        title="Quick order"
        subtitle="Upload a spreadsheet, paste rows from an email or a sheet, or type one SKU. Rows are checked against your contract's assortment."
        actions={<a href="/quick-order/template.csv" className={btn.secondary} download>Download CSV template</a>}
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_26rem]">
        <QuickOrderForm examples={examples} />
        <Card title="Reorder from past orders">
          {past.length === 0 ? (
            <p className="text-sm text-slate-600">No past orders for this organization.</p>
          ) : (
            <table className="dense w-full text-sm">
              <thead><tr><th>Order</th><th>Date</th><th className="num">Total</th><th /></tr></thead>
              <tbody>
                {past.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/orders/${o.id}`} className="font-medium hover:underline">{o.id}</Link><div><OrderStatusBadge status={o.status} /></div></td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td className="num">{formatUsd(o.total)}</td>
                    <td>
                      <form action={reorder}>
                        <input type="hidden" name="orderId" value={o.id} />
                        <button className={`${btn.secondary} py-1 text-xs`}>Reorder</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
