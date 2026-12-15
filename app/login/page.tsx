import { login, resetDemoData } from "@/app/actions";
import { Badge, Card, PageHeader, btn } from "@/components/ui";
import { world } from "@/lib/mock/world";

export const metadata = { title: "Choose a demo user" };

const roleLabel: Record<string, string> = {
  buyer: "Buyer",
  approver: "Order Approver",
  "org-admin": "Organizational Unit Admin",
  "sales-rep": "Sales rep",
  ops: "Customer operations",
};

export default function LoginPage() {
  const groups = [
    ...world().organizations.map((o) => ({ title: o.name, subtitle: `Buyer organization, ${o.region} region`, members: world().users.filter((u) => u.organizationId === o.id) })),
    { title: "Tidewalk Footwear", subtitle: "Internal team", members: world().users.filter((u) => !u.organizationId) },
  ];
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Choose a demo user"
        subtitle="Demo sign-in. In a VTEX store the user signs in with VTEX ID and their organization unit and storefront roles come from the B2B Buyer Portal APIs."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.title} title={<span>{g.title} <span className="font-normal text-slate-500">· {g.subtitle}</span></span>}>
            <ul className="space-y-3">
              {g.members.map((u) => {
                const unit = world().orgUnits.find((x) => x.id === u.orgUnitId);
                return (
                  <li key={u.id}>
                    <form action={login} className="flex items-start justify-between gap-2 rounded-md border border-slate-200 p-3 hover:border-tide">
                      <input type="hidden" name="userId" value={u.id} />
                      <div>
                        <p className="font-medium">{u.name}</p>
                        <p className="text-xs text-slate-600">{u.title}{unit ? ` · ${unit.name}` : ""}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {u.roles.map((r) => <Badge key={r} tone={r === "sales-rep" || r === "ops" ? "tide" : "gray"}>{roleLabel[r]}</Badge>)}
                        </div>
                      </div>
                      <button className={btn.primary} aria-label={`Sign in as ${u.name}`}>Sign in</button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
      <form action={resetDemoData} className="mt-6 text-right">
        <button className={btn.secondary}>Reset demo data</button>
      </form>
    </div>
  );
}
