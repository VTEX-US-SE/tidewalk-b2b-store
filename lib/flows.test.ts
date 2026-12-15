import { beforeEach, describe, expect, it, vi } from "vitest";

// End-to-end flows on the mock data layer (catalog dump when present, else the
// fallback products; organizations and users from catalog/b2b-seed.json).
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const { sessionFor } = await import("./session");
const { approvalQueue, dcForUnit, placeOrder, priceCart, quotaFor, quotaViolations, resolveSku, visibleOrders } = await import("./commerce");
const { resetDemo, demo } = await import("./data/demo-store");
const { catalogProducts } = await import("./mock/catalog");
const { world } = await import("./mock/world");

function session(userId: string, actingAs?: string) {
  const s = sessionFor({ userId, actingAs });
  if (!s) throw new Error(`no session for ${userId}`);
  return s;
}

/** A SKU of a non-new product the buyer's contract can see. */
function visibleSku(userId: string, skip = 0) {
  const ctx = session(userId).context!;
  const p = catalogProducts().products.filter((x) => !x.isNew && x.collections.some((c) => ctx.contract.collections.includes(c)))[skip];
  return { productId: p.id, skuId: p.skus[0].id };
}

beforeEach(() => resetDemo());

describe("demo world from b2b-seed.json", () => {
  it("has the seed's organizations, reps and both DCs", () => {
    const w = world();
    expect(w.source).toBe("b2b-seed");
    expect(w.organizations.map((o) => o.profile).sort()).toEqual(["Franchise Store", "Franchise Store", "Grocery Chain", "Neighborhood Store", "Supermarket"]);
    expect(w.users.filter((u) => u.roles.includes("sales-rep"))).toHaveLength(5);
    expect(w.distributionCenters.map((d) => d.serves).sort()).toEqual(["East", "West"]);
  });

  it("prices each organization with its own price table (capability 2)", () => {
    const casey = session("u-freshway-casey").context!;
    const sam = session("u-pacific-grocers-sam").context!;
    expect(casey.priceList.id).toBe("pt-supermarket");
    expect(sam.priceList.id).toBe("pt-grocery");
    const shared = catalogProducts().products.find((p) => p.prices["pt-supermarket"] && p.prices["pt-grocery"] && !p.isNew)!;
    expect(shared.prices["pt-supermarket"][0].unitPrice).toBeLessThan(shared.prices["pt-grocery"][0].unitPrice);
  });

  it("routes East units to New York and West units to Colorado (capability 10)", () => {
    expect(dcForUnit(session("u-freshway-casey").context!.unit)?.region).toBe("East");
    expect(dcForUnit(session("u-pacific-grocers-sam").context!.unit)?.region).toBe("West");
  });
});

describe("clean demo start", () => {
  it("starts with empty carts, lists, quotes, approvals and untouched quotas", () => {
    const d = demo();
    expect(d.carts.size).toBe(0);
    expect(d.wishlists.size).toBe(0);
    expect(d.savedCarts).toHaveLength(0);
    expect(d.quotes).toHaveLength(0);
    expect(d.orders.filter((o) => o.status === "pending-approval")).toHaveLength(0);
    for (const a of world().quotaAllocations) expect(quotaFor(a.repId, a.productId)?.used).toBe(0);
  });

  it("keeps past orders with tracking and invoices for every organization unit", () => {
    const w = world();
    for (const u of w.orgUnits) {
      const mine = demo().orders.filter((o) => o.orgUnitId === u.id);
      expect(mine.some((o) => o.status === "delivered" && o.tracking && o.invoice)).toBe(true);
      expect(mine.some((o) => o.status === "invoiced" && o.invoice)).toBe(true);
    }
  });

  it("the seed's reference quote and saved cart still price for their owners", async () => {
    const w = world();
    for (const q of w.sampleQuotes ?? []) expect((await priceCart(session(q.createdBy).context!, q.lines)).lines.length).toBe(q.lines.length);
    for (const c of w.sampleSavedCarts ?? []) expect((await priceCart(session(c.ownerId).context!, c.lines)).lines.length).toBe(c.lines.length);
  });

  it("reset clears what the demo created", async () => {
    const casey = session("u-freshway-casey");
    const before = demo().orders.length;
    await placeOrder(casey, { lines: [{ ...visibleSku("u-freshway-casey"), quantity: 12 }], costCenterId: casey.context!.unit.costCenters[0].id, paymentTerm: casey.context!.contract.paymentTerms[0] });
    expect(demo().orders.length).toBe(before + 1);
    resetDemo();
    expect(demo().orders.length).toBe(before);
  });
});

describe("order flows", () => {
  it("auto-approves a small order and shows it to the buyer and the rep (capabilities 3, 9)", async () => {
    const casey = session("u-freshway-casey");
    const line = { ...visibleSku("u-freshway-casey"), quantity: 12 };
    const r = await placeOrder(casey, { lines: [line], costCenterId: casey.context!.unit.costCenters[0].id, paymentTerm: casey.context!.contract.paymentTerms[0] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.status).toBe("approved");
    expect(visibleOrders(casey).some((o) => o.id === r.order.id)).toBe(true);
    expect(visibleOrders(session("u-rep-ne")).some((o) => o.id === r.order.id)).toBe(true);
    expect(visibleOrders(session("u-rep-pac")).some((o) => o.id === r.order.id)).toBe(false);
  });

  it("holds an order over the order limit for the organization's approver (capability 7)", async () => {
    const sam = session("u-pacific-grocers-sam");
    const lines = [0, 1, 2].map((i) => ({ ...visibleSku("u-pacific-grocers-sam", i), quantity: 600 }));
    const r = await placeOrder(sam, { lines, costCenterId: sam.context!.unit.costCenters[0].id, paymentTerm: sam.context!.contract.paymentTerms[0] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.status).toBe("pending-approval");
    expect(r.order.approval?.approverRoles).toEqual(["org-approver"]);
    expect(approvalQueue(session("u-pacific-grocers-riley")).map((o) => o.id)).toContain(r.order.id);
    expect(approvalQueue(session("u-freshway-avery")).map((o) => o.id)).not.toContain(r.order.id);
    expect(approvalQueue(session("u-sales-admin")).map((o) => o.id)).not.toContain(r.order.id);
  });

  it("sends a discount over the organization's limit to Tidewalk's sales admin", async () => {
    const sam = session("u-pacific-grocers-sam");
    const line = { ...visibleSku("u-pacific-grocers-sam"), quantity: 12 };
    const r = await placeOrder(sam, { lines: [line], costCenterId: sam.context!.unit.costCenters[0].id, paymentTerm: sam.context!.contract.paymentTerms[0], discountPct: 14 });
    expect(r.ok && r.order.approval?.approverRoles).toEqual(["sales-admin"]);
    expect(approvalQueue(session("u-sales-admin")).some((o) => r.ok && o.id === r.order.id)).toBe(true);
  });

  it("lets a rep place an order on a buyer's behalf and records it (capability 6)", async () => {
    const rep = session("u-rep-ne", "u-freshway-casey");
    expect(rep.isImpersonating).toBe(true);
    const line = { ...visibleSku("u-freshway-casey"), quantity: 12 };
    const r = await placeOrder(rep, { lines: [line], costCenterId: rep.context!.unit.costCenters[0].id, paymentTerm: rep.context!.contract.paymentTerms[0] });
    expect(r.ok && r.order.placedByRepId).toBe("u-rep-ne");
    expect(r.ok && r.order.placedBy).toBe("u-freshway-casey");
    // A rep can't act for another rep's account.
    expect(session("u-rep-ne", "u-pacific-grocers-sam").isImpersonating).toBe(false);
  });

  it("resolves quick-order SKUs within the contract and prices volume tiers (capabilities 3, 4)", async () => {
    const ctx = session("u-freshway-casey").context!;
    const { skuId, productId } = visibleSku("u-freshway-casey");
    expect((await resolveSku(ctx, skuId)).product?.id).toBe(productId);
    expect((await resolveSku(ctx, "NOPE-1")).error).toBe("Unknown SKU");
    const one = await priceCart(ctx, [{ productId, skuId, quantity: 1 }]);
    const many = await priceCart(ctx, [{ productId, skuId, quantity: 144 }]);
    expect(many.lines[0].unitPrice).toBeLessThan(one.lines[0].unitPrice);
  });

  it("blocks new products over the rep's remaining allocation (capability 8)", () => {
    const fresh = catalogProducts().products.find((p) => p.isNew)!;
    const rep = world().quotaAllocations.find((a) => a.productId === fresh.id)!.repId;
    const org = world().organizations.find((o) => o.salesRepId === rep)!;
    const q = quotaFor(rep, fresh.id)!;
    const products = new Map([[fresh.id, fresh]]);
    const over = quotaViolations(org.id, [{ productId: fresh.id, skuId: fresh.skus[0].id, quantity: q.remaining + 1 }], products);
    const within = quotaViolations(org.id, [{ productId: fresh.id, skuId: fresh.skus[0].id, quantity: q.remaining }], products);
    expect(over).toHaveLength(1);
    expect(within).toHaveLength(0);
    expect(demo().orders.length).toBeGreaterThan(0);
  });
});
