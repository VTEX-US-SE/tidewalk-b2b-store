import { redirect } from "next/navigation";
import { Badge, Card, PageHeader, btn, input } from "@/components/account/ui";
import { dcForUnit } from "@/lib/commerce";
import { WEST_STATES, routeToDc } from "@/lib/domain/distribution";
import { world } from "@/lib/mock/world";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Distribution centers" };

export default async function DistributionPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const sp = await searchParams;
  const state = str(sp.state).trim().toUpperCase();
  const zip = str(sp.zip).trim();
  const lookup = state || zip ? routeToDc(world().distributionCenters, { state: state || undefined, zip: zip || undefined }) : null;
  const current = s.context ? dcForUnit(s.context.unit) : null;

  return (
    <div data-capability="10">
      <PageHeader
        capability="Capability 10 · Two distribution centers"
        title="Distribution centers"
        subtitle={current && s.context ? <>Your unit <strong>{s.context.unit.name}</strong> ({s.context.unit.address.state} {s.context.unit.address.zip}) is served by <strong>{current.dc.name}</strong>, {current.dc.city}, {current.dc.state}.</> : "East customers ship from New York, West customers from Colorado."}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {world().distributionCenters.map((dc) => (
          <Card key={dc.id} title={<span>{dc.name} <Badge tone={dc.serves === "East" ? "blue" : "tide"}>{dc.serves}</Badge></span>}>
            <p className="text-sm">{dc.city}, {dc.state}</p>
            <p className="mt-2 text-xs text-slate-500">
              Serves: {dc.serves === "West" ? [...WEST_STATES].sort().join(", ") : "every other US state and DC"}.
            </p>
          </Card>
        ))}
        <Card title="Check a destination">
          <form className="flex flex-wrap items-end gap-2">
            <div className="flex flex-col">
              <label htmlFor="st" className="text-xs text-slate-600">State</label>
              <input id="st" name="state" maxLength={2} defaultValue={state} placeholder="CO" className={`${input} w-16 uppercase`} />
            </div>
            <div className="flex flex-col">
              <label htmlFor="zp" className="text-xs text-slate-600">ZIP</label>
              <input id="zp" name="zip" inputMode="numeric" defaultValue={zip} placeholder="80202" className={`${input} w-24`} />
            </div>
            <button className={btn.primary}>Route</button>
          </form>
          {state || zip ? (
            <p className="mt-3 text-sm" role="status">
              {lookup ? <>Ships from <strong>{lookup.dc.name}</strong> ({lookup.dc.city}, {lookup.dc.state}), {lookup.region} region, decided by {lookup.basis === "state" ? "state" : "ZIP"}.</> : "Not a valid US state or ZIP."}
            </p>
          ) : null}
        </Card>
      </div>

      <Card title="Units and their DC" className="mt-4">
        <div className="overflow-x-auto">
          <table className="dense w-full text-sm">
            <thead><tr><th>Organization</th><th>Unit</th><th>City</th><th>State</th><th>ZIP</th><th>Distribution center</th></tr></thead>
            <tbody>
              {world().orgUnits.map((u) => {
                const r = dcForUnit(u);
                return (
                  <tr key={u.id} className={s.context?.unit.id === u.id ? "bg-teal-50" : ""}>
                    <td>{world().organizations.find((o) => o.id === u.organizationId)?.name}</td>
                    <td>{u.name}</td><td>{u.address.city}</td><td>{u.address.state}</td><td>{u.address.zip}</td>
                    <td>{r ? <Badge tone={r.region === "East" ? "blue" : "tide"}>{r.dc.city}, {r.dc.state}</Badge> : "n/a"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          In VTEX: two warehouses and docks with shipping policies by ZIP range; the checkout simulation picks the DC per item (logisticsInfo).
        </p>
      </Card>
    </div>
  );
}
