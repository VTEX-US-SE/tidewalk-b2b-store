import { B2bAccountBar, accountLinks } from "@/components/b2b/B2bAccountBar";
import { ChromeFrame } from "@/components/b2b/ChromeFrame";
import { preseasonDeadline } from "@/components/b2b/HomeBlocks";
import { navFromProducts } from "@/components/b2b/site-nav";
import { PromoBar } from "@/components/site/PromoBar";
import { catalogQuery } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { getSession } from "@/lib/session";

/** Pending approvals the session can act on. */
export function pendingApprovalsFor(s: NonNullable<Awaited<ReturnType<typeof getSession>>>) {
  return s.can.approve
    ? demo().orders.filter((o) => o.status === "pending-approval" && (!s.user.organizationId || o.organizationId === s.user.organizationId)).length
    : 0;
}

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
  const links = s ? accountLinks(s, pendingApprovalsFor(s)) : [];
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
      <ChromeFrame
        header={{
          categories: navFromProducts(products),
          cartCount,
          accountHref: s?.user.organizationId ? "/organization" : "/login",
          accountLabel: s?.user.name.split(" ")[0],
          wishlistHref: ctx ? "/catalog?favorites=1" : undefined,
          drawerLinks: links,
        }}
        accountBar={s ? <B2bAccountBar s={s} links={links} /> : null}
      />
    </>
  );
}
