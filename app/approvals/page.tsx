import Link from "next/link";
import { redirect } from "next/navigation";
import { decideOrder } from "@/app/actions";
import { Alert, Card, OrderStatusBadge, PageHeader, btn, input } from "@/components/account/ui";
import { approvalQueue, approverRoleOf } from "@/lib/commerce";
import { demo } from "@/lib/data/demo-store";
import { formatDateTime, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Approvals" };

export default async function ApprovalsPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const sp = await searchParams;
  if (!s.can.approve) {
    return (
      <div data-capability="07">
        <PageHeader capability="Capability 7 · Approval workflow" title="Approvals" />
        <Alert tone="blue">Your role has no approval permission (storefront resource ApproveOrders). Sign in as an organization approver or manager (e.g. Jordan Reyes, Riley Chen) or as Tidewalk&apos;s sales admin (Pat Quinn).</Alert>
      </div>
    );
  }
  const role = approverRoleOf(s);
  const queue = approvalQueue(s);
  const scope = demo().orders.filter((o) => role === "sales-admin" || o.organizationId === s.user.organizationId);
  const decided = scope.filter((o) => o.approval?.decidedBy).slice(0, 8);
  const units = world().orgUnits.filter((u) => role === "sales-admin" || u.organizationId === s.user.organizationId);

  return (
    <div data-capability="07">
      <PageHeader
        capability="Capability 7 · Approval workflow"
        title="Approval queue"
        subtitle={role === "sales-admin"
          ? "Tidewalk sales admin step: orders whose negotiated discount is over the organization's limit, across every account."
          : "Organization approver step: your organization's orders over the order limit. Mirrors a VTEX buying policy with a sequential workflow (effectType 2)."}
      />
      {str(sp.error) ? <Alert tone="red">That order can&apos;t be decided by you or is no longer pending.</Alert> : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          {queue.length === 0 ? <Card><p className="text-sm text-slate-600">Nothing to approve.</p></Card> : null}
          {queue.map((o) => (
            <Card key={o.id} title={<span><Link href={`/orders/${o.id}`} className="text-tide hover:underline">{o.id}</Link> · {world().orgUnits.find((u) => u.id === o.orgUnitId)?.name}</span>} actions={<OrderStatusBadge status={o.status} />}>
              <div className="grid gap-2 text-sm md:grid-cols-3">
                <p><span className="text-slate-500">Placed by</span><br />{world().users.find((u) => u.id === o.placedBy)?.name}{o.placedByRepId ? ` (via ${world().users.find((u) => u.id === o.placedByRepId)?.name})` : ""}</p>
                <p><span className="text-slate-500">When</span><br />{formatDateTime(o.createdAt)}</p>
                <p><span className="text-slate-500">Total</span><br /><strong>{formatUsd(o.total)}</strong> ({o.lines.reduce((n, l) => n + l.quantity, 0)} units)</p>
              </div>
              <p className="mt-2 rounded bg-amber-50 p-2 text-sm text-amber-900">Why: {o.approval?.reason}</p>
              <p className="mt-1 text-xs text-slate-500">Steps: {(o.approval?.approverRoles ?? ["org-approver"]).map((r) => `${r === "sales-admin" ? "Tidewalk sales admin" : "Organization approver"}${o.approval?.approvedRoles?.includes(r) ? " (approved)" : ""}`).join(" → ")}</p>
              <form action={decideOrder} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="orderId" value={o.id} />
                <label className="sr-only" htmlFor={`n-${o.id}`}>Comment</label>
                <input id={`n-${o.id}`} name="note" placeholder="Comment (optional)" className={`${input} flex-1`} />
                <button name="decision" value="approve" className={btn.primary}>Approve</button>
                <button name="decision" value="reject" className={btn.danger}>Reject</button>
              </form>
            </Card>
          ))}
        </div>
        <aside className="space-y-4">
          <Card title="Buying policies">
            <table className="dense w-full text-sm">
              <thead><tr><th>Unit</th><th className="num">Amount</th><th className="num">Discount</th></tr></thead>
              <tbody>
                {units.map((u) => <tr key={u.id}><td>{u.name}</td><td className="num">{formatUsd(u.approvalLimit)}</td><td className="num">{u.discountLimitPct}%</td></tr>)}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-slate-500">Over the amount limit: the organization&apos;s approver. Over the discount limit: Tidewalk&apos;s sales admin. Both: approver first, then sales admin.</p>
          </Card>
          <Card title="Recently decided">
            {decided.length === 0 ? <p className="text-sm text-slate-600">None yet.</p> : (
              <ul className="text-sm">
                {decided.map((o) => <li key={o.id} className="flex justify-between py-1"><Link href={`/orders/${o.id}`} className={btn.link}>{o.id}</Link><OrderStatusBadge status={o.status} /></li>)}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
