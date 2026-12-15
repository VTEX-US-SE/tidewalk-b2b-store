import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { BffError, bffBaseUrl, createBffClient } = await import("./client");

function jsonResponse(body: unknown, status = 200) {
  return new Response(body === undefined ? "" : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(body: unknown = {}, status = 200) {
  return vi.fn<(url: string | URL | Request, init?: RequestInit) => Promise<Response>>(async () => jsonResponse(body, status));
}

function lastCall(f: ReturnType<typeof mockFetch>) {
  const [url, init] = f.mock.calls.at(-1)!;
  return { url: String(url), init: init!, headers: init!.headers as Record<string, string> };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("bffBaseUrl", () => {
  it("appends /v1 and strips trailing slashes", () => {
    expect(bffBaseUrl("https://bff.example.com/")).toBe("https://bff.example.com/v1");
    expect(bffBaseUrl("https://bff.example.com")).toBe("https://bff.example.com/v1");
  });

  it("reads BFF_URL from the environment", () => {
    vi.stubEnv("BFF_URL", "https://env-bff.example.com");
    expect(bffBaseUrl()).toBe("https://env-bff.example.com/v1");
  });

  it("returns null when unset", () => {
    vi.stubEnv("BFF_URL", "");
    expect(bffBaseUrl()).toBeNull();
  });
});

describe("createBffClient", () => {
  it("GETs with the forwarded user token and acting-as header", async () => {
    const f = mockFetch({ user: { id: "u1" } });
    const bff = createBffClient({ baseUrl: "https://bff.example.com", userToken: "tok", actingAs: "org-1", fetch: f });
    const me = await bff.getMe();
    const { url, init, headers } = lastCall(f);
    expect(url).toBe("https://bff.example.com/v1/me");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(headers.VtexIdclientAutCookie).toBe("tok");
    expect(headers["X-Acting-As"]).toBe("org-1");
    expect(me.user.id).toBe("u1");
  });

  it("never sends VTEX app keys, even when they are in the environment", async () => {
    vi.stubEnv("VTEX_APP_KEY", "key");
    vi.stubEnv("VTEX_APP_TOKEN", "secret");
    const f = mockFetch([]);
    await createBffClient({ baseUrl: "https://bff.example.com", fetch: f }).listUnitUsers("u1");
    const { headers } = lastCall(f);
    const names = Object.keys(headers).map((h) => h.toLowerCase());
    expect(names).not.toContain("x-vtex-api-appkey");
    expect(names).not.toContain("x-vtex-api-apptoken");
    expect(names).not.toContain("vtexidclientautcookie");
    expect(Object.values(headers)).not.toContain("secret");
  });

  it("builds query strings and skips empty values", async () => {
    const f = mockFetch({ items: [], page: 1, pageSize: 20, total: 0 });
    const bff = createBffClient({ baseUrl: "https://bff.example.com", fetch: f });
    await bff.searchProducts({ q: "slide", category: "", page: 2 });
    expect(lastCall(f).url).toBe("https://bff.example.com/v1/products?q=slide&page=2");
    await bff.getInventory(["1", "2"]);
    expect(lastCall(f).url).toBe("https://bff.example.com/v1/inventory?skuIds=1%2C2");
    await bff.listQuotas();
    expect(lastCall(f).url).toBe("https://bff.example.com/v1/quotas");
  });

  it("signs in without a token and returns the token from the body", async () => {
    const f = mockFetch({ token: "vtex-id", expiresAt: null });
    const r = await createBffClient({ baseUrl: "https://bff.example.com", fetch: f }).signIn({ login: "russellgrant", password: "pw" });
    const c = lastCall(f);
    expect(c.url).toBe("https://bff.example.com/v1/auth/login");
    expect(JSON.parse(String(c.init.body))).toEqual({ login: "russellgrant", password: "pw" });
    expect(c.headers.VtexIdclientAutCookie).toBeUndefined();
    expect(r.token).toBe("vtex-id");
  });

  it("updates, removes and clears cart lines", async () => {
    const f = mockFetch({ id: "of1", items: [] });
    const bff = createBffClient({ baseUrl: "https://bff.example.com", fetch: f });
    await bff.updateCartItem({ itemId: "A1B2", quantity: 0 });
    let c = lastCall(f);
    expect(c.url).toBe("https://bff.example.com/v1/cart/items/A1B2");
    expect(c.init.method).toBe("PATCH");
    expect(JSON.parse(String(c.init.body))).toEqual({ quantity: 0 });
    await bff.removeCartItem("A1B2");
    c = lastCall(f);
    expect([c.init.method, c.url]).toEqual(["DELETE", "https://bff.example.com/v1/cart/items/A1B2"]);
    await bff.clearCart();
    c = lastCall(f);
    expect([c.init.method, c.url]).toEqual(["DELETE", "https://bff.example.com/v1/cart/items"]);
  });

  it("encodes path ids", async () => {
    const f = mockFetch({});
    await createBffClient({ baseUrl: "https://bff.example.com", fetch: f }).getOrder("1500/01");
    expect(lastCall(f).url).toBe("https://bff.example.com/v1/orders/1500%2F01");
  });

  it("POSTs JSON bodies for writes", async () => {
    const f = mockFetch({ id: "q1" });
    const bff = createBffClient({ baseUrl: "https://bff.example.com", fetch: f });
    await bff.createQuote({ name: "Spring", fromCart: true, requestedDiscountPct: 15 });
    let c = lastCall(f);
    expect(c.url).toBe("https://bff.example.com/v1/quotes");
    expect(c.init.method).toBe("POST");
    expect(c.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(String(c.init.body))).toEqual({ name: "Spring", fromCart: true, requestedDiscountPct: 15 });

    await bff.declineQuote("q1", "too high");
    c = lastCall(f);
    expect(c.url).toBe("https://bff.example.com/v1/quotes/q1/actions/decline");
    expect(JSON.parse(String(c.init.body))).toEqual({ reason: "too high" });

    await bff.decideApproval("o1", { decision: "approve", note: "ok" });
    expect(lastCall(f).url).toBe("https://bff.example.com/v1/approvals/o1/decision");

    await bff.setShoppingListItems("l1", [{ skuId: "2001", quantity: 6 }]);
    expect(lastCall(f).init.method).toBe("PUT");

    await bff.stopActingAs();
    expect(lastCall(f).init.method).toBe("DELETE");
  });

  it("maps the BFF error envelope to BffError", async () => {
    const f = mockFetch({ error: { code: "CONFLICT", message: "Quote already converted", details: { status: "ConvertedToCart" } } }, 409);
    const err = await createBffClient({ baseUrl: "https://bff.example.com", fetch: f })
      .convertQuoteToCart("q1")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BffError);
    expect(err).toMatchObject({ code: "CONFLICT", status: 409, message: "Quote already converted", details: { status: "ConvertedToCart" } });
  });

  it("maps a bare status when the body has no envelope", async () => {
    const f = vi.fn(async () => new Response("nope", { status: 403 }));
    const err = await createBffClient({ baseUrl: "https://bff.example.com", fetch: f })
      .listBuyingPolicies("u1")
      .catch((e: unknown) => e);
    expect(err).toMatchObject({ code: "FORBIDDEN", status: 403, path: "/units/u1/buying-policies" });
  });

  it("reports network failures and a missing BFF_URL", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(createBffClient({ baseUrl: "https://bff.example.com", fetch: f }).listUnitUsers("u1")).rejects.toMatchObject({
      code: "NETWORK",
    });
    vi.stubEnv("BFF_URL", "");
    await expect(createBffClient({ fetch: mockFetch() }).listUnitUsers("u1")).rejects.toThrow("BFF_URL is not set");
  });
});
