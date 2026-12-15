import { B2bAccountBar, accountLinks } from "@/components/b2b/B2bAccountBar";
import { viewer, type Viewer } from "@/components/b2b/b2b-view";
import { ChromeFrame } from "@/components/b2b/ChromeFrame";
import { preseasonDeadline } from "@/components/b2b/HomeBlocks";
import { navFromProducts } from "@/components/b2b/site-nav";
import { PromoBar } from "@/components/site/PromoBar";
import { catalogQuery } from "@/lib/commerce";
import { getData } from "@/lib/data";

/** Approvals waiting for the signed-in approver (BFF), 0 when unknown. */
export async function pendingApprovals(v: Viewer): Promise<number> {
  if (!v.session?.can.approve || !v.bff) return 0;
  try {
    return (await v.bff.listApprovals({ pageSize: 1 })).total;
  } catch {
    return 0;
  }
}

/** Items in the BFF cart, 0 when unknown. */
async function cartCount(v: Viewer): Promise<number> {
  if (!v.session || !v.bff) return 0;
  try {
    return (await v.bff.getCart()).items.reduce((n, l) => n + l.quantity, 0);
  } catch {
    return 0;
  }
}

/**
 * Site chrome in the source store's layout: promo bar, sticky header with the
 * mega menu (categories from the catalog the shopper can see), and the B2B
 * account bar from the BFF session (nothing when signed out).
 */
export async function Header() {
  const v = await viewer();
  const s = v.session;
  const ctx = s?.context ?? null;
  const [products, count, approvals] = await Promise.all([
    getData().searchProducts(catalogQuery(ctx)).then((r) => r.products).catch(() => []),
    cartCount(v),
    pendingApprovals(v),
  ]);
  const links = s ? accountLinks(s, approvals) : [{ label: "Sign in", href: "/login" }];
  const deadline = preseasonDeadline().toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <>
      <PromoBar
        messages={[
          { text: `Pre-season orders close ${deadline}.`, link: { label: "Book new styles", href: "/catalog?new=1" } },
          { text: "Mixed-size case packs. Volume pricing from the first case." },
          { text: "Ships from our East and West distribution centers.", link: { label: "Coverage", href: "/distribution" } },
        ]}
      />
      <ChromeFrame
        header={{
          categories: navFromProducts(products),
          cartCount: count,
          accountHref: s ? (s.user.organizationId ? "/organization" : "/orders") : "/login",
          accountLabel: s ? s.user.name.split(" ")[0] : "Sign in",
          wishlistHref: s ? "/lists" : undefined,
          drawerLinks: links,
        }}
        accountBar={s ? <B2bAccountBar s={s} links={links} /> : null}
      />
    </>
  );
}
