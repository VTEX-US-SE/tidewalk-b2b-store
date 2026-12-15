import { startImpersonation, stopImpersonation } from "@/app/actions";
import { b2bGate, BffProblem, Empty, read } from "@/components/account/B2bState";
import { Alert, Badge, PageHeader, btn } from "@/components/account/ui";
import { formatDate } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";

export const metadata = { title: "Assisted selling" };

export default async function AssistedPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const header = (
    <PageHeader
      capability="Capability 6 · Assisted selling"
      title="My customers"
      subtitle="Act for a customer: their contract, prices and approval rules apply, and orders and quotes record that you placed them."
    />
  );
  const g = await b2bGate("your customers");
  if (!g.ok) return <div data-capability="06">{header}{g.view}</div>;
  const { session, bff } = g;
  if (!session.can.sell) {
    return <div data-capability="06">{header}<Empty>Your VTEX user has no sales representative role, so there are no customers to act for.</Empty></div>;
  }
  const customers = await read(() => bff.listRepCustomers());

  return (
    <div data-capability="06">
      {header}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}
      {session.me.actingAs ? (
        <Alert tone="blue">
          You are acting for <strong>{session.me.actingAs.name}</strong>.{" "}
          <form action={stopImpersonation} className="inline"><button className={btn.link}>Stop acting</button></form>
        </Alert>
      ) : null}
      {customers.data === null ? <BffProblem message={customers.error ?? ""} /> : customers.data.length === 0 ? <Empty>No customers are assigned to you.</Empty> : (
        <table className="dense w-full">
          <thead><tr><th>Customer</th><th>Class</th><th>Territory</th><th className="num">Open quotes</th><th>Last order</th><th /></tr></thead>
          <tbody>
            {customers.data.map((c) => (
              <tr key={c.organizationId}>
                <td className="font-semibold">{c.name}</td>
                <td><Badge tone="tide">{c.customerClass || "—"}</Badge></td>
                <td>{c.territory}</td>
                <td className="num">{c.openQuotes}</td>
                <td>{c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}</td>
                <td>
                  <form action={startImpersonation}>
                    <input type="hidden" name="organizationId" value={c.organizationId} />
                    <button className={btn.primary}>{session.me.actingAs?.organizationId === c.organizationId ? "Acting now" : "Shop as customer"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
