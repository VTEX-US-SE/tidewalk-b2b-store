import { afterEach, describe, expect, it, vi } from "vitest";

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
import { restRange } from "./clients/master-data";
import { __resetVtexConfig } from "./config";
import { normalizeProspect, registerProspect, validateProspect } from "./prospects";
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

describe("Master Data REST-Range", () => {
  it("never sends an empty or oversized range", () => {
    expect(restRange(0, 0)).toBe("resources=0-1");
    expect(restRange(0, 1)).toBe("resources=0-1");
    expect(restRange()).toBe("resources=0-99");
    expect(restRange(0, 500)).toBe("resources=0-100");
    expect(restRange(10, 5)).toBe("resources=10-11");
  });
});

describe("registerProspect", () => {
  // The application that failed in production with CONTRACT_FAILED (fake email domain).
  const input = {
    corporateName: "neo flip flop",
    tradeName: "neoflipflop55454",
    document: "124567765",
    phone: "5544554455",
    firstName: "Noe",
    lastName: "Eustaquio",
    email: "noe+neoflipflop@example.test",
    street: "sesame",
    number: "1",
    complement: "",
    city: "NY",
    state: "NY",
    postalCode: "10001",
  };
  type Call = { url: URL; method: string; headers: Record<string, string>; body: unknown };

  function mockVtex(respond: (c: Call) => { status: number; body: unknown }) {
    process.env.VTEX_ACCOUNT = "seglobal4";
    process.env.VTEX_APP_KEY = "test-key";
    process.env.VTEX_APP_TOKEN = "test-token";
    __resetVtexConfig();
    const calls: Call[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        const call = {
          url: new URL(url),
          method: init.method ?? "GET",
          headers: init.headers as Record<string, string>,
          body: init.body ? JSON.parse(String(init.body)) : undefined,
        };
        calls.push(call);
        const r = respond(call);
        return new Response(JSON.stringify(r.body), { status: r.status, headers: { "content-type": "application/json" } });
      }),
    );
    return calls;
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("normalizes a 9-digit EIN to XX-XXXXXXX", () => {
    expect(normalizeProspect(input).document).toBe("12-4567765");
    expect(validateProspect(normalizeProspect(input))).toEqual([]);
  });

  it("creates contract, address and organization unit with a valid REST-Range", async () => {
    const calls = mockVtex(({ url, method }) => {
      if (url.pathname.endsWith("/CL/search")) return { status: 200, body: [] };
      if (method === "POST" && url.pathname.endsWith("/CL/documents")) return { status: 201, body: { DocumentId: "cl-1" } };
      if (method === "POST" && url.pathname.endsWith("/AD/documents")) return { status: 201, body: { DocumentId: "ad-1" } };
      if (url.pathname === "/api/organization-units/v1") return { status: 201, body: { id: "ou-1" } };
      return { status: 200, body: {} };
    });
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(registerProspect(input)).resolves.toEqual({ success: true, contractId: "cl-1", errorCode: null });
    expect(calls[0].headers["REST-Range"]).toBe("resources=0-1");
    expect(calls[1].body).toMatchObject({
      document: "12-4567765",
      corporateDocument: "12-4567765",
      documentType: "EIN",
      isCorporate: true,
      prospectWorkflow: "PENDING",
      approved: false,
      isActive: false,
    });
    expect(calls[4].url.pathname).toBe("/api/organization-units/v1/ou-1/scopes/contractIds");
    expect(calls[4].body).toEqual({ ids: ["cl-1"] });
  });

  it("reports NOT_AUTHORIZED and logs the VTEX status when the app key is refused", async () => {
    mockVtex(({ url, method }) =>
      url.pathname.endsWith("/CL/search")
        ? { status: 200, body: [] }
        : method === "POST"
          ? { status: 403, body: { Message: "Access denied for noe@example.test" } }
          : { status: 200, body: {} },
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(registerProspect(input)).resolves.toEqual({ success: false, contractId: null, errorCode: "NOT_AUTHORIZED" });
    const logged = log.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(logged).toContain("CL create failed: status 403: Access denied for <email>");
    expect(logged).not.toContain("test-token");
  });

  it("keeps CONTRACT_FAILED for other VTEX errors", async () => {
    mockVtex(() => ({ status: 400, body: { Message: "O range está inválido." } }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(registerProspect(input)).resolves.toMatchObject({ success: false, errorCode: "CONTRACT_FAILED" });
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
