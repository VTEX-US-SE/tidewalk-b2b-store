import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, PageHeader } from "@/components/ui";
import { quotaFor } from "@/lib/commerce";
import { demo } from "@/lib/data/demo-store";
import { catalogProducts } from "@/lib/mock/catalog";
import { organizations, quotaAllocations, users } from "@/lib/mock/seed";
import { getSession } from "@/lib/session";

export const metadata = { title: "New-product quotas" };

export default async function QuotasPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const reps = users.filter((u) => u.roles.includes("sales-rep") && (s.user.roles.includes("ops") || u.id === s.user.id || u.accountIds?.includes(s.user.organizationId ?? "")));
  const productName = (id: string) => catalogProducts().products.find((p) => p.id === id)?.name ?? id;

  return (
    <>
      <PageHeader
        capability="Capability 8 · Quotas for new products"
        title="New-product allocations"
        subtitle="Each rep gets a limited number of pairs of each new-season style for their customers. Adding more than what is left is blocked in the PDP, list, quick order, cart and checkout."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {reps.map((rep) => (
          <Card key={rep.id} title={<span>{rep.name} <span className="font-normal text-slate-500">· {rep.title}</span></span>}>
            <table className="dense w-full text-sm">
              <thead><tr><th>Style</th><th className="num">Allocated</th><th className="num">Used</th><th className="num">Left</th><th>Used by account</th></tr></thead>
              <tbody>
                {quotaAllocations.filter((a) => a.repId === rep.id).map((a) => {
                  const q = quotaFor(rep.id, a.productId)!;
                  const byOrg = (rep.accountIds ?? []).map((orgId) => ({
                    org: organizations.find((o) => o.id === orgId)?.name,
                    qty: demo().orders.filter((o) => o.organizationId === orgId && o.status !== "rejected").flatMap((o) => o.lines).filter((l) => l.productId === a.productId).reduce((n, l) => n + l.quantity, 0),
                  }));
                  const pct = q.allocated ? Math.min(100, (q.used / q.allocated) * 100) : 100;
                  return (
                    <tr key={a.productId}>
                      <td><Link href={`/products/${a.productId}`} className="hover:underline">{productName(a.productId)}</Link> <Badge tone="tide">New</Badge>
                        <div className="mt-1 h-1.5 w-full rounded bg-slate-100" role="progressbar" aria-label="Allocation used" aria-valuemin={0} aria-valuemax={q.allocated} aria-valuenow={q.used}>
                          <div className={`h-1.5 rounded ${q.remaining === 0 ? "bg-red-500" : "bg-tide"}`} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="num">{q.allocated}</td>
                      <td className="num">{q.used}</td>
                      <td className="num font-semibold">{q.remaining === 0 ? <Badge tone="red">0</Badge> : q.remaining}</td>
                      <td className="text-xs">{byOrg.map((b) => <div key={b.org}>{b.org}: {b.qty} this session</div>)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-slate-500">&quot;Used&quot; includes season-to-date pairs before this demo plus orders placed in it (rejected orders free their pairs).</p>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        No native VTEX API covers per-rep product allocations. In production this is a Master Data v2 entity (allocation per rep and SKU)
        checked by a cart validation hook or the Buyer Portal checkout extension; see docs/VTEX_APIS.md.
      </p>
    </>
  );
}
