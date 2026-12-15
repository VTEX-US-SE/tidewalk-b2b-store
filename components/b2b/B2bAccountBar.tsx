import Link from "next/link";
import { stopImpersonation, switchPersona, switchUnit } from "@/app/actions";
import { AccountBar } from "@/components/site/AccountBar";
import { dcForUnit, repForOrganization } from "@/lib/commerce";
import { demoPersonas, unitsFor, type Session } from "@/lib/session";
import { UnitSwitcher } from "./UnitSwitcher";

export type AccountLink = { label: string; href: string };

/** Role-gated account links (orders, quotes, approvals with count, ...). */
export function accountLinks(s: Session, pendingApprovals: number): AccountLink[] {
  const links: AccountLink[] = [];
  if (s.context) links.push({ label: "Quick order", href: "/quick-order" }, { label: "Lists", href: "/lists" });
  links.push({ label: "Orders", href: "/orders" }, { label: "Quotes", href: "/quotes" });
  if (s.can.approve) links.push({ label: pendingApprovals ? `Approvals (${pendingApprovals})` : "Approvals", href: "/approvals" });
  if (s.user.organizationId) links.push({ label: "Organization", href: "/organization" });
  if (s.can.sell) links.push({ label: "Assisted selling", href: "/assisted" });
  if (s.can.sell || s.user.roles.includes("ops")) links.push({ label: "Quotas", href: "/quotas" });
  links.push({ label: "Distribution", href: "/distribution" });
  return links;
}

/** SKIN's AccountBar filled from the session: org, unit (switcher), profile, price list, rep, DC, persona switcher. */
export function B2bAccountBar({ s, links }: { s: Session; links: AccountLink[] }) {
  const ctx = s.context;
  const route = ctx ? dcForUnit(ctx.unit) : null;
  const rep = ctx ? repForOrganization(ctx.organization.id) : null;
  const units = s.buyer ? unitsFor(s.buyer) : [];
  return (
    <AccountBar
      organization={ctx?.organization.name ?? "Tidewalk Footwear"}
      unit={ctx && units.length <= 1 ? ctx.unit.name : undefined}
      profile={ctx?.organization.profile}
      priceList={ctx?.priceList.name}
      salesRep={rep ? { name: rep.name, email: rep.email, phone: rep.phone } : undefined}
      distributionCenter={route ? `${route.dc.city}, ${route.dc.state}` : undefined}
      personaGroups={demoPersonas()}
      currentPersonaId={s.user.id}
      switchAction={switchPersona}
      impersonating={s.isImpersonating && s.buyer ? { customerName: `${s.buyer.name}, ${ctx?.organization.name ?? ""}`, stopAction: stopImpersonation } : undefined}
      actions={
        <>
          {ctx && units.length > 1 ? (
            <UnitSwitcher
              action={switchUnit}
              value={ctx.unit.id}
              options={units.map((u) => ({ value: u.id, label: `${u.kind === "HQ" ? "HQ" : "Store"}: ${u.name}` }))}
            />
          ) : null}
          <nav aria-label="Account" className="hidden flex-wrap items-center gap-3 lg:flex">
            {links.filter((l) => !["Quick order", "Lists"].includes(l.label)).map((l) => (
              <Link key={l.href} href={l.href} className="font-bold underline-offset-2 hover:underline">{l.label}</Link>
            ))}
          </nav>
        </>
      }
    />
  );
}
