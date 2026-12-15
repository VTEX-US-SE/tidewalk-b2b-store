import { describe, expect, it } from "vitest";

import { buildHostedCheckoutUrl, hostedCheckoutUrlSafe } from "./checkout-url";
import { orderFormIdFromCookies } from "./clients/checkout";
import { toPriceTiers } from "./clients/pricing";
import {
  buildCookie,
  decodeVtexToken,
  forwardableCookieHeader,
  getShopperToken,
  parseCookieHeader,
  rewriteSetCookie,
} from "./cookies";
import { mapCart, mapQuote, toCents } from "./mappers";
import { normalizeProspect, validateProspect } from "./prospects";
import { canRead, canWrite, sanitizeItems, sanitizeName, type SavedCartDocument } from "./saved-carts";

const OFID = "a".repeat(32);

function fakeJwt(claims: Record<string, unknown>) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "ES256" })}.${b64(claims)}.sig`;
}

describe("cookies", () => {
  it("parses cookie headers and finds the shopper token", () => {
    const header = `foo=1; VtexIdclientAutCookie_seglobal4=tok; checkout.vtex.com=__ofid=${OFID}`;
    expect(parseCookieHeader(header).get("foo")).toBe("1");
    expect(getShopperToken(header, "seglobal4")).toBe("tok");
    expect(getShopperToken(header, "other")).toBeNull();
    expect(orderFormIdFromCookies(header)).toBe(OFID);
  });

  it("forwards only VTEX/checkout cookies to VTEX", () => {
    const out = forwardableCookieHeader("_ga=1; session=abc; VtexIdclientAutCookie_x=t; checkout.vtex.com=__ofid=1; vtex_session=s");
    expect(out).toContain("VtexIdclientAutCookie_x=t");
    expect(out).toContain("checkout.vtex.com=__ofid=1");
    expect(out).not.toContain("_ga");
    expect(out).not.toContain("session=abc");
    expect(out).not.toContain("vtex_session");
  });

  it("decodes token claims without trusting them", () => {
    const claims = decodeVtexToken(fakeJwt({ userId: "u1", customerId: "c1", exp: 1 }));
    expect(claims?.userId).toBe("u1");
    expect(decodeVtexToken("garbage")).toBeNull();
  });

  it("rewrites VTEX Set-Cookie for our host", () => {
    const sc = `checkout.vtex.com=__ofid=${OFID}; expires=Wed, 01 Jan 2031 00:00:00 GMT; domain=.myvtex.com; path=/api; secure; samesite=none; httponly`;
    const out = rewriteSetCookie(sc, true)!;
    expect(out).toMatch(/^checkout\.vtex\.com=__ofid=a{32}; Path=\//);
    expect(out.toLowerCase()).not.toContain("domain=");
    expect(out).toContain("SameSite=Lax");
    expect(out).toContain("Secure");
    expect(out).toContain("httponly");
    expect(rewriteSetCookie(sc, false)).not.toContain("Secure");
  });

  it("builds httpOnly auth cookies", () => {
    const c = buildCookie("VtexIdclientAutCookie_seglobal4", "t", { maxAge: 60, secure: true });
    expect(c).toBe("VtexIdclientAutCookie_seglobal4=t; Path=/; SameSite=Lax; Max-Age=60; HttpOnly; Secure");
  });
});

describe("hosted checkout URL", () => {
  it("points at myvtex.com with the orderFormId", () => {
    expect(buildHostedCheckoutUrl("seglobal4", OFID)).toBe(`https://seglobal4.myvtex.com/checkout/?orderFormId=${OFID}#/cart`);
    expect(buildHostedCheckoutUrl("seglobal4", OFID, "dev")).toContain("https://dev--seglobal4.myvtex.com/");
  });
  it("rejects anything that is not an orderFormId (no open redirect / injection)", () => {
    expect(() => buildHostedCheckoutUrl("seglobal4", "x#@evil.com")).toThrow();
    expect(() => buildHostedCheckoutUrl("evil.com/", OFID)).toThrow();
    expect(hostedCheckoutUrlSafe("seglobal4", "nope")).toBeNull();
  });
});

describe("price tiers", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  it("maps fixed prices to cents tiers, lowest per minQuantity, sorted", () => {
    const tiers = toPriceTiers(
      [
        { tradePolicyId: "1", value: 10.5, listPrice: null, minQuantity: 12 },
        { tradePolicyId: "1", value: 12, listPrice: null, minQuantity: 1 },
        { tradePolicyId: "1", value: 10.25, listPrice: null, minQuantity: 12 },
        { tradePolicyId: "1", value: 1, listPrice: null, minQuantity: 48, dateRange: { to: "2026-01-01T00:00:00Z" } },
      ],
      now,
    );
    expect(tiers).toEqual([
      { minQuantity: 1, unitPrice: 1200 },
      { minQuantity: 12, unitPrice: 1025 },
    ]);
  });
});

describe("prospect validation", () => {
  const valid = {
    corporateName: "Acme Shoes LLC",
    document: "12-3456789",
    firstName: "Ana",
    lastName: "Lee",
    email: "ana@acme.test",
    street: "Main St",
    number: "1",
    city: "Austin",
    state: "tx",
    postalCode: "78701",
  };
  it("accepts a complete application", () => {
    expect(validateProspect(normalizeProspect(valid))).toEqual([]);
  });
  it("flags invalid fields", () => {
    const bad = validateProspect(normalizeProspect({ ...valid, email: "x", state: "Texas", postalCode: "1", document: "abc", city: "" }));
    expect(bad.sort()).toEqual(["city", "document", "email", "postalCode", "state"]);
  });
});

describe("saved carts", () => {
  const doc: SavedCartDocument = {
    id: "1",
    name: "Weekly",
    ownerUserId: "u1",
    ownerEmail: "a@b.c",
    contractId: "c1",
    visibility: "private",
    items: [],
    createdAt: "",
    updatedAt: "",
  };
  it("only owners read private carts; org members read shared ones; nobody outside the contract", () => {
    expect(canRead(doc, { userId: "u1", contractId: "c1", email: "" })).toBe(true);
    expect(canRead(doc, { userId: "u2", contractId: "c1", email: "" })).toBe(false);
    expect(canRead({ ...doc, visibility: "organization" }, { userId: "u2", contractId: "c1", email: "" })).toBe(true);
    expect(canRead({ ...doc, visibility: "organization" }, { userId: "u2", contractId: "c2", email: "" })).toBe(false);
  });
  it("only the owner writes", () => {
    expect(canWrite({ ...doc, visibility: "organization" }, { userId: "u2", contractId: "c1", email: "" })).toBe(false);
    expect(canWrite(doc, { userId: "u1", contractId: "c1", email: "" })).toBe(true);
    expect(canWrite(doc, { userId: "u1", contractId: "c2", email: "" })).toBe(false);
  });
  it("merges duplicate SKUs and validates input", () => {
    expect(
      sanitizeItems([
        { skuId: "10", seller: "1", quantity: 2 },
        { skuId: "10", seller: "1", quantity: 3 },
      ]),
    ).toEqual([{ skuId: "10", seller: "1", quantity: 5, productId: null, name: null }]);
    expect(() => sanitizeItems([{ skuId: "10", seller: "1", quantity: 0 }])).toThrow();
    expect(() => sanitizeItems([{ skuId: "a b", seller: "1", quantity: 1 }])).toThrow();
    expect(() => sanitizeName("   ")).toThrow();
  });
});

describe("mappers", () => {
  it("converts currency units to cents", () => {
    expect(toCents(12.345)).toBe(1235);
    expect(toCents("3.1")).toBe(310);
    expect(toCents(undefined)).toBe(0);
  });

  it("maps a quote with negotiated prices and buyer permissions", () => {
    const q = mapQuote(
      {
        id: "q1",
        status: "Reviewed",
        createdAt: "2026-01-01",
        createdBy: "u1",
        negotiation: {
          amount: 90,
          items: [{ id: "10", seller: "1", quantity: 10, charge: { value: { basis: { unitPrice: 10 }, amount: 90 } } }],
        },
      },
      "u1",
    );
    expect(q.totalCents).toBe(9000);
    expect(q.items[0]).toMatchObject({ listUnitPriceCents: 1000, unitPriceCents: 900, totalCents: 9000, discountPct: 10 });
    expect(q).toMatchObject({ canEdit: false, canDecline: true, canRetract: true, canConvert: true, canSubmit: false });
    expect(mapQuote({ id: "q1", status: "Reviewed", createdAt: "", createdBy: "u1" }, "u2").canDecline).toBe(false);
  });

  it("maps a cart and only offers checkout when it has items", () => {
    const cart = mapCart(
      {
        orderFormId: OFID,
        value: 2500,
        items: [{ id: "10", productId: "1", uniqueId: "x", name: "Sandal", quantity: 2, seller: "1", price: 1500, listPrice: 1500, sellingPrice: 1250 }],
        totalizers: [{ id: "Items", name: "Items", value: 3000 }, { id: "Discounts", name: "", value: -500 }],
      },
      "seglobal4",
    );
    expect(cart).toMatchObject({ subtotalCents: 3000, discountsCents: -500, totalCents: 2500, totalQuantity: 2 });
    expect(cart.items[0]).toMatchObject({ unitPriceCents: 1250, totalCents: 2500 });
    expect(cart.checkoutUrl).toContain(OFID);
    expect(mapCart({ orderFormId: OFID, value: 0, items: [] }, "seglobal4").checkoutUrl).toBeNull();
  });
});
