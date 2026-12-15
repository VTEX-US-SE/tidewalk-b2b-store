import Link from "next/link";

import { formatCents, formatDate } from "@/lib/store/product";
import { orderStatusLabel, type OrderListItem } from "@/lib/store/orders";

import { Pill, statusTone } from "../ui";

export function OrdersTable({ orders, hrefBase = "/orders" }: { orders: OrderListItem[]; hrefBase?: string }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-white">
      <table className="data">
        <thead>
          <tr>
            <th>Order</th>
            <th>Placed</th>
            <th>Placed by</th>
            <th>Status</th>
            <th className="text-right">Units</th>
            <th className="text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.orderId} className="hover:bg-brand-tint/40">
              <td>
                <Link href={`${hrefBase}/${o.orderId}`} className="font-medium text-brand hover:underline">
                  {o.orderId}
                </Link>
              </td>
              <td>{formatDate(o.creationDate)}</td>
              <td className="text-muted">{o.clientName ?? "—"}</td>
              <td>
                <Pill tone={statusTone(o.status)}>{orderStatusLabel(o.status, o.statusDescription)}</Pill>
              </td>
              <td className="text-right">{(o.items ?? []).reduce((n, i) => n + (i?.quantity ?? 0), 0)}</td>
              <td className="text-right font-medium">{formatCents(o.totalValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
