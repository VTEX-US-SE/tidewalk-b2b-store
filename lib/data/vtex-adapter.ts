import "server-only";
import type { Category, Order, PriceTier, Product } from "../domain/types";
import type { VtexConfig } from "../vtex/http";
import { listOrders } from "../vtex/orders";
import { listChildren, listRootUnits } from "../vtex/organization-units";
import { getFixedPrices } from "../vtex/pricing";
import { searchProducts, type IsProduct } from "../vtex/search";
import { mockAdapter } from "./mock-adapter";
import type { CatalogQuery, DataPort } from "./port";

const CATEGORIES: Category[] = ["Flip Flops", "Sandals", "Slides", "Espadrilles", "Slippers", "Swimwear", "Accessories"];

function toCategory(paths: string[] | undefined): Category {
  const joined = (paths ?? []).join(" ").toLowerCase();
  return CATEGORIES.find((c) => joined.includes(c.toLowerCase())) ?? "Sandals";
}

/** Maps an Intelligent Search product to the domain model. Price is the trade policy price (single tier). */
export function mapIsProduct(p: IsProduct, q: CatalogQuery): Product {
  const skus = p.items.map((item) => {
    const size = item.variations?.find((v) => /size/i.test(v.name))?.values[0] ?? item.name;
    const color = item.variations?.find((v) => /colou?r/i.test(v.name))?.values[0] ?? "";
    const offer = item.sellers[0]?.commertialOffer;
    // Search returns one aggregated availability, not stock per warehouse; per-DC stock
    // stays unknown here (shown as the same number for both DCs). See docs/VTEX_APIS.md.
    const available = offer?.AvailableQuantity ?? 0;
    return { id: item.itemId, color, size, stock: { east: available, west: available } };
  });
  const firstOffer = p.items[0]?.sellers[0]?.commertialOffer;
  const price: PriceTier[] = firstOffer ? [{ minQuantity: 1, unitPrice: Math.round(firstOffer.Price * 100) }] : [];
  const clusters = Object.values(p.productClusters ?? {}).map((c) => c.toLowerCase());
  return {
    id: p.productId,
    name: p.productName,
    category: toCategory(p.categories),
    description: p.description ?? "",
    colors: [...new Set(skus.map((s) => s.color).filter(Boolean))],
    msrp: firstOffer ? Math.round(firstOffer.ListPrice * 100) : 0,
    collections: q.collections,
    isNew: clusters.some((c) => c.includes("new")),
    rating: 0,
    reviewCount: 0,
    casePack: 1,
    skus,
    prices: price.length ? { [q.priceListId]: price } : {},
  };
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

export function createVtexAdapter(cfg: VtexConfig): DataPort {
  return {
    source: "vtex",
    async searchProducts(q) {
      try {
        const res = await searchProducts(cfg, { query: q.query, tradePolicy: q.tradePolicy });
        return { products: res.products.map((p) => mapIsProduct(p, q)), source: "vtex" };
      } catch (e) {
        const fallback = await mockAdapter.searchProducts(q);
        return { ...fallback, error: `VTEX call failed, showing mock: ${message(e)}` };
      }
    },
    async getProduct(id, q) {
      try {
        const res = await searchProducts(cfg, { facets: `product/${encodeURIComponent(id)}`, tradePolicy: q.tradePolicy, count: 1 });
        const raw = res.products.find((p) => p.productId === id);
        if (!raw) return { product: null, source: "vtex" };
        const product = mapIsProduct(raw, q);
        // Volume tiers: fixed prices with minQuantity on the contract's price table.
        const firstSku = product.skus[0]?.id;
        if (firstSku) {
          try {
            const fixed = await getFixedPrices(cfg, firstSku, q.priceListId);
            if (fixed.length > 0) {
              product.prices[q.priceListId] = fixed.map((f) => ({ minQuantity: f.minQuantity, unitPrice: Math.round(f.value * 100) }));
            }
          } catch {
            // Keep the single search price when the price table has no fixed prices.
          }
        }
        return { product, source: "vtex" };
      } catch (e) {
        const fallback = await mockAdapter.getProduct(id, q);
        return { ...fallback, error: `VTEX call failed, showing mock: ${message(e)}` };
      }
    },
    async listPlatformOrders() {
      try {
        const res = await listOrders(cfg, { perPage: 15 });
        const orders: Order[] = res.list.map((o) => ({
          id: o.orderId,
          organizationId: "",
          orgUnitId: "",
          costCenterId: "",
          placedBy: o.clientName,
          createdAt: o.creationDate,
          lines: [],
          subtotal: o.totalValue,
          discountTotal: 0,
          total: o.totalValue,
          paymentTerm: "",
          status: mapStatus(o.status),
          distributionCenterId: "",
          history: [{ at: o.creationDate, status: mapStatus(o.status), note: o.statusDescription }],
          source: "vtex",
        }));
        return { orders, source: "vtex" };
      } catch (e) {
        return { orders: [], source: "mock", error: `VTEX call failed, showing mock: ${message(e)}` };
      }
    },
    async listPlatformOrgUnits() {
      try {
        const roots = (await listRootUnits(cfg)) ?? [];
        const children = (await Promise.all(roots.map((r) => listChildren(cfg, r.id).catch(() => [])))).flat();
        const units = [...roots, ...(children ?? [])].map((u) => ({ id: u.id, name: u.name, parentId: u.parentId ?? null }));
        return { units, source: "vtex" };
      } catch (e) {
        return { units: null, source: "mock", error: `VTEX call failed, showing mock: ${message(e)}` };
      }
    },
  };
}

/** OMS status names to the demo's simplified statuses. https://help.vtex.com/en/docs/tutorials/order-flow-and-status */
export function mapStatus(status: string): Order["status"] {
  switch (status) {
    case "waiting-for-authorization":
    case "waiting-for-order-authorization":
      return "pending-approval";
    case "canceled":
    case "cancel":
      return "rejected";
    case "invoiced":
      return "invoiced";
    case "ready-for-handling":
    case "handling":
    case "start-handling":
      return "handling";
    default:
      return "approved";
  }
}
