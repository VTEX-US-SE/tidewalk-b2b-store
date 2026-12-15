import { b2bGate, BffProblem, Empty, read } from "@/components/account/B2bState";
import { Alert, Badge, PageHeader, btn, input } from "@/components/account/ui";
import { zipInRange } from "@/lib/domain/distribution";
import { str, type SearchParams } from "@/lib/params";

export const metadata = { title: "Distribution centers" };

export default async function DistributionPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const zip = str(sp.zip).trim();
  const header = (
    <PageHeader
      capability="Capability 10 · Two distribution centers"
      title="Distribution centers"
      subtitle="Which distribution center ships to a ZIP code, from the shipping policies' ZIP ranges in VTEX."
    />
  );
  const g = await b2bGate("distribution centers");
  if (!g.ok) return <div data-capability="10">{header}{g.view}</div>;
  const dcs = await read(() => g.bff.listDistributionCenters());
  const hit = zip && dcs.data ? dcs.data.find((d) => d.zipRanges.some((r) => zipInRange(zip, r))) : null;

  return (
    <div data-capability="10">
      {header}
      {dcs.data === null ? <BffProblem message={dcs.error ?? ""} /> : dcs.data.length === 0 ? <Empty>No distribution centers configured.</Empty> : (
        <>
          <table className="dense w-full">
            <thead><tr><th>Distribution center</th><th>Serves</th><th>Dock</th><th>ZIP ranges</th></tr></thead>
            <tbody>
              {dcs.data.map((d) => (
                <tr key={d.id}><td className="font-semibold">{d.name}</td><td><Badge tone="tide">{d.serves}</Badge></td><td>{d.dockId}</td><td>{d.zipRanges.map((r) => `${r[0]}–${r[1]}`).join(", ")}</td></tr>
              ))}
            </tbody>
          </table>
          <form className="mt-6 flex flex-wrap items-end gap-2">
            <label className="text-sm">Ship-to ZIP<br /><input name="zip" defaultValue={zip} inputMode="numeric" pattern="\d{5}(-\d{4})?" className={input} placeholder="e.g. 80202" /></label>
            <button className={btn.primary}>Find DC</button>
          </form>
          {zip ? (hit ? <Alert tone="green">ZIP {zip} ships from <strong>{hit.name}</strong> ({hit.serves}).</Alert> : <Alert tone="amber">No distribution center serves ZIP {zip}.</Alert>) : null}
        </>
      )}
    </div>
  );
}
