import Link from "next/link";
import { redirect } from "next/navigation";
import { reorder } from "@/app/actions";
import { QuickOrderForm } from "@/components/QuickOrderForm";
import { Badge, Card, OrderStatusBadge, PageHeader, QuoteStatusBadge, btn } from "@/components/ui";
import { catalogQuery, deliveryView, openBalance, quotaFor, repForOrganization, visibleOrders } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { normalizeTiers } from "@/lib/domain/pricing";
import { formatDate, formatUsd } from "@/lib/format";
import { visibleQuotes } from "@/lib/quotes";
import { getSession } from "@/lib/session";

const capabilities = [
  { n: 1, title: "Onboard the organization", href: "/organization" },
  { n: 2, title: "Catalog and prices by customer", href: "/catalog" },
  { n: 3, title: "Find and buy", href: "/catalog" },
  { n: 4, title: "Bulk and repeat orders", href: "/quick-order" },
  { n: 5, title: "Quotes", href: "/quotes" },
  { n: 6, title: "Assisted selling", href: "/assisted" },
  { n: 7, title: "Approval workflow", href: "/approvals" },
  { n: 8, title: "Quotas for new products", href: "/quotas" },
  { n: 9, title: "Order tracking", href: "/orders" },
  { n: 10, title: "Two distribution centers", href: "/distribution" },
];

export default async function Home() {
  const s = await getSession();
  if (!s) redirect("/login");

  const quotes = visibleQuotes(s);
  const orders = visibleOrders(s);
  const ctx = s.context;

  if (!ctx) {
    // Internal team without an active buyer: rep or ops dashboard.
    const waiting = quotes.filter((q) => q.status === "submitted");
    const pending = orders.filter((o) => o.status === "pending-approval");
    return (
      <>
        <PageHeader title={`Good day, ${s.user.name.split(" ")[0]}`} subtitle={s.user.title}
          actions={s.can.sell ? <Link href="/assisted" className={btn.primary}>Shop for a customer</Link> : <Link href="/orders" className={btn.primary}>All orders</Link>} />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title={`Quotes waiting for you (${waiting.length})`}>
            {waiting.length ? <ul className="text-sm">{waiting.map((q) => <li key={q.id} className="py-1"><Link href={`/quotes/${q.id}`} className={btn.link}>{q.id} {q.name}</Link></li>)}</ul> : <p className="text-sm text-slate-600">None.</p>}
          </Card>
          <Card title={`Customer orders on hold (${pending.length})`}>
            {pending.length ? <ul className="text-sm">{pending.map((o) => <li key={o.id} className="flex justify-between py-1"><Link href={`/orders/${o.id}`} className={btn.link}>{o.id}</Link><span>{formatUsd(o.total)}</span></li>)}</ul> : <p className="text-sm text-slate-600">None.</p>}
          </Card>
          <Card title="Latest orders">
            <ul className="text-sm">{orders.slice(0, 5).map((o) => <li key={o.id} className="flex items-center justify-between gap-2 py-1"><Link href={`/orders/${o.id}`} className={btn.link}>{o.id}</Link><OrderStatusBadge status={o.status} /></li>)}</ul>
          </Card>
        </div>
        <Capabilities />
      </>
    );
  }

  const rep = repForOrganization(ctx.organization.id);
  const delivery = deliveryView(ctx.unit);
  const open = openBalance(ctx.organization.id);
  const owner = s.buyer?.id ?? s.user.id;
  const saved = demo().savedCarts.filter((c) => c.ownerId === owner);
  const actionQuotes = quotes.filter((q) => q.organizationId === ctx.organization.id && ["draft", "countered"].includes(q.status));
  const approvals = s.can.approve ? demo().orders.filter((o) => o.organizationId === ctx.organization.id && o.status === "pending-approval") : [];
  const myOrders = orders.filter((o) => o.organizationId === ctx.organization.id).slice(0, 5);
  const catalog = await getData().searchProducts(catalogQuery(ctx));
  const fresh = catalog.products.filter((p) => p.isNew);

  return (
    <>
      <PageHeader
        title={`${ctx.organization.name}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="tide">{ctx.organization.profile}</Badge>
            <span>{ctx.unit.name} · {ctx.unit.address.city}, {ctx.unit.address.state}</span>
            <span>· Price list: <strong>{ctx.priceList.name}</strong></span>
            {s.isImpersonating ? <Badge tone="amber">Rep acting as {s.buyer?.name}</Badge> : null}
          </span>
        }
        actions={<Link href="/catalog" className={btn.primary}>Shop the catalog</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Quick order" className="lg:col-span-2" actions={<Link href="/quick-order" className={`${btn.link} text-sm`}>CSV upload and more</Link>}>
          <QuickOrderForm compact examples={catalog.products.filter((p) => !p.isNew).flatMap((p) => p.skus.slice(0, 1).map((k) => k.id)).slice(0, 3)} />
        </Card>

        <Card title="Account">
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-slate-500">Terms</dt><dd className="text-right">{ctx.contract.paymentTerms.join(" / ")}</dd>
            <dt className="text-slate-500">Credit limit</dt><dd className="text-right">{formatUsd(ctx.contract.creditLimit)}</dd>
            <dt className="text-slate-500">Open balance</dt><dd className="text-right">{formatUsd(open)}</dd>
            <dt className="font-semibold">Available</dt><dd className="text-right font-semibold">{formatUsd(Math.max(0, ctx.contract.creditLimit - open))}</dd>
            <dt className="text-slate-500">Ships from</dt><dd className="text-right">{delivery.homeDc.city}, {delivery.homeDc.state}</dd>
            <dt className="text-slate-500">Delivery</dt><dd className="text-right">{delivery.eta(delivery.home)}</dd>
          </dl>
          {rep ? (
            <div className="mt-3 rounded-md bg-sand p-3 text-sm">
              <p className="text-xs text-slate-500">Your sales rep</p>
              <p className="font-medium">{rep.name}</p>
              <p className="text-xs">{rep.title}</p>
              <p className="mt-1"><a href={`mailto:${rep.email}`} className={btn.link}>{rep.email}</a></p>
              {rep.phone ? <p><a href={`tel:${rep.phone.replace(/\D/g, "")}`} className={btn.link}>{rep.phone}</a></p> : null}
            </div>
          ) : null}
        </Card>

        <Card title="Reorder recent orders" className="lg:col-span-2">
          {myOrders.length === 0 ? <p className="text-sm text-slate-600">No orders yet.</p> : (
            <table className="dense w-full text-sm">
              <thead><tr><th>Order</th><th>Date</th><th>Status</th><th className="num">Total</th><th /></tr></thead>
              <tbody>
                {myOrders.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/orders/${o.id}`} className={btn.link}>{o.id}</Link></td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td><OrderStatusBadge status={o.status} /></td>
                    <td className="num">{formatUsd(o.total)}</td>
                    <td className="text-right">
                      {s.can.buy ? <form action={reorder}><input type="hidden" name="orderId" value={o.id} /><button className="text-xs text-tide hover:underline">Reorder</button></form> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card title="Needs your attention">
          <ul className="space-y-2 text-sm">
            {approvals.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2">
                <Link href="/approvals" className={btn.link}>Approve {o.id}</Link><span>{formatUsd(o.total)}</span>
              </li>
            ))}
            {actionQuotes.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-2">
                <Link href={`/quotes/${q.id}`} className={btn.link}>{q.id} {q.name}</Link><QuoteStatusBadge status={q.status} />
              </li>
            ))}
            {saved.slice(0, 3).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <Link href="/lists" className={btn.link}>Saved cart: {c.name}</Link><span className="text-xs text-slate-500">{c.lines.reduce((n, l) => n + l.quantity, 0)} units</span>
              </li>
            ))}
            {approvals.length + actionQuotes.length + saved.length === 0 ? <li className="text-slate-600">Nothing pending.</li> : null}
          </ul>
        </Card>

        <Card title="New this season" className="lg:col-span-3">
          {fresh.length === 0 ? <p className="text-sm text-slate-600">No new-season styles in your contract.</p> : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {fresh.map((p) => {
                const q = rep ? quotaFor(rep.id, p.id) : null;
                const net = normalizeTiers(p.prices[ctx.priceList.id] ?? [])[0]?.unitPrice ?? 0;
                return (
                  <li key={p.id} className="rounded-md border border-slate-200 p-3 text-sm">
                    <Link href={`/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                    <p className="text-xs text-slate-500">{p.colors.join(", ")}</p>
                    <p className="mt-1">{formatUsd(net)} net · MSRP {formatUsd(p.msrp)}</p>
                    {q ? <p className="mt-1"><Badge tone={q.remaining > 0 ? "blue" : "red"}>{q.remaining} of {q.allocated} pairs left</Badge></p> : <p className="mt-1 text-xs text-slate-500">No allocation</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
      <Capabilities />
    </>
  );
}

function Capabilities() {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">POC capabilities</h2>
      <ol className="flex flex-wrap gap-2 text-sm">
        {capabilities.map((c) => (
          <li key={c.n}><Link href={c.href} className="inline-block rounded-full border border-slate-300 bg-white px-3 py-1 hover:border-tide">{c.n}. {c.title}</Link></li>
        ))}
      </ol>
    </section>
  );
}
