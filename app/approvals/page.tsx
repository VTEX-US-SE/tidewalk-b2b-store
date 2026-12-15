import Link from "next/link";
import { decideOrder } from "@/app/actions";
import { b2bGate, BffProblem, Empty, read, usd } from "@/components/account/B2bState";
import { Alert, Badge, PageHeader, btn, input } from "@/components/account/ui";
import { formatDateTime } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";

export const metadata = { title: "Approvals" };

export default async function ApprovalsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const header = (
    <PageHeader
      capability="Capability 7 · Approval workflow"
      title="Approvals"
      subtitle="Orders held by a buying policy (sequential workflow) wait here for your decision."
    />
  );
  const g = await b2bGate("orders waiting for approval");
  if (!g.ok) return <div data-capability="07">{header}{g.view}</div>;
  const [pending, decided] = await Promise.all([
    read(() => g.bff.listApprovals({ status: "pending", pageSize: 50 })),
    read(() => g.bff.listApprovals({ status: "decided", pageSize: 10 })),
  ]);
  const error = str(sp.error);

  return (
    <div data-capability="07">
      {header}
      {error ? <Alert tone="red">{error}</Alert> : null}
      {pending.data === null ? <BffProblem message={pending.error ?? ""} /> : pending.data.items.length === 0 ? (
        <Empty>Nothing waits for your approval.</Empty>
      ) : (
        <table className="dense w-full">
          <thead><tr><th>Order</th><th>Placed</th><th>Unit</th><th>Placed by</th><th className="num">Total</th><th>Why</th><th>Step</th><th>Decision</th></tr></thead>
          <tbody>
            {pending.data.items.map((a) => (
              <tr key={a.orderId}>
                <td><Link href={`/orders/${encodeURIComponent(a.orderId)}`} className={btn.link}>{a.orderId}</Link></td>
                <td>{formatDateTime(a.createdAt)}</td>
                <td>{a.unitName}</td>
                <td>{a.placedBy}</td>
                <td className="num font-semibold">{usd(a.totalCents)}</td>
                <td className="text-xs">{a.reason}<div className="text-[var(--tw-muted)]">{a.rule}</div></td>
                <td><Badge tone="amber">{a.step} of {a.steps}</Badge></td>
                <td>
                  <form action={decideOrder} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="orderId" value={a.orderId} />
                    <label className="sr-only" htmlFor={`n-${a.orderId}`}>Comment</label>
                    <input id={`n-${a.orderId}`} name="note" placeholder="Comment" className={`${input} w-36`} />
                    <button name="decision" value="approve" className={btn.primary}>Approve</button>
                    <button name="decision" value="deny" className={btn.danger}>Deny</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2 className="mt-8 mb-2 text-base font-bold">Recently decided</h2>
      {decided.data === null ? <BffProblem message={decided.error ?? ""} /> : decided.data.items.length === 0 ? <Empty>No decisions yet.</Empty> : (
        <table className="dense w-full">
          <thead><tr><th>Order</th><th>Unit</th><th className="num">Total</th><th>Rule</th></tr></thead>
          <tbody>
            {decided.data.items.map((a) => (
              <tr key={a.orderId}><td><Link href={`/orders/${encodeURIComponent(a.orderId)}`} className={btn.link}>{a.orderId}</Link></td><td>{a.unitName}</td><td className="num">{usd(a.totalCents)}</td><td className="text-xs">{a.rule}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
