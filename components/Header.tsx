import Link from "next/link";
import { logout, stopImpersonation, switchUnit } from "@/app/actions";
import { dcForUnit } from "@/lib/commerce";
import { getData, vtexAccountName } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { getSession, unitsFor } from "@/lib/session";
import { AutoSubmitSelect } from "./AutoSubmitSelect";

export async function Header() {
  const s = await getSession();
  const source = getData().source;
  const account = vtexAccountName();

  const nav: { href: string; label: string }[] = [];
  if (s) {
    if (s.context) {
      nav.push({ href: "/catalog", label: "Catalog" }, { href: "/quick-order", label: "Quick order" }, { href: "/lists", label: "Lists" });
    }
    nav.push({ href: "/orders", label: "Orders" }, { href: "/quotes", label: "Quotes" });
    if (s.can.approve) nav.push({ href: "/approvals", label: "Approvals" });
    if (s.user.organizationId) nav.push({ href: "/organization", label: "Organization" });
    if (s.can.sell) nav.push({ href: "/assisted", label: "Assisted selling" }, { href: "/quotas", label: "Quotas" });
    if (s.user.roles.includes("ops")) nav.push({ href: "/quotas", label: "Quotas" });
    nav.push({ href: "/distribution", label: "Distribution" });
  }

  const cartCount = s ? (demo().carts.get(s.buyer?.id ?? s.user.id) ?? []).reduce((n, l) => n + l.quantity, 0) : 0;
  const pendingApprovals = s?.can.approve
    ? demo().orders.filter((o) => o.status === "pending-approval" && o.organizationId === s.user.organizationId).length
    : 0;
  const route = s?.context ? dcForUnit(s.context.unit) : null;

  return (
    <header className="bg-ink text-white">
      {s?.isImpersonating && s.buyer ? (
        <div className="bg-coral px-4 py-1.5 text-sm">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{s.user.name}</strong> (sales rep) is acting as <strong>{s.buyer.name}</strong>, {s.context?.organization.name}.
              Orders and quotes are recorded as placed on their behalf.
            </span>
            <form action={stopImpersonation}>
              <button className="rounded border border-white/60 px-2 py-0.5 text-xs hover:bg-white/10">Stop acting as buyer</button>
            </form>
          </div>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-lg font-bold tracking-tight">Tidewalk</span>
          <span className="text-xs uppercase tracking-widest text-white/60">Wholesale</span>
        </Link>

        {s?.context ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded bg-white/10 px-2 py-0.5" title="Buyer organization">{s.context.organization.name}</span>
            {s.buyer && unitsFor(s.buyer).length > 1 ? (
              <AutoSubmitSelect
                name="unitId"
                label="Organization unit"
                defaultValue={s.context.unit.id}
                action={switchUnit}
                options={unitsFor(s.buyer).map((u) => ({ value: u.id, label: `${u.kind === "HQ" ? "HQ" : "Store"}: ${u.name}` }))}
              />
            ) : (
              <span className="rounded bg-teal-600/60 px-2 py-0.5" title="Organization unit">{s.context.unit.name}</span>
            )}
            <span className="hidden text-white/70 lg:inline" title="Price list">Price list: {s.context.priceList.name}</span>
            {route ? <span className="hidden text-white/70 xl:inline">Ships from {route.dc.city}, {route.dc.state}</span> : null}
          </div>
        ) : null}

        <div className="ml-auto flex items-center gap-3 text-sm">
          <span
            className={`rounded px-1.5 py-0.5 text-xs ${source === "vtex" ? "bg-emerald-600" : "bg-white/15"}`}
            title={source === "vtex" ? `Reading from VTEX account ${account}` : "No VTEX env vars: local mock data"}
          >
            {source === "vtex" ? `VTEX: ${account}` : "Mock data"}
          </span>
          {s?.context ? (
            <Link href="/cart" className="rounded bg-white px-2.5 py-1 font-medium text-ink hover:bg-sand">
              Cart <span className="tabular-nums">({cartCount})</span>
            </Link>
          ) : null}
          {s ? (
            <details className="relative">
              <summary className="cursor-pointer list-none rounded px-2 py-1 hover:bg-white/10">
                {s.user.name} <span className="text-white/60">▾</span>
              </summary>
              <div className="absolute right-0 z-20 mt-1 w-60 rounded-md border border-slate-200 bg-white p-3 text-ink shadow-lg">
                <p className="text-sm font-medium">{s.user.name}</p>
                <p className="text-xs text-slate-500">{s.user.title}</p>
                <p className="mt-1 text-xs text-slate-500">{s.user.email}</p>
                <div className="mt-3 flex flex-col gap-1 text-sm">
                  <Link href="/login" className="text-tide hover:underline">Switch demo user</Link>
                  <form action={logout}>
                    <button className="text-tide hover:underline">Sign out</button>
                  </form>
                </div>
              </div>
            </details>
          ) : (
            <Link href="/login" className="rounded bg-white px-2.5 py-1 font-medium text-ink">Sign in</Link>
          )}
        </div>
      </div>
      {nav.length ? (
        <nav aria-label="Main" className="border-t border-white/10">
          <ul className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-2 text-sm">
            {nav.map((n) => (
              <li key={n.href + n.label}>
                <Link href={n.href} className="block whitespace-nowrap px-3 py-2 text-white/85 hover:bg-white/10 hover:text-white">
                  {n.label}
                  {n.href === "/approvals" && pendingApprovals ? (
                    <span className="ml-1 rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-ink">{pendingApprovals}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
