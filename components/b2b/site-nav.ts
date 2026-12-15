import type { NavCategory, NavColumn } from "@/components/site/SiteHeader";
import type { Product } from "@/lib/domain/types";
import { imageOf } from "./product-view";

export const DEPARTMENTS = ["Women", "Men", "Kids"] as const;
const FOOTWEAR = ["Flip Flops", "Sandals", "Slides", "Espadrilles", "Slippers"];

export function catalogHref(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  const s = qs.toString();
  return s ? `/catalog?${s}` : "/catalog";
}

/**
 * The source's top navigation (Women, Men, Kids, New in) with mega-menu
 * columns built from the products in the buyer's catalog scope, so a buyer
 * never sees a category their contract does not grant. With no products
 * (internal user without a customer) the departments are plain links.
 */
export function navFromProducts(products: Product[]): NavCategory[] {
  const out: NavCategory[] = DEPARTMENTS.map((dept) => {
    const inDept = products.filter((p) => p.department === dept);
    const has = (c: string) => inDept.some((p) => p.category === c);
    const columns: NavColumn[] = [];
    const foot = FOOTWEAR.filter(has);
    if (foot.length) {
      columns.push({
        title: "Footwear",
        href: catalogHref({ dept }),
        links: foot.map((c) => ({ label: c, href: catalogHref({ dept, category: c }) })),
        seeAll: { label: "See all", href: catalogHref({ dept }) },
      });
    }
    const other = ["Swimwear", "Accessories"].filter(has);
    if (other.length) {
      columns.push({
        title: "Beachwear and accessories",
        links: other.map((c) => ({ label: c, href: catalogHref({ dept, category: c }) })),
      });
    }
    const fresh = inDept.filter((p) => p.isNew);
    columns.push({
      title: "Buy for your store",
      links: [
        ...(fresh.length ? [{ label: `New releases (${fresh.length})`, href: catalogHref({ dept, new: "1" }) }] : []),
        { label: "Best sellers", href: catalogHref({ dept, sort: "best" }) },
        { label: "In stock at your DC", href: catalogHref({ dept, stock: "1" }) },
      ],
    });
    const featured = inDept.slice(0, 2).map((p) => ({ label: p.name, href: `/products/${encodeURIComponent(p.id)}`, image: imageOf(p) }));
    return inDept.length
      ? { label: dept, href: catalogHref({ dept }), columns, featured }
      : { label: dept, href: catalogHref({ dept }) };
  });
  out.push({ label: "New in", href: catalogHref({ new: "1" }) });
  return out;
}
