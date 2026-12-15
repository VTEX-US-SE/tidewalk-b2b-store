import Link from "next/link";
import { b2bGate, BffProblem, Empty, read } from "@/components/account/B2bState";
import { Badge, PageHeader } from "@/components/account/ui";
import type { Quota } from "@/lib/bff/contract";

export const metadata = { title: "New-product quotas" };

export default async function QuotasPage() {
  const header = (
    <PageHeader
      capability="Capability 8 · Quotas for new products"
      title="New-product allocations"
      subtitle="Each sales rep has a limited number of pairs of each new style for their customers. The BFF blocks orders over what is left."
    />
  );
  const g = await b2bGate("new-product allocations");
  if (!g.ok) return <div data-capability="08">{header}{g.view}</div>;
  const quotas = await read(() => g.bff.listQuotas());
  const byRep = new Map<string, Quota[]>();
  for (const q of quotas.data ?? []) byRep.set(q.repId, [...(byRep.get(q.repId) ?? []), q]);

  return (
    <div data-capability="08">
      {header}
      {quotas.data === null ? <BffProblem message={quotas.error ?? ""} /> : byRep.size === 0 ? <Empty>No allocations apply to you.</Empty> : (
        <div className="space-y-3">
          {[...byRep].map(([repId, rows]) => {
            const sorted = [...rows].sort((a, b) => a.remaining - b.remaining || a.productName.localeCompare(b.productName));
            const used = rows.reduce((n, r) => n + r.used, 0);
            const allocated = rows.reduce((n, r) => n + r.allocated, 0);
            const out = rows.filter((r) => r.remaining === 0).length;
            return (
              <details key={repId} className="tw-acc-card">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4">
                  <span className="font-semibold">Rep {repId}</span>
                  <span className="flex items-center gap-3 text-sm">
                    <span>{rows.length} new styles</span>
                    <span>{used.toLocaleString("en-US")} of {allocated.toLocaleString("en-US")} pairs used</span>
                    {out ? <Badge tone="red">{out} sold out</Badge> : null}
                  </span>
                </summary>
                <div className="overflow-x-auto border-t border-[var(--tw-gray-100)] p-4">
                  <table className="dense w-full">
                    <thead><tr><th>Style</th><th className="num">Allocated</th><th className="num">Used</th><th className="num">Left</th></tr></thead>
                    <tbody>
                      {sorted.map((r) => (
                        <tr key={r.productId}>
                          <td><Link href={`/products/${encodeURIComponent(r.productId)}`} className="hover:underline">{r.productName}</Link></td>
                          <td className="num">{r.allocated}</td>
                          <td className="num">{r.used}</td>
                          <td className="num font-semibold">{r.remaining === 0 ? <Badge tone="red">0</Badge> : r.remaining}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
