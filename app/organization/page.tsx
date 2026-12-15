import { b2bGate, BffProblem, Empty, read, usd } from "@/components/account/B2bState";
import { Badge, Card, PageHeader } from "@/components/account/ui";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Organization" };

export default async function OrganizationPage() {
  const header = (
    <PageHeader
      capability="Capability 1 · Onboard the organization"
      title="Organization"
      subtitle="Units, users and roles, cost centers, addresses, contract, budgets and buying policies, as set up in the VTEX admin."
    />
  );
  const g = await b2bGate("your organization");
  if (!g.ok) return <div data-capability="01">{header}{g.view}</div>;
  const { session, bff } = g;
  const orgId = session.me.organization?.id ?? session.me.actingAs?.organizationId;
  if (!orgId) return <div data-capability="01">{header}<Empty>Your user is not in a buyer organization.</Empty></div>;

  const org = await read(() => bff.getOrganization(orgId));
  if (org.data === null) return <div data-capability="01">{header}<BffProblem message={org.error ?? ""} /></div>;
  const units = org.data.units;
  const [users, costCenters, addresses, roles, contract, budgets, policies] = await Promise.all([
    read(() => Promise.all(units.map(async (u) => ({ unit: u, users: await bff.listUnitUsers(u.id) })))),
    read(() => Promise.all(units.map(async (u) => ({ unit: u, items: await bff.listCostCenters(u.id) })))),
    read(() => Promise.all(units.map(async (u) => ({ unit: u, items: await bff.listAddresses(u.id) })))),
    read(() => bff.listRoles()),
    read(() => bff.getContract(org.data.contractId)),
    read(() => Promise.all(units.map(async (u) => ({ unit: u, items: await bff.listBudgets(u.id) })))),
    read(() => Promise.all(units.map(async (u) => ({ unit: u, items: await bff.listBuyingPolicies(u.id) })))),
  ]);

  return (
    <div data-capability="01">
      <PageHeader
        capability="Capability 1 · Onboard the organization"
        title={org.data.name}
        subtitle={<>Customer class <strong>{org.data.customerClass || "—"}</strong> · {units.length} organization units.</>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card id="contract" title="Contract" className="lg:col-span-1">
          {contract.data === null ? <BffProblem message={contract.error ?? ""} /> : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-[var(--tw-muted)]">Name</dt><dd>{contract.data.corporateName}</dd>
              <dt className="text-[var(--tw-muted)]">Price table</dt><dd>{contract.data.priceTable || "—"}</dd>
              <dt className="text-[var(--tw-muted)]">Trade policy</dt><dd>{contract.data.tradePolicy}</dd>
              <dt className="text-[var(--tw-muted)]">Payment</dt><dd>{[...contract.data.paymentMethods, ...contract.data.paymentTerms].join(", ") || "—"}</dd>
              <dt className="text-[var(--tw-muted)]">Credit limit</dt><dd>{usd(contract.data.creditLimitCents)}</dd>
              <dt className="text-[var(--tw-muted)]">Collections</dt><dd>{contract.data.collections.join(", ") || "All"}</dd>
            </dl>
          )}
        </Card>
        <Card id="units" title="Organization units" className="lg:col-span-2">
          <table className="dense w-full">
            <thead><tr><th>Unit</th><th>Type</th><th>Path</th><th>Cost centers</th><th>Addresses</th></tr></thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.id}>
                  <td className="font-semibold">{u.name}</td>
                  <td>{u.type}</td>
                  <td className="text-xs">{u.path.join(" / ")}</td>
                  <td className="text-xs">{costCenters.data?.find((c) => c.unit.id === u.id)?.items.map((c) => `${c.code} ${c.name}`).join(", ") || "—"}</td>
                  <td className="text-xs">{addresses.data?.find((a) => a.unit.id === u.id)?.items.map((a) => `${a.street}, ${a.city}, ${a.state} ${a.zip}`).join("; ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {costCenters.data === null ? <BffProblem message={costCenters.error ?? ""} /> : null}
        </Card>
        <Card id="members" title="Users and roles" className="lg:col-span-3">
          {users.data === null ? <BffProblem message={users.error ?? ""} /> : (
            <table className="dense w-full">
              <thead><tr><th>Name</th><th>Email</th><th>Unit</th><th>Roles</th></tr></thead>
              <tbody>
                {users.data.flatMap(({ unit, users: list }) => list.map((u) => (
                  <tr key={`${unit.id}-${u.id}`}>
                    <td className="font-semibold">{u.name}</td>
                    <td>{u.email}</td>
                    <td>{unit.name}</td>
                    <td><span className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} tone="tide">{r}</Badge>)}</span></td>
                  </tr>
                )))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Storefront roles" className="lg:col-span-1">
          {roles.data === null ? <BffProblem message={roles.error ?? ""} /> : (
            <ul className="space-y-1">{roles.data.map((r) => <li key={r.id}><strong>{r.name}</strong> <span className="text-xs text-[var(--tw-muted)]">({r.resources.length} permissions)</span></li>)}</ul>
          )}
        </Card>
        <Card id="budgets" title="Budgets" className="lg:col-span-1">
          {budgets.data === null ? <BffProblem message={budgets.error ?? ""} /> : (
            <table className="dense w-full">
              <thead><tr><th>Budget</th><th className="num">Remaining</th><th>Ends</th></tr></thead>
              <tbody>
                {budgets.data.flatMap(({ unit, items }) => items.map((b) => (
                  <tr key={`${unit.id}-${b.id}`}><td>{b.name}<div className="text-xs text-[var(--tw-muted)]">{unit.name}</div></td><td className="num">{usd(b.remainingCents)} of {usd(b.amountCents)}</td><td>{formatDate(b.endDate)}</td></tr>
                )))}
              </tbody>
            </table>
          )}
        </Card>
        <Card id="policies" title="Buying policies" className="lg:col-span-1">
          {policies.data === null ? <BffProblem message={policies.error ?? ""} /> : (
            <ul className="space-y-2">
              {policies.data.flatMap(({ unit, items }) => items.map((p) => (
                <li key={`${unit.id}-${p.id}`}>
                  <strong>{p.name}</strong> <Badge tone={p.effect === "deny" ? "red" : p.effect === "bypass" ? "green" : "amber"}>{p.effect}</Badge>
                  <code className="mt-0.5 block text-xs text-[var(--tw-muted)]">{p.expression}</code>
                </li>
              )))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
