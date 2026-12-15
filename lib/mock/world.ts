import "server-only";
import { priceLines, totals } from "../domain/pricing";
import type {
  CartLine, Contract, CustomerProfile, DistributionCenter, Order, Organization, OrgUnit, PriceList, Product,
  QuotaAllocation, Quote, RoleKey, SavedCart, User,
} from "../domain/types";
import { catalogProducts, productBySkuRef } from "./catalog";
import { b2bSeed, type B2bSeed } from "./files";
import * as hand from "./seed";

/**
 * The demo world: organizations, units, users, contracts, price lists, DCs,
 * quotas and sample orders/quotes/carts. Built from catalog/b2b-seed.json when
 * the catalog dump is loaded (the two reference each other by RefId); otherwise
 * the hand-written world in seed.ts.
 */
export interface World {
  source: "b2b-seed" | "hand-written";
  organizations: Organization[];
  contracts: Contract[];
  orgUnits: OrgUnit[];
  users: User[];
  priceLists: PriceList[];
  distributionCenters: DistributionCenter[];
  quotaAllocations: QuotaAllocation[];
  quotaBaseline: Record<string, number>;
  orders: Order[];
  quotes: Quote[];
  savedCarts: SavedCart[];
  carts: Record<string, CartLine[]>;
  wishlists: Record<string, string[]>;
  volumeTierLabels: { minQuantity: number; label: string }[];
}

const PROFILE_NAMES: Record<string, CustomerProfile> = {
  supermarket: "Supermarket",
  "grocery-chain": "Grocery Chain",
  "neighborhood-store": "Neighborhood Store",
  franchise: "Franchise Store",
};

const ROLE_MAP: Record<string, RoleKey[]> = {
  "org-admin": ["org-admin", "approver", "buyer"],
  approver: ["approver", "buyer"],
  buyer: ["buyer"],
  "sales-rep": ["sales-rep"],
  "sales-admin": ["ops"],
};

const ROLE_TITLES: Record<string, string> = {
  "org-admin": "Organization Manager",
  approver: "Approver",
  buyer: "Buyer",
  "sales-rep": "Sales Representative",
  "sales-admin": "Sales Admin",
};

function iso(daysAgo: number, hour = 14) {
  const d = new Date(Date.UTC(2026, 11, 15, hour));
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString();
}

function fromSeed(seed: B2bSeed, products: Product[]): World {
  const termName = new Map(seed.paymentTerms.map((t) => [t.id, t.name]));
  const orderLimit = Number(seed.approvalRules.find((r) => /orderTotalUSD/.test(r.condition))?.condition.match(/>\s*(\d+)/)?.[1] ?? 10000) * 100;

  const distributionCenters: DistributionCenter[] = seed.distributionCenters.map((d) => ({
    id: d.id,
    name: d.name,
    city: d.serves === "East" ? "New York" : "Denver",
    state: d.serves === "East" ? "NY" : "CO",
    serves: d.serves,
    zipRange: d.zipRange,
  }));

  const contracts: Contract[] = seed.organizations.map((o) => ({
    id: `ct-${o.id}`,
    organizationId: o.id,
    name: `${o.name} - Supply Agreement`,
    priceListId: o.priceTableId,
    collections: o.catalogScope.categoryIds.map((c) => `cat-${c}`),
    paymentTerms: o.paymentTermIds.map((t) => termName.get(t) ?? t),
    tradePolicy: "1",
    creditLimit: o.creditLimitUSD * 100,
  }));

  const organizations: Organization[] = seed.organizations.map((o) => ({
    id: o.id,
    name: o.name,
    contractId: `ct-${o.id}`,
    profile: PROFILE_NAMES[o.profile] ?? "Neighborhood Store",
    region: o.region,
    salesRepId: o.salesRepId,
  }));

  const orgUnits: OrgUnit[] = seed.organizations.flatMap((o) => {
    const hq = o.units.find((u) => u.type === "headquarters");
    return o.units.map((u) => ({
      id: u.id,
      organizationId: o.id,
      parentId: hq && u.id !== hq.id ? hq.id : null,
      name: u.name,
      kind: u.type === "headquarters" ? ("HQ" as const) : ("Store" as const),
      address: { street: u.address.street, city: u.address.city, state: u.address.state, zip: u.address.postalCode },
      costCenters: seed.costCenters.filter((c) => c.unitId === u.id).map((c) => ({ id: c.id, code: c.id.replace(/^cc-/, "").toUpperCase(), name: c.name })),
      approvalLimit: orderLimit,
      discountLimitPct: o.discountLimitPercent,
    }));
  });

  const unitDc = new Map(seed.organizations.flatMap((o) => o.units.map((u) => [u.id, u.distributionCenter] as const)));
  const unitOfCostCenter = new Map(seed.costCenters.map((c) => [c.id, c.unitId]));
  const users: User[] = seed.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    title: u.territory ? `${ROLE_TITLES[u.role]}, ${u.territory}` : ROLE_TITLES[u.role] ?? u.role,
    phone: u.organizationId ? undefined : `(555) 010-${String(1000 + (u.id.length * 97) % 9000)}`,
    roles: ROLE_MAP[u.role] ?? ["buyer"],
    organizationId: u.organizationId,
    orgUnitId: u.costCenterId ? unitOfCostCenter.get(u.costCenterId) ?? null : null,
    accountIds: u.role === "sales-admin" ? seed.organizations.map((o) => o.id) : u.assignedOrganizations,
  }));

  const priceLists: PriceList[] = seed.priceTables.map((t) => ({ id: t.id, name: t.name }));

  // New-product allocations: every new product for every rep, pairsPerRep each.
  const newProducts = products.filter((p) => p.isNew);
  const quotaAllocations: QuotaAllocation[] = seed.newProductQuotas.allocations.flatMap((a) =>
    newProducts.map((p) => ({ repId: a.salesRepId, productId: p.id, allocated: a.pairsPerRep })),
  );
  // Season-to-date usage so the demo shows partial, nearly full and exhausted allocations.
  const quotaBaseline: Record<string, number> = {};
  seed.newProductQuotas.allocations.forEach((a, ri) => {
    newProducts.forEach((p, pi) => {
      const used = [0, 24, 48, 72][(ri + pi) % 4];
      if (used) quotaBaseline[`${a.salesRepId}|${p.id}`] = Math.min(used, a.pairsPerRep);
    });
  });

  // Seed lines name dump SKU RefIds. A line the organization's contract can't buy (e.g. swimwear
  // for a supermarket, or no dump at all) is swapped for an in-stock SKU of a core style it can buy,
  // so the sample quote and saved cart always price and order.
  const canBuy = (orgId: string, p: Product) => {
    const c = contracts.find((x) => x.organizationId === orgId);
    return Boolean(c && p.prices[c.priceListId] && p.collections.some((k) => c.collections.includes(k)));
  };
  const substitutes = (orgId: string) =>
    products
      .filter((p) => !p.isNew && canBuy(orgId, p))
      .flatMap((p) => p.skus.filter((k) => k.stock.east + k.stock.west > 0).slice(0, 4).map((k) => ({ productId: p.id, skuId: k.id })));
  const lineFromRef = (orgId: string, skuRefId: string, quantity: number, index: number): CartLine | null => {
    const hit = productBySkuRef(skuRefId);
    if (hit && canBuy(orgId, hit.product)) return { productId: hit.product.id, skuId: hit.sku.id, quantity };
    const alt = substitutes(orgId)[index];
    return alt ? { ...alt, quantity } : null;
  };

  const quotes: Quote[] = seed.quotes.map((q) => ({
    id: q.id.toUpperCase(),
    name: "Summer floor set",
    organizationId: q.organizationId,
    orgUnitId: unitOfCostCenter.get(q.costCenterId) ?? "",
    createdBy: q.createdBy,
    createdAt: iso(3),
    status: q.status === "pending-seller" ? "submitted" : "draft",
    lines: q.items.flatMap((i, n) => lineFromRef(q.organizationId, i.skuRefId, i.quantity, n) ?? []),
    requestedDiscountPct: q.requestedDiscountPercent,
    discountPct: 0,
    notes: [{ at: iso(3), by: q.createdBy, text: `Planning a summer floor set for May. Can you do ${q.requestedDiscountPercent}% on this assortment?` }],
  }));

  const savedCarts: SavedCart[] = seed.savedCarts.map((c) => ({
    id: c.id.toUpperCase(),
    name: c.name,
    ownerId: c.ownerId,
    createdAt: iso(10),
    lines: c.items.flatMap((i, n) => lineFromRef(c.organizationId, i.skuRefId, i.quantity, n + 8) ?? []),
  }));

  // Sample order history per organization, priced with the organization's own price table.
  const productMap = new Map(products.map((p) => [p.id, p]));
  const core = products.filter((p) => !p.isNew && p.skus.length >= 3);
  const tracking = seed.orderTracking?.carrierTrackingUrlTemplate ?? "https://tracking.example.com/{trackingNumber}";
  const orders: Order[] = [];
  let seq = 1048200;
  seed.organizations.forEach((o, oi) => {
    const contract = contracts.find((c) => c.organizationId === o.id)!;
    const visible = core.filter((p) => p.collections.some((c) => contract.collections.includes(c)) && p.prices[o.priceTableId]);
    const units = orgUnits.filter((u) => u.organizationId === o.id);
    const buyer = users.find((u) => u.organizationId === o.id && u.roles.includes("buyer") && !u.roles.includes("org-admin")) ?? users.find((u) => u.organizationId === o.id)!;
    const plans: { days: number; status: Order["status"]; qty: number; styles: number }[] = [
      { days: 24 + oi, status: "delivered", qty: 24, styles: 2 },
      { days: 5 + oi, status: "shipped", qty: 36, styles: 1 },
      { days: 1, status: "handling", qty: 12, styles: 1 },
    ];
    if (o.profile === "grocery-chain") plans.push({ days: 0, status: "pending-approval", qty: 240, styles: 2 });
    plans.forEach((plan, pi) => {
      const unit = units[(pi + 1) % units.length];
      const styles = visible.slice((oi * 3 + pi * 2) % Math.max(1, visible.length - 2)).slice(0, plan.styles);
      const lines: CartLine[] = styles.flatMap((p) => p.skus.slice(1, 4).map((k) => ({ productId: p.id, skuId: k.id, quantity: plan.qty })));
      const priced = priceLines(lines, productMap, o.priceTableId);
      if (!priced.length) return;
      const t = totals(priced);
      const id = `TW-${seq++}`;
      const cc = unit.costCenters[0]?.id ?? "";
      const dc = distributionCenters.find((d) => d.id === unitDc.get(unit.id)) ?? distributionCenters[0];
      const trackingNumber = `1Z${String(9_000_000 + seq * 7).padStart(10, "0")}`;
      const history: Order["history"] = [{ at: iso(plan.days), status: plan.status === "pending-approval" ? "pending-approval" : "approved", note: plan.status === "pending-approval" ? `Held by buying policy: order total over ${orderLimit / 100}` : "Auto-approved by buying policy" }];
      if (["handling", "shipped", "delivered"].includes(plan.status)) history.push({ at: iso(Math.max(0, plan.days - 1), 16), status: "handling", note: `Picking at ${dc.name}` });
      if (["shipped", "delivered"].includes(plan.status)) {
        history.push({ at: iso(Math.max(0, plan.days - 1), 18), status: "invoiced", note: `Invoice INV-${seq} issued` });
        history.push({ at: iso(Math.max(0, plan.days - 2), 10), status: "shipped", note: "Handed to UPS Ground" });
      }
      if (plan.status === "delivered") history.push({ at: iso(Math.max(0, plan.days - 4), 12), status: "delivered", note: `Delivered to ${unit.name}` });
      orders.push({
        id, organizationId: o.id, orgUnitId: unit.id, costCenterId: cc, placedBy: buyer.id, createdAt: iso(plan.days),
        lines: priced, ...t, paymentTerm: contract.paymentTerms[0], status: plan.status, distributionCenterId: dc.id,
        approval: plan.status === "pending-approval" ? { reason: `Order total over the $${(orderLimit / 100).toLocaleString("en-US")} order limit`, approverRoles: ["org-approver"] } : undefined,
        tracking: ["shipped", "delivered"].includes(plan.status) ? { carrier: "UPS Ground", number: trackingNumber, url: tracking.replace("{trackingNumber}", trackingNumber) } : undefined,
        invoice: ["shipped", "delivered"].includes(plan.status) ? { number: `INV-${seq}`, issuedAt: iso(Math.max(0, plan.days - 1)), amount: t.total, url: `/orders/${id}/invoice` } : undefined,
        history,
        source: "mock",
      });
    });
  });
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // The saved cart's owner (the default demo persona) starts with a cart and a wishlist.
  const firstBuyer = users.find((u) => u.id === savedCarts[0]?.ownerId) ?? users.find((u) => u.roles.includes("buyer") && !u.roles.includes("approver"));
  const starterCart = firstBuyer ? savedCarts.find((c) => c.ownerId === firstBuyer.id)?.lines.slice(0, 2) ?? [] : [];

  return {
    source: "b2b-seed",
    organizations, contracts, orgUnits, users, priceLists, distributionCenters, quotaAllocations, quotaBaseline,
    orders, quotes, savedCarts,
    carts: firstBuyer ? { [firstBuyer.id]: starterCart } : {},
    wishlists: firstBuyer ? { [firstBuyer.id]: products.filter((p) => p.isNew).slice(0, 2).map((p) => p.id) } : {},
    volumeTierLabels: seed.volumeTiers.map((t) => ({ minQuantity: t.minQuantity, label: t.label })),
  };
}

function handWritten(): World {
  return {
    source: "hand-written",
    organizations: hand.organizations,
    contracts: hand.contracts,
    orgUnits: hand.orgUnits,
    users: hand.users,
    priceLists: hand.priceLists,
    distributionCenters: hand.distributionCenters,
    quotaAllocations: hand.quotaAllocations,
    quotaBaseline: hand.quotaBaseline,
    orders: hand.seedOrders,
    quotes: hand.seedQuotes,
    savedCarts: [
      { id: "SC-101", name: "Weekly flip flop replenishment", ownerId: "u-emma", createdAt: "2026-12-01T15:00:00.000Z",
        lines: [
          { productId: "harbor-classic", skuId: "TW-HAR-BLK-W9M8", quantity: 24 },
          { productId: "harbor-classic", skuId: "TW-HAR-BLK-W10M9", quantity: 24 },
          { productId: "harbor-slim", skuId: "TW-HAS-SND-W8M7", quantity: 12 },
        ] },
    ],
    carts: { "u-emma": [
      { productId: "harbor-classic", skuId: "TW-HAR-BLK-W9M8", quantity: 12 },
      { productId: "harbor-classic", skuId: "TW-HAR-BLK-W10M9", quantity: 12 },
    ] },
    wishlists: { "u-emma": ["breakwater-sport", "dune-slide"] },
    volumeTierLabels: [
      { minQuantity: 48, label: "48+ pairs" }, { minQuantity: 144, label: "144+ pairs" }, { minQuantity: 288, label: "288+ pairs" },
    ],
  };
}

let cache: World | null = null;

export function world(): World {
  if (!cache) {
    const seed = b2bSeed();
    cache = seed ? fromSeed(seed, catalogProducts().products) : handWritten();
  }
  return cache;
}
