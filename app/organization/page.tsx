import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { Card, PageHeader, PageSkeleton, Pill, Skeleton } from "@/components/store/ui";
import { formatCents, formatDate } from "@/lib/store/product";
import { gqlServer, requireViewer, type Viewer } from "@/lib/store/server";

export const metadata: Metadata = { title: "My organization" };

/** Each section queries on its own so one missing permission doesn't blank the page. */
async function section<T>(query: string, variables?: Record<string, unknown>): Promise<T | null> {
  try {
    return await gqlServer<T>(query, variables);
  } catch (err) {
    console.warn("[organization]", (err as Error).message);
    return null;
  }
}

export default function OrganizationPage() {
  return (
    <AccountShell>
      <Suspense fallback={<PageSkeleton />}>
        <Organization />
      </Suspense>
    </AccountShell>
  );
}

async function Organization() {
  const viewer = await requireViewer("/organization");
  return (
    <>
      <PageHeader
        eyebrow={viewer.contract?.corporateName ?? viewer.contract?.name ?? "Organization"}
        title={viewer.orgUnit?.name ?? "My organization"}
        description={viewer.orgUnit?.path.length ? viewer.orgUnit.path.join(" › ") : undefined}
      />
      <Profile viewer={viewer} />
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Section title="Budgets" id="budgets">
          <Budgets />
        </Section>
        <Section title="Buying policies">
          <Policies />
        </Section>
        <Section title="Users" wide>
          <Users />
        </Section>
        <Section title="Addresses">
          <Addresses />
        </Section>
        <Section title="Units">
          <Units />
        </Section>
      </div>
    </>
  );
}

function Profile({ viewer }: { viewer: Viewer }) {
  return (
    <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
      {[
        ["Signed in as", viewer.email],
        ["Roles", viewer.roles.join(", ") || "—"],
        ["Contract", viewer.contract?.name ?? viewer.contractId ?? "—"],
        ["Price tables", viewer.contract?.priceTables.join(", ") || "Default"],
      ].map(([k, v]) => (
        <div key={k}>
          <p className="eyebrow text-[11px] text-muted">{k}</p>
          <p className="mt-1 break-words text-sm font-medium text-ink">{v}</p>
        </div>
      ))}
    </Card>
  );
}

function Section({ title, id, wide, children }: { title: string; id?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-32 ${wide ? "xl:col-span-2" : ""}`}>
      <Card className="h-full p-5">
        <h2 className="mb-4 font-display text-lg text-ink">{title}</h2>
        <Suspense fallback={<Skeleton className="h-24" />}>{children}</Suspense>
      </Card>
    </section>
  );
}

const Unavailable = () => <p className="text-sm text-muted">Not available for your account right now.</p>;
const None = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted">{children}</p>;

async function Budgets() {
  const d = await section<{ b2bBudgets: { id: string; name: string; amountCents: number; usedCents: number; remainingCents: number; endDate: string | null }[] }>(
    `query { b2bBudgets { id name amountCents usedCents remainingCents endDate } }`,
  );
  if (!d) return <Unavailable />;
  if (!d.b2bBudgets.length) return <None>No budgets are set for this unit.</None>;
  return (
    <ul className="space-y-4">
      {d.b2bBudgets.map((b) => {
        const pct = b.amountCents ? Math.min(100, Math.round((b.usedCents / b.amountCents) * 100)) : 0;
        return (
          <li key={b.id}>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-ink">{b.name}</span>
              <span className="text-muted">
                {formatCents(b.remainingCents)} left of {formatCents(b.amountCents)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-tint" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.name} used`}>
              <div className={`h-full ${pct > 85 ? "bg-danger" : "bg-brand"}`} style={{ width: `${pct}%` }} />
            </div>
            {b.endDate && <p className="mt-1 text-xs text-muted">Resets {formatDate(b.endDate)}</p>}
          </li>
        );
      })}
    </ul>
  );
}

async function Policies() {
  const d = await section<{ b2bBuyingPolicies: { id: string; name: string; description: string | null; actionLabel: string | null }[] }>(
    `query { b2bBuyingPolicies { id name description actionLabel } }`,
  );
  if (!d) return <Unavailable />;
  if (!d.b2bBuyingPolicies.length) return <None>No buying policies: orders go straight to fulfillment.</None>;
  return (
    <ul className="divide-y divide-line">
      {d.b2bBuyingPolicies.map((p) => (
        <li key={p.id} className="py-2.5 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
            {p.name} {p.actionLabel && <Pill tone="warning">{p.actionLabel}</Pill>}
          </p>
          {p.description && <p className="mt-0.5 text-xs text-muted">{p.description}</p>}
        </li>
      ))}
    </ul>
  );
}

async function Users() {
  const d = await section<{ b2bUsers: { total: number; items: { id: string; name: string | null; email: string; roles: string[] }[] } }>(
    `query { b2bUsers { total items { id name email roles } } }`,
  );
  if (!d) return <Unavailable />;
  if (!d.b2bUsers.items.length) return <None>No other users in this unit.</None>;
  return (
    <div className="overflow-x-auto">
      <table className="data">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Roles</th>
          </tr>
        </thead>
        <tbody>
          {d.b2bUsers.items.map((u) => (
            <tr key={u.id}>
              <td className="font-medium text-ink">{u.name ?? "—"}</td>
              <td className="text-muted">{u.email}</td>
              <td>
                <span className="flex flex-wrap gap-1">
                  {u.roles.map((r) => (
                    <Pill key={r}>{r}</Pill>
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.b2bUsers.total > d.b2bUsers.items.length && <p className="mt-2 text-xs text-muted">{d.b2bUsers.total} users in total.</p>}
    </div>
  );
}

async function Addresses() {
  const d = await section<{ b2bAddresses: { id: string; name: string; types: string[]; isDefault: boolean; street: string | null; number: string | null; city: string | null; state: string | null; postalCode: string | null }[] }>(
    `query { b2bAddresses { id name types isDefault street number city state postalCode } }`,
  );
  if (!d) return <Unavailable />;
  if (!d.b2bAddresses.length) return <None>No addresses on file.</None>;
  return (
    <ul className="space-y-3 text-sm">
      {d.b2bAddresses.map((a) => (
        <li key={a.id}>
          <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
            {a.name} {a.isDefault && <Pill tone="brand">Default</Pill>}
            {a.types.map((t) => (
              <Pill key={t}>{t}</Pill>
            ))}
          </p>
          <p className="text-muted">
            {[a.street, a.number].filter(Boolean).join(" ")}, {a.city}, {a.state} {a.postalCode}
          </p>
        </li>
      ))}
    </ul>
  );
}

async function Units() {
  const d = await section<{ b2bOrgUnitChildren: { id: string; name: string; childrenCount: number }[] }>(`query { b2bOrgUnitChildren { id name childrenCount } }`);
  if (!d) return <Unavailable />;
  if (!d.b2bOrgUnitChildren.length) return <None>This unit has no sub-units.</None>;
  return (
    <ul className="divide-y divide-line text-sm">
      {d.b2bOrgUnitChildren.map((u) => (
        <li key={u.id} className="flex justify-between py-2">
          <span className="text-ink">{u.name}</span>
          <span className="text-muted">{u.childrenCount} sub-units</span>
        </li>
      ))}
    </ul>
  );
}
