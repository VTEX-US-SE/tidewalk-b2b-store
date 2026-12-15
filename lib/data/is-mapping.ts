import type { PriceTier, Product, Sku } from "../domain/types";
import type { PublicIsItem, PublicIsProduct } from "../vtex/search";

/** Price key used for Intelligent Search prices (the account's own price for the shopper's trade policy). */
export const IS_PRICE_KEY = "default";

const DEPARTMENTS = new Set(["Women", "Men", "Kids"]);

function variation(item: PublicIsItem, name: string) {
  return item.variations?.find((v) => v.name.toLowerCase() === name.toLowerCase())?.values?.[0] ?? "";
}

function offer(item: PublicIsItem) {
  return item.sellers?.[0]?.commertialOffer ?? { Price: 0, ListPrice: 0, AvailableQuantity: 0 };
}

const cents = (usd: number) => Math.round((usd ?? 0) * 100);

/**
 * Maps an Intelligent Search product (public storefront route) to the app's
 * Product. Prices, images and availability come from VTEX. Per-customer tiers
 * and stock per distribution center are not in the public search response: the
 * BFF supplies them (getPriceForSkus, getInventory); here the single IS price is
 * the only tier and the aggregate availability is shown for both DCs.
 */
export function mapIsProduct(p: PublicIsProduct): Product {
  const trail = (p.categories?.[0] ?? "").split("/").filter(Boolean);
  const leaf = trail[trail.length - 1] ?? "";
  const department = DEPARTMENTS.has(trail[0]) ? trail[0] : undefined;
  const skus: Sku[] = (p.items ?? []).map((it) => {
    const o = offer(it);
    return {
      // VTEX SKU id: what the BFF cart, price and inventory calls take. The RefId is kept in the name lookups by the BFF (quick order).
      id: it.itemId,
      color: variation(it, "Color"),
      size: variation(it, "Size") || "One Size",
      stock: { east: o.AvailableQuantity, west: o.AvailableQuantity },
      images: (it.images ?? []).map((im) => im.imageUrl),
    };
  });
  const offers = (p.items ?? []).map(offer).filter((o) => o.Price > 0);
  const price = offers.length ? Math.min(...offers.map((o) => o.Price)) : 0;
  const list = offers.length ? Math.max(...offers.map((o) => o.ListPrice || o.Price)) : 0;
  const tiers: PriceTier[] = [{ minQuantity: 1, unitPrice: cents(price) }];
  const casePack = p.properties?.find((x) => /case\s*pack/i.test(x.name))?.values?.[0];
  const clusters = Array.isArray(p.productClusters) ? p.productClusters.map((c) => c.name) : Object.values(p.productClusters ?? {});
  return {
    id: p.linkText,
    name: p.productName,
    // Footwear styles group by their leaf ("Flip Flops"); swimwear and accessories by the family.
    category: (trail[1] === "Footwear" ? leaf : trail[1]) || leaf || "Other",
    department,
    subcategory: trail[1] !== "Footwear" && trail.length > 2 ? leaf : undefined,
    description: (p.description ?? "").replace(/<[^>]+>/g, "").trim(),
    colors: [...new Set(skus.map((s) => s.color).filter(Boolean))],
    msrp: cents(list),
    collections: [],
    isNew: clusters.some((c) => /new/i.test(c)),
    rating: 0,
    reviewCount: 0,
    casePack: Number(casePack?.match(/\d+/)?.[0]) || 12,
    skus,
    prices: { [IS_PRICE_KEY]: tiers },
  };
}
