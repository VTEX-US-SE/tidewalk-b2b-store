import { catalogProducts } from "../mock/catalog";
import type { CatalogQuery, DataPort } from "./port";

function visible(q: CatalogQuery) {
  const term = q.query?.trim().toLowerCase();
  return catalogProducts().products.filter((p) => {
    if (!p.collections.some((c) => q.collections.includes(c))) return false;
    if (!p.prices[q.priceListId]) return false;
    if (q.category && p.category !== q.category) return false;
    if (!term) return true;
    const hay = `${p.name} ${p.category} ${p.subcategory ?? ""} ${p.colors.join(" ")} ${p.description} ${p.skus.map((s) => s.id).join(" ")}`.toLowerCase();
    return term.split(/\s+/).every((t) => hay.includes(t));
  });
}

export const mockAdapter: DataPort = {
  source: "mock",
  async searchProducts(q) {
    return { products: visible(q), source: "mock" };
  },
  async getProduct(id, q) {
    return { product: visible({ ...q, query: undefined, category: undefined }).find((p) => p.id === id) ?? null, source: "mock" };
  },
  async listPlatformOrders() {
    return { orders: [], source: "mock" };
  },
  async listPlatformOrgUnits() {
    return { units: null, source: "mock" };
  },
};

/** Lookup across the whole mock catalog, ignoring contract visibility (used for SKU resolution in mock mode). */
export function mockProductBySku(skuId: string) {
  const id = skuId.toUpperCase();
  for (const p of catalogProducts().products) {
    const sku = p.skus.find((s) => s.id === id);
    if (sku) return { product: p, sku };
  }
  return null;
}
