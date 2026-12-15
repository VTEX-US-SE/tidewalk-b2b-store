import { redirect } from "next/navigation";
import { Badge, Card, PageHeader, SourceNote } from "@/components/account/ui";
import { dcForUnit } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { getSession } from "@/lib/session";

export const metadata = { title: "Organization" };

// Demo personas mapped to predefined VTEX storefront roles (Storefront Roles guide).
const vtexRoles: Record<string, string> = {
  buyer: "Buyer (4)",
  approver: "Order Approver (2)",
  "org-admin": "Organizational Unit Admin (1)",
};

export default async function OrganizationPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const orgId = s.buyer?.organizationId ?? s.user.organizationId;
  const org = world().organizations.find((o) => o.id === orgId);
  if (!org) redirect("/assisted");
  const contract = world().contracts.find((c) => c.id === org.contractId)!;
  const priceList = world().priceLists.find((p) => p.id === contract.priceListId)!;
  const units = world().orgUnits.filter((u) => u.organizationId === org.id);
  const hq = units.find((u) => !u.parentId)!;
  const members = world().users.filter((u) => u.organizationId === org.id);
  const rep = world().users.find((u) => u.id === org.salesRepId);
  const live = await getData().listPlatformOrgUnits();

  return (
    <div data-capability="01">
      <PageHeader
        capability="Capability 1 · Onboard the organization"
        title={org.name}
        subtitle={<>Buyer organization with {units.length} organization units. Account rep: {rep?.name}.</>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card id="contract" title="Contract" className="lg:col-span-1">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
            <dt className="text-slate-500">Contract</dt><dd>{contract.name}</dd>
            <dt className="text-slate-500">Price list</dt><dd>{priceList.name}</dd>
            <dt className="text-slate-500">Collections</dt>
            <dd className="flex flex-wrap gap-1">{contract.collections.map((c) => <Badge key={c}>{c}</Badge>)}</dd>
            <dt className="text-slate-500">Payment terms</dt><dd>{contract.paymentTerms.join(", ")}</dd>
            <dt className="text-slate-500">Trade policy</dt><dd>{contract.tradePolicy}</dd>
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            In VTEX this is a B2B contract (Master Data CL entity) linked to the root unit through the <code>contractIds</code> scope.
          </p>
        </Card>

        <Card id="units" title="Organization units and cost centers" className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="dense w-full text-sm">
              <thead>
                <tr><th>Unit</th><th>Address</th><th>Cost centers</th><th className="num">Approval limit</th><th className="num">Discount limit</th><th>Ships from</th></tr>
              </thead>
              <tbody>
                {[hq, ...units.filter((u) => u.parentId === hq.id)].map((u) => (
                  <tr key={u.id}>
                    <td className={u.parentId ? "pl-6" : ""}>
                      {u.parentId ? <span aria-hidden="true" className="text-slate-400">└ </span> : null}
                      <span className="font-medium">{u.name}</span> <Badge tone={u.kind === "HQ" ? "tide" : "gray"}>{u.kind}</Badge>
                    </td>
                    <td>{u.address.street}<br />{u.address.city}, {u.address.state} {u.address.zip}</td>
                    <td>{u.costCenters.map((c) => <div key={c.id}><code className="text-xs">{c.code}</code> {c.name}</div>)}</td>
                    <td className="num">{formatUsd(u.approvalLimit)}</td>
                    <td className="num">{u.discountLimitPct}%</td>
                    <td>{dcForUnit(u)?.dc.name ?? "n/a"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card id="members" title="Members and roles" className="lg:col-span-3">
          <div className="overflow-x-auto">
            <table className="dense w-full text-sm">
              <thead><tr><th>Name</th><th>Email</th><th>Title</th><th>Unit</th><th>Storefront roles (VTEX role ID)</th></tr></thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="font-medium">{m.name}</td>
                    <td>{m.email}</td>
                    <td>{m.title}</td>
                    <td>{units.find((u) => u.id === m.orgUnitId)?.name}</td>
                    <td className="flex flex-wrap gap-1">{m.roles.map((r) => <Badge key={r}>{vtexRoles[r] ?? r}</Badge>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Onboarding in VTEX: create units (Organization Units API), create storefront world().users (Authenticator), add them to units, and
            assign storefront roles (Storefront Roles API). The demo only reads; see docs/VTEX_APIS.md.
          </p>
        </Card>

        {live.units || live.error ? (
          <Card title="Organization units in the VTEX account" className="lg:col-span-3">
            {live.units?.length ? (
              <ul className="text-sm">{live.units.map((u) => <li key={u.id}>{u.name} <span className="text-slate-500">({u.id})</span></li>)}</ul>
            ) : (
              <p className="text-sm text-slate-600">No units returned.</p>
            )}
            <SourceNote source={live.source} error={live.error} />
          </Card>
        ) : null}
      </div>
    </div>
  );
}
