import Link from "next/link";
import { redirect } from "next/navigation";
import { startImpersonation } from "@/app/actions";
import { Alert, Badge, Card, PageHeader, QuoteStatusBadge, btn } from "@/components/account/ui";
import { openBalance, quotaFor, visibleOrders } from "@/lib/commerce";
import { formatDate, formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { str, type SearchParams } from "@/lib/params";
import { visibleQuotes } from "@/lib/quotes";
import { getSession } from "@/lib/session";
import { catalogProducts } from "@/lib/mock/catalog";

export const metadata = { title: "Assisted selling" };

export default async function AssistedPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const sp = await searchParams;
  if (!s.can.sell) {
    return (
      <div data-capability="06">
        <PageHeader capability="Capability 6 · Assisted selling" title="Assisted selling" />
        <Alert tone="blue">Only Tidewalk sales reps can act on behalf of buyers. Sign in as a rep such as Alex Rivera (Northeast) or Dana Ortiz (Pacific) from the demo user list.</Alert>
        <Link href="/login" className={btn.primary}>Switch demo user</Link>
      </div>
    );
  }
  const accounts = world().organizations.filter((o) => s.user.accountIds?.includes(o.id));
  const orders = visibleOrders(s);
  const quotes = visibleQuotes(s).filter((q) => q.status === "submitted");

  return (
    <div data-capability="06">
      <PageHeader
        capability="Capability 6 · Assisted selling"
        title={`${s.user.name}'s accounts`}
        subtitle="Pick a buyer to shop as them: their contract, prices and approval rules apply, and every order and quote records that you placed it on their behalf."
      />
      {str(sp.error) ? <Alert tone="red">That buyer is not in one of your accounts.</Alert> : null}
      {quotes.length ? (
        <Alert tone="amber">
          {quotes.length} {quotes.length === 1 ? "quote is" : "quotes are"} waiting for your counter-offer:{" "}
          {quotes.map((q, i) => <span key={q.id}>{i ? ", " : ""}<Link href={`/quotes/${q.id}`} className="underline">{q.id} {q.name}</Link> <QuoteStatusBadge status={q.status} /></span>)}
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {accounts.map((org) => {
          const contract = world().contracts.find((c) => c.id === org.contractId)!;
          const buyers = world().users.filter((u) => u.organizationId === org.id && u.roles.includes("buyer"));
          const last = orders.find((o) => o.organizationId === org.id);
          return (
            <Card key={org.id} title={<span>{org.name} <Badge tone="tide">{org.profile}</Badge></span>}>
              <dl className="grid grid-cols-2 gap-y-1 text-sm">
                <dt className="text-slate-500">Region</dt><dd>{org.region}</dd>
                <dt className="text-slate-500">Units</dt><dd>{world().orgUnits.filter((u) => u.organizationId === org.id).length}</dd>
                <dt className="text-slate-500">Open balance</dt><dd>{formatUsd(openBalance(org.id))} of {formatUsd(contract.creditLimit)}</dd>
                <dt className="text-slate-500">Last order</dt><dd>{last ? <Link href={`/orders/${last.id}`} className={btn.link}>{last.id} · {formatDate(last.createdAt)}</Link> : "None"}</dd>
              </dl>
              <h3 className="mt-4 text-xs font-semibold uppercase text-slate-500">Act as</h3>
              <ul className="mt-1 divide-y divide-slate-100">
                {buyers.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <p className="font-medium">{b.name}</p>
                      <p className="text-xs text-slate-500">{b.title} · {world().orgUnits.find((u) => u.id === b.orgUnitId)?.name}</p>
                    </div>
                    <form action={startImpersonation}>
                      <input type="hidden" name="buyerId" value={b.id} />
                      <button className={btn.primary}>{s.buyer?.id === b.id ? "Acting now" : "Shop as buyer"}</button>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card title="Your new-product allocations" className="mt-4">
        <table className="dense w-full text-sm">
          <thead><tr><th>Product</th><th className="num">Allocated</th><th className="num">Used</th><th className="num">Remaining</th></tr></thead>
          <tbody>
            {world().quotaAllocations.filter((a) => a.repId === s.user.id).map((a) => {
              const q = quotaFor(a.repId, a.productId)!;
              return <tr key={a.productId}><td><Link href={`/products/${a.productId}`} className={btn.link}>{catalogProducts().products.find((p) => p.id === a.productId)?.name ?? a.productId}</Link></td><td className="num">{q.allocated}</td><td className="num">{q.used}</td><td className="num font-semibold">{q.remaining}</td></tr>;
            })}
          </tbody>
        </table>
        <Link href="/quotas" className={`${btn.link} mt-2 inline-block text-sm`}>Quota details</Link>
      </Card>
    </div>
  );
}
