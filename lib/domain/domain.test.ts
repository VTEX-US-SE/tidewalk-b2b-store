import { describe, expect, it } from "vitest";
import { effectiveDiscountPct, evaluateApproval } from "./approval";
import { regionForState, regionForZip, routeToDc } from "./distribution";
import { nextTier, priceLines, tierFor, tierSavingsPct, totals, unitPriceFor } from "./pricing";
import { parseQuickOrder } from "./quick-order";
import { checkQuota, quotaStatus } from "./quota";
import type { DistributionCenter, Product } from "./types";

const tiers = [
  { minQuantity: 144, unitPrice: 810 },
  { minQuantity: 1, unitPrice: 900 },
  { minQuantity: 48, unitPrice: 855 },
];

describe("pricing tiers", () => {
  it("picks the highest threshold reached", () => {
    expect(unitPriceFor(tiers, 1)).toBe(900);
    expect(unitPriceFor(tiers, 47)).toBe(900);
    expect(unitPriceFor(tiers, 48)).toBe(855);
    expect(unitPriceFor(tiers, 143)).toBe(855);
    expect(unitPriceFor(tiers, 144)).toBe(810);
    expect(unitPriceFor(tiers, 10_000)).toBe(810);
  });

  it("falls back to the lowest tier below every threshold", () => {
    expect(tierFor([{ minQuantity: 12, unitPrice: 500 }], 3)).toBeNull();
    expect(unitPriceFor([{ minQuantity: 12, unitPrice: 500 }], 3)).toBe(500);
  });

  it("tells how many more pairs reach the next tier", () => {
    expect(nextTier(tiers, 40)).toEqual({ tier: { minQuantity: 48, unitPrice: 855 }, missing: 8 });
    expect(nextTier(tiers, 200)).toBeNull();
  });

  it("computes savings versus the base tier", () => {
    expect(tierSavingsPct(tiers, { minQuantity: 144, unitPrice: 810 })).toBe(10);
  });

  it("counts all sizes of a style toward the tier", () => {
    const product: Product = {
      id: "p1", name: "Harbor", category: "Flip Flops", description: "", colors: ["Black"], msrp: 2099, collections: [],
      isNew: false, rating: 4, reviewCount: 1, casePack: 1,
      skus: [{ id: "A-8", color: "Black", size: "US W 8.5-9 / M 7.5-8", stock: { east: 100, west: 0 } }, { id: "A-9", color: "Black", size: "US W 9.5-10 / M 8.5-9", stock: { east: 100, west: 0 } }],
      prices: { pl: tiers },
    };
    const lines = priceLines(
      [{ productId: "p1", skuId: "A-8", quantity: 24 }, { productId: "p1", skuId: "A-9", quantity: 24 }],
      new Map([["p1", product]]),
      "pl",
    );
    expect(lines.map((l) => l.unitPrice)).toEqual([855, 855]);
    expect(totals(lines)).toEqual({ subtotal: 48 * 900, discountTotal: 48 * 45, total: 48 * 855 });
  });
});

describe("approval threshold", () => {
  const unit = { approvalLimit: 500_000, discountLimitPct: 10 };

  it("auto-approves at or under both limits", () => {
    expect(evaluateApproval({ total: 500_000, discountPct: 10 }, unit).outcome).toBe("auto-approved");
  });

  it("sends orders over the amount limit to manual approval", () => {
    const d = evaluateApproval({ total: 500_001, discountPct: 0 }, unit);
    expect(d.outcome).toBe("pending-approval");
    expect(d.reasons).toHaveLength(1);
    expect(d.approverRoles).toEqual(["org-approver"]);
  });

  it("sends orders over the discount limit to manual approval", () => {
    const d = evaluateApproval({ total: 1000, discountPct: 12.5 }, unit);
    expect(d.outcome).toBe("pending-approval");
    expect(d.reasons[0]).toContain("12.5%");
    expect(d.approverRoles).toEqual(["sales-admin"]);
  });

  it("computes the effective discount", () => {
    expect(effectiveDiscountPct(10_000, 8_800)).toBe(12);
    expect(effectiveDiscountPct(0, 0)).toBe(0);
  });
});

describe("new-product quota", () => {
  it("reports remaining allocation", () => {
    expect(quotaStatus(600, 450)).toEqual({ allocated: 600, used: 450, remaining: 150 });
    expect(quotaStatus(600, 700).remaining).toBe(0);
  });

  it("allows requests within the allocation, including the exact remainder", () => {
    expect(checkQuota(600, 450, 150)).toEqual({ ok: true, remainingAfter: 0 });
  });

  it("blocks over-allocation", () => {
    const r = checkQuota(600, 450, 151);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.remaining).toBe(150);
  });

  it("rejects fractional or negative quantities", () => {
    expect(checkQuota(600, 0, 1.5).ok).toBe(false);
    expect(checkQuota(600, 0, -1).ok).toBe(false);
  });
});

describe("distribution center routing", () => {
  const dcs: DistributionCenter[] = [
    { id: "dc-ny", name: "East DC", city: "Newburgh", state: "NY", serves: "East" },
    { id: "dc-co", name: "West DC", city: "Denver", state: "CO", serves: "West" },
  ];

  it("routes by state", () => {
    expect(regionForState("fl")).toBe("East");
    expect(regionForState("CO")).toBe("West");
    expect(regionForState("HI")).toBe("West");
    expect(regionForState("TX")).toBe("East");
    expect(regionForState("ZZ")).toBeNull();
  });

  it("routes by ZIP first digit when the state is unknown", () => {
    expect(regionForZip("02110")).toBe("East");
    expect(regionForZip("80202")).toBe("West");
    expect(regionForZip("90401-1234")).toBe("West");
    expect(regionForZip("abc")).toBeNull();
  });

  it("prefers the state over the ZIP", () => {
    expect(routeToDc(dcs, { state: "NY", zip: "90401" })).toMatchObject({ region: "East", basis: "state" });
    expect(routeToDc(dcs, { zip: "92101" })?.dc.id).toBe("dc-co");
    expect(routeToDc(dcs, {})).toBeNull();
  });

  it("uses the DCs' ZIP ranges when they declare them (the shipping policies)", () => {
    const ranged = [
      { ...dcs[0], zipRange: ["00501", "69999"] as [string, string] },
      { ...dcs[1], zipRange: ["70000", "99950"] as [string, string] },
    ];
    // Texas (75201) and Illinois (60201) follow the ZIP range, not the state list.
    expect(routeToDc(ranged, { state: "TX", zip: "75201" })).toMatchObject({ region: "West", basis: "zip-range" });
    expect(routeToDc(ranged, { state: "IL", zip: "60201" })?.dc.id).toBe("dc-ny");
    expect(routeToDc(ranged, { state: "CO", zip: "80202-1234" })?.dc.id).toBe("dc-co");
    expect(routeToDc(ranged, { state: "NY", zip: "00100" })).toMatchObject({ region: "East", basis: "state" });
  });
});

describe("quick order parsing", () => {
  it("parses CSV with a header, merging duplicates", () => {
    const r = parseQuickOrder("sku,qty\nTW-HAR-BLK-M9,24\nTW-HAR-BLK-M9,12\ntw-dun-snd-m10,6\n");
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      { line: 2, sku: "TW-HAR-BLK-M9", quantity: 36 },
      { line: 4, sku: "TW-DUN-SND-M10", quantity: 6 },
    ]);
  });

  it("parses pasted text with tabs, semicolons, spaces and 'x'", () => {
    const r = parseQuickOrder("A-1\t5\nB-2;7\nC-3 9\nD-4 x 2");
    expect(r.rows.map((x) => [x.sku, x.quantity])).toEqual([["A-1", 5], ["B-2", 7], ["C-3", 9], ["D-4", 2]]);
  });

  it("reports bad rows with line numbers and keeps good ones", () => {
    const r = parseQuickOrder("A-1,5\nB-2,two\nC-3,0\njust-a-sku\n\n# comment\nD-4,1.5");
    expect(r.rows).toHaveLength(1);
    expect(r.errors.map((e) => e.line)).toEqual([2, 3, 4, 7]);
  });

  it("handles quoted cells, BOM and CRLF", () => {
    const r = parseQuickOrder('﻿"SKU","Quantity"\r\n"A-1","3"\r\n');
    expect(r.rows).toEqual([{ line: 2, sku: "A-1", quantity: 3 }]);
  });
});
