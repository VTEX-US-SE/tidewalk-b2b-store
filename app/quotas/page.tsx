import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, PageHeader } from "@/components/account/ui";
import { quotaFor } from "@/lib/commerce";
import { demo } from "@/lib/data/demo-store";
import { catalogProducts } from "@/lib/mock/catalog";
import { world } from "@/lib/mock/world";
import { getSession } from "@/lib/session";

export const metadata = { title: "New-product quotas" };

export default async function QuotasPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const w = world();
  const reps = w.users.filter(
    (u) => u.roles.includes("sales-rep") && (s.user.roles.includes("ops") || u.id === s.user.id || u.accountIds?.includes(s.context?.organization.id ?? s.user.organizationId ?? "")),
  );
  const productName = (id: string) => catalogProducts().products.find((p) => p.id === id)?.name ?? id;
  const orders = demo().orders;

  return (
    <div data-capability="08">
      <PageHeader
        capability="Capability 8 · Quotas for new products"
        title="New-product allocations"
        subtitle="Each rep gets a limited number of pairs of each new-season style for their customers. Adding more than what is left is blocked in the PDP, list, quick order, cart and checkout."
      />
      {reps.length === 0 ? (
        <p className="rounded border border-slate-200 bg-white p-4 text-sm text-slate-600">No sales rep allocations apply to this account.</p>
      ) : null}
      <div className="space-y-3">
        {reps.map((rep) => {
          const rows = w.quotaAllocations
            .filter((a) => a.repId === rep.id)
            .map((a) => ({ a, q: quotaFor(rep.id, a.productId)!, name: productName(a.productId) }))
            .sort((x, y) => x.q.remaining - y.q.remaining || x.name.localeCompare(y.name));
          const allocated = rows.reduce((n, r) => n + r.q.allocated, 0);
          const used = rows.reduce((n, r) => n + r.q.used, 0);
          const exhausted = rows.filter((r) => r.q.remaining === 0).length;
          const accounts = (rep.accountIds ?? []).map((id) => w.organizations.find((o) => o.id === id)?.name).filter(Boolean).join(", ");
          return (
            <details key={rep.id} className="group rounded-lg border border-slate-200 bg-white">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4">
                <span>
                  <span className="font-semibold">{rep.name}</span>{" "}
                  <span className="text-sm text-slate-500">· {rep.title}</span>
                  <span className="block text-xs text-slate-500">Accounts: {accounts || "none"}</span>
                </span>
                <span className="flex items-center gap-3 text-sm">
                  <span>{rows.length} new styles</span>
                  <span>{used.toLocaleString("en-US")} of {allocated.toLocaleString("en-US")} pairs used</span>
                  {exhausted ? <Badge tone="red">{exhausted} sold out</Badge> : null}
                  <span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span>
                </span>
              </summary>
              <div className="overflow-x-auto border-t border-slate-100 p-4">
                <table className="dense w-full text-sm">
                  <thead>
                    <tr><th>Style</th><th className="num">Allocated</th><th className="num">Used</th><th className="num">Left</th><th>This session, by account</th></tr>
                  </thead>
                  <tbody>
                    {rows.map(({ a, q, name }) => {
                      const pct = q.allocated ? Math.min(100, (q.used / q.allocated) * 100) : 100;
                      const byOrg = (rep.accountIds ?? []).map((orgId) => ({
                        org: w.organizations.find((o) => o.id === orgId)?.name,
                        qty: orders.filter((o) => o.organizationId === orgId && o.status !== "rejected").flatMap((o) => o.lines).filter((l) => l.productId === a.productId).reduce((n, l) => n + l.quantity, 0),
                      }));
                      return (
                        <tr key={a.productId}>
                          <td>
                            <Link href={`/products/${a.productId}`} className="hover:underline">{name}</Link>
                            <div className="mt-1 h-1.5 w-full rounded bg-slate-100" role="progressbar" aria-label={`${name}: allocation used`} aria-valuemin={0} aria-valuemax={q.allocated} aria-valuenow={q.used}>
                              <div className={`h-1.5 rounded ${q.remaining === 0 ? "bg-red-500" : "bg-tide"}`} style={{ width: `${pct}%` }} />
                            </div>
                          </td>
                          <td className="num">{q.allocated}</td>
                          <td className="num">{q.used}</td>
                          <td className="num font-semibold">{q.remaining === 0 ? <Badge tone="red">0</Badge> : q.remaining}</td>
                          <td className="text-xs">{byOrg.map((b) => <div key={b.org}>{b.org}: {b.qty}</div>)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-slate-500">&quot;Used&quot; includes season-to-date pairs before this demo plus orders placed in it (rejected orders free their pairs). Sorted by fewest pairs left.</p>
              </div>
            </details>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        No native VTEX API covers per-rep product allocations. In production this is data the BFF owns (e.g. a Master Data entity per rep and style),
        checked at cart and checkout; see docs/CAPABILITY_MATRIX.md.
      </p>
    </div>
  );
}
