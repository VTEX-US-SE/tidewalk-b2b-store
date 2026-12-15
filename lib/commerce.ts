import "server-only";
import { effectiveDiscountPct, evaluateApproval, pendingStep } from "./domain/approval";
import { routeToDc } from "./domain/distribution";
import { priceLines, totals } from "./domain/pricing";
import { checkQuota, quotaStatus } from "./domain/quota";
import type { ApproverRole, CartLine, Order, OrgUnit, PricedLine, Product, User } from "./domain/types";
import { getData } from "./data";
import { demo, nextId } from "./data/demo-store";
import { mockProductBySku } from "./data/mock-adapter";
import type { CatalogQuery } from "./data/port";
import { world } from "./mock/world";
import type { BuyerContext, Session } from "./session";

export function catalogQuery(ctx: BuyerContext, extra: Partial<CatalogQuery> = {}): CatalogQuery {
  return {
    collections: ctx.contract.collections,
    tradePolicy: ctx.contract.tradePolicy,
    priceListId: ctx.priceList.id,
    ...extra,
  };
}

export async function productsFor(ctx: BuyerContext, productIds: string[]): Promise<Map<string, Product>> {
  const data = getData();
  const unique = [...new Set(productIds)];
  const found = await Promise.all(unique.map((id) => data.getProduct(id, catalogQuery(ctx))));
  const map = new Map<string, Product>();
  found.forEach((r) => r.product && map.set(r.product.id, r.product));
  return map;
}

/** Resolves a SKU code to a product the buyer's contract can see. */
export async function resolveSku(ctx: BuyerContext, skuId: string) {
  const hit = mockProductBySku(skuId);
  if (hit) {
    const visible = hit.product.collections.some((c) => ctx.contract.collections.includes(c));
    return visible ? { product: hit.product, skuId: hit.sku.id } : { error: "Not in your contract's assortment" as const };
  }
  const data = getData();
  if (data.source === "vtex") {
    const res = await data.searchProducts(catalogQuery(ctx, { query: skuId }));
    for (const p of res.products) {
      const sku = p.skus.find((s) => s.id.toUpperCase() === skuId.toUpperCase());
      if (sku) return { product: p, skuId: sku.id };
    }
  }
  return { error: "Unknown SKU" as const };
}

export async function priceCart(ctx: BuyerContext, lines: CartLine[], discountPct = 0) {
  const products = await productsFor(ctx, lines.map((l) => l.productId));
  const priced = priceLines(lines, products, ctx.priceList.id, discountPct);
  return { products, lines: priced, ...totals(priced) };
}

export function repForOrganization(orgId: string): User | null {
  const org = world().organizations.find((o) => o.id === orgId);
  return world().users.find((u) => u.id === org?.salesRepId) ?? null;
}

/** Pairs of a new product consumed by a rep's customers (season baseline + live orders not rejected). */
export function quotaUsed(repId: string, productId: string): number {
  const s = demo();
  const rep = world().users.find((u) => u.id === repId);
  const orgs = new Set(rep?.accountIds ?? []);
  const live = s.orders
    .filter((o) => orgs.has(o.organizationId) && o.status !== "rejected")
    .flatMap((o) => o.lines)
    .filter((l) => l.productId === productId)
    .reduce((n, l) => n + l.quantity, 0);
  return (s.quotaBaseline.get(`${repId}|${productId}`) ?? 0) + live;
}

export function quotaFor(repId: string, productId: string) {
  const allocation = world().quotaAllocations.find((a) => a.repId === repId && a.productId === productId);
  if (!allocation) return null;
  return quotaStatus(allocation.allocated, quotaUsed(repId, productId));
}

/** Checks every new product in a set of lines against the rep's allocation. */
export function quotaViolations(orgId: string, lines: CartLine[], products: Map<string, Product>) {
  const rep = repForOrganization(orgId);
  const byProduct = new Map<string, number>();
  for (const l of lines) {
    if (products.get(l.productId)?.isNew) byProduct.set(l.productId, (byProduct.get(l.productId) ?? 0) + l.quantity);
  }
  const problems: { productId: string; productName: string; message: string }[] = [];
  for (const [productId, qty] of byProduct) {
    const name = products.get(productId)?.name ?? productId;
    const allocation = rep ? world().quotaAllocations.find((a) => a.repId === rep.id && a.productId === productId) : undefined;
    if (!rep || !allocation) {
      problems.push({ productId, productName: name, message: "No allocation for this new product" });
      continue;
    }
    const check = checkQuota(allocation.allocated, quotaUsed(rep.id, productId), qty);
    if (!check.ok) problems.push({ productId, productName: name, message: `${check.message} (allocation of ${rep.name})` });
  }
  return problems;
}

export function dcForUnit(unit: OrgUnit) {
  return routeToDc(world().distributionCenters, { state: unit.address.state, zip: unit.address.zip });
}

export type PlaceResult = { ok: true; order: Order } | { ok: false; errors: string[] };

export async function placeOrder(
  session: Session,
  input: { lines: CartLine[]; costCenterId: string; paymentTerm: string; discountPct?: number; quoteId?: string },
): Promise<PlaceResult> {
  const ctx = session.context;
  const buyer = session.buyer;
  if (!ctx || !buyer || !session.can.buy) return { ok: false, errors: ["You can't place orders in this session"] };
  if (input.lines.length === 0) return { ok: false, errors: ["The cart is empty"] };
  if (!ctx.contract.paymentTerms.includes(input.paymentTerm)) return { ok: false, errors: ["Payment term not in contract"] };
  const costCenter = ctx.unit.costCenters.find((c) => c.id === input.costCenterId);
  if (!costCenter) return { ok: false, errors: ["Pick a cost center"] };

  const priced = await priceCart(ctx, input.lines, input.discountPct ?? 0);
  const violations = quotaViolations(ctx.organization.id, input.lines, priced.products);
  if (violations.length) return { ok: false, errors: violations.map((v) => `${v.productName}: ${v.message}`) };

  const route = dcForUnit(ctx.unit);
  const decision = evaluateApproval(
    { total: priced.total, discountPct: input.discountPct ?? 0 },
    ctx.unit,
  );
  const now = new Date().toISOString();
  const pending = decision.outcome === "pending-approval";
  const order: Order = {
    id: nextId("TW"),
    organizationId: ctx.organization.id,
    orgUnitId: ctx.unit.id,
    costCenterId: costCenter.id,
    placedBy: buyer.id,
    placedByRepId: session.isImpersonating ? session.user.id : undefined,
    createdAt: now,
    lines: priced.lines,
    subtotal: priced.subtotal,
    discountTotal: priced.discountTotal,
    total: priced.total,
    paymentTerm: input.paymentTerm,
    status: pending ? "pending-approval" : "approved",
    distributionCenterId: route?.dc.id ?? "",
    approval: pending ? { reason: decision.reasons.join("; "), approverRoles: decision.approverRoles } : undefined,
    history: [
      {
        at: now,
        status: pending ? "pending-approval" : "approved",
        note: pending ? `Held by buying policy: ${decision.reasons.join("; ")}` : "Auto-approved by buying policy",
        by: session.user.id,
      },
    ],
    quoteId: input.quoteId,
    source: "mock",
  };
  demo().orders.unshift(order);
  return { ok: true, order };
}

export function discountOf(lines: PricedLine[]) {
  const t = totals(lines);
  return effectiveDiscountPct(t.subtotal, t.total);
}

/** Orders the session may see: buyers their unit(s), managers their org, reps their accounts, ops all. */
export function visibleOrders(session: Session): Order[] {
  const all = demo().orders;
  const u = session.user;
  if (u.roles.includes("ops")) return all;
  if (u.roles.includes("sales-rep")) return all.filter((o) => u.accountIds?.includes(o.organizationId));
  if (u.roles.includes("org-admin") || u.roles.includes("approver")) return all.filter((o) => o.organizationId === u.organizationId);
  return all.filter((o) => o.orgUnitId === u.orgUnitId);
}

export type DcKey = "east" | "west";

/** Which DC serves the unit, and a delivery estimate from each DC (demo lead times). */
export function deliveryView(unit: OrgUnit) {
  const route = dcForUnit(unit);
  const home: DcKey = route?.region === "West" ? "west" : "east";
  return {
    home,
    homeDc: world().distributionCenters.find((d) => d.serves === (home === "west" ? "West" : "East"))!,
    eta: (dc: DcKey) => (dc === home ? "2-3 business days" : "5-7 business days"),
  };
}

/** Open (not yet paid) amount on invoice terms: orders not rejected and not delivered more than 30 days ago. */
export function openBalance(orgId: string): number {
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  return demo().orders
    .filter((o) => o.organizationId === orgId && o.status !== "rejected")
    .filter((o) => !(o.status === "delivered" && new Date(o.createdAt).getTime() < cutoff))
    .reduce((n, o) => n + o.total, 0);
}

/** The approver step this session works: an org approver for its own organization, the sales admin for every account. */
export function approverRoleOf(session: Session): ApproverRole | null {
  if (session.user.roles.includes("ops")) return "sales-admin";
  if (session.user.roles.includes("approver")) return "org-approver";
  return null;
}

/** Pending orders waiting on this session's step. */
export function approvalQueue(session: Session): Order[] {
  const role = approverRoleOf(session);
  if (!role) return [];
  return demo().orders.filter(
    (o) =>
      o.status === "pending-approval" &&
      pendingStep(o.approval) === role &&
      (role === "sales-admin" || o.organizationId === session.user.organizationId),
  );
}
