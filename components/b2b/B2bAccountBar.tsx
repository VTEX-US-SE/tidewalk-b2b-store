import Link from "next/link";
import { stopImpersonation } from "@/app/actions";
import { AccountBar } from "@/components/site/AccountBar";
import type { Session } from "@/lib/session";

export type AccountLink = { label: string; href: string };

/** Role-gated account links (orders, quotes, approvals with count, ...). */
export function accountLinks(s: Session, pendingApprovals: number): AccountLink[] {
  const links: AccountLink[] = [];
  if (s.context) links.push({ label: "Quick order", href: "/quick-order" }, { label: "Lists", href: "/lists" });
  links.push({ label: "Orders", href: "/orders" }, { label: "Quotes", href: "/quotes" });
  if (s.can.approve) links.push({ label: pendingApprovals ? `Approvals (${pendingApprovals})` : "Approvals", href: "/approvals" });
  if (s.user.organizationId) links.push({ label: "Organization", href: "/organization" });
  if (s.can.sell) links.push({ label: "Assisted selling", href: "/assisted" }, { label: "Quotas", href: "/quotas" });
  links.push({ label: "Distribution", href: "/distribution" });
  return links;
}

/**
 * SKIN's AccountBar filled from the BFF session (getMe + contract):
 * organization, unit, customer class, price table, and the rep's
 * "acting for" pill. Rendered only for a signed-in session.
 */
export function B2bAccountBar({ s, links }: { s: Session; links: AccountLink[] }) {
  const ctx = s.context;
  return (
    <AccountBar
      organization={ctx?.organization.name || s.user.name}
      unit={ctx?.unit.name}
      profile={ctx?.organization.profile || undefined}
      priceList={ctx?.priceList.name || undefined}
      impersonating={s.isImpersonating ? { customerName: ctx?.organization.name ?? "", stopAction: stopImpersonation } : undefined}
      actions={
        <nav aria-label="Account" className="hidden flex-wrap items-center gap-3 lg:flex">
          {links.filter((l) => !["Quick order", "Lists"].includes(l.label)).map((l) => (
            <Link key={l.href} href={l.href} className="font-bold underline-offset-2 hover:underline">{l.label}</Link>
          ))}
        </nav>
      }
    />
  );
}
