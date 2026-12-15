import Link from "next/link";
import { stopImpersonation, switchPersona, switchUnit } from "@/app/actions";
import { preseasonDeadline } from "@/components/b2b/HomeBlocks";
import { navFromProducts } from "@/components/b2b/site-nav";
import { UnitSwitcher } from "@/components/b2b/UnitSwitcher";
import { AccountBar } from "@/components/site/AccountBar";
import { PromoBar } from "@/components/site/PromoBar";
import { SiteHeader, type NavLink } from "@/components/site/SiteHeader";
import { catalogQuery, dcForUnit, repForOrganization } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { demoPersonas, getSession, unitsFor } from "@/lib/session";

/**
 * Site chrome in the source store's layout: promo bar, sticky header with the
 * mega menu (categories from the buyer's catalog scope), and the B2B account
 * bar (organization, unit, price list, rep, DC, "Viewing as" switcher).
 */
export async function Header() {
  const s = await getSession();
  const ctx = s?.context ?? null;
  const products = ctx ? (await getData().searchProducts(catalogQuery(ctx))).products : [];
  const owner = s ? (s.buyer?.id ?? s.user.id) : "";
  const cartCount = s ? (demo().carts.get(owner) ?? []).reduce((n, l) => n + l.quantity, 0) : 0;
  const pendingApprovals = s?.can.approve
    ? demo().orders.filter((o) => o.status === "pending-approval" && (!s.user.organizationId || o.organizationId === s.user.organizationId)).length
    : 0;
  const route = ctx ? dcForUnit(ctx.unit) : null;
  const rep = ctx ? repForOrganization(ctx.organization.id) : null;
  const units = s?.buyer ? unitsFor(s.buyer) : [];

  const links: NavLink[] = [];
  if (s) {
    if (ctx) links.push({ label: "Quick order", href: "/quick-order" }, { label: "Lists", href: "/lists" });
    links.push({ label: "Orders", href: "/orders" }, { label: "Quotes", href: "/quotes" });
    if (s.can.approve) links.push({ label: pendingApprovals ? `Approvals (${pendingApprovals})` : "Approvals", href: "/approvals" });
    if (s.user.organizationId) links.push({ label: "Organization", href: "/organization" });
    if (s.can.sell) links.push({ label: "Assisted selling", href: "/assisted" });
    if (s.can.sell || s.user.roles.includes("ops")) links.push({ label: "Quotas", href: "/quotas" });
    links.push({ label: "Distribution", href: "/distribution" });
  }

  const deadline = preseasonDeadline().toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <>
      <PromoBar
        messages={[
          { text: `Pre-season orders close ${deadline}.`, link: { label: "Book new styles", href: "/catalog?new=1" } },
          { text: "Mixed-size case packs of 12 pairs. Volume pricing from the first case." },
          { text: "Ships from our New York and Colorado DCs.", link: { label: "Coverage", href: "/distribution" } },
        ]}
      />
      <SiteHeader
        categories={navFromProducts(products)}
        cartCount={cartCount}
        accountHref={s?.user.organizationId ? "/organization" : "/login"}
        accountLabel={s?.user.name.split(" ")[0]}
        wishlistHref={ctx ? "/catalog?favorites=1" : undefined}
        drawerLinks={links}
      />
      {s ? (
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
      ) : null}
    </>
  );
}
