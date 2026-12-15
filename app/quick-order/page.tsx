import Link from "next/link";
import { reorder } from "@/app/actions";
import { b2bGate, BffProblem, read, usd } from "@/components/account/B2bState";
import { statusTone } from "@/components/account/status";
import { Badge, Card, PageHeader, btn } from "@/components/account/ui";
import { EmptyState } from "@/components/site";
import { QuickOrderForm } from "@/components/QuickOrderForm";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Quick order" };

export default async function QuickOrderPage() {
  const header = (
    <PageHeader
      capability="Capability 4 · Bulk and repeat orders"
      title="Quick order"
      subtitle="Upload a spreadsheet, paste rows from an email or a sheet, or type one SKU. The BFF checks each row against your contract."
      actions={<a href="/quick-order/template.csv" className={btn.secondary} download>Download CSV template</a>}
    />
  );
  const g = await b2bGate("quick order");
  if (!g.ok) return <div data-capability="04">{header}{g.view}</div>;
  const past = await read(() => g.bff.listOrders({ pageSize: 6 }));

  return (
    <div data-capability="04">
      {header}
      <div className="grid gap-4 xl:grid-cols-[1fr_26rem]">
        <QuickOrderForm />
        <Card title="Reorder from past orders">
          {past.data === null ? <BffProblem message={past.error ?? ""} /> : past.data.items.length === 0 ? <EmptyState kind="empty" resource="orders" compact /> : (
            <table className="dense w-full">
              <thead><tr><th>Order</th><th>Date</th><th className="num">Total</th><th /></tr></thead>
              <tbody>
                {past.data.items.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/orders/${encodeURIComponent(o.id)}`} className={btn.link}>{o.id}</Link><div><Badge tone={statusTone(o.status)}>{o.statusLabel}</Badge></div></td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td className="num">{usd(o.totalCents)}</td>
                    <td><form action={reorder}><input type="hidden" name="orderId" value={o.id} /><button className={btn.secondary}>Reorder</button></form></td>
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
