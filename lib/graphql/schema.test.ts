import { execute, parse } from "graphql";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Runs against the real schema; any accidental network call fails the test.
beforeAll(() => {
  process.env.VTEX_ACCOUNT = "seglobal4";
  process.env.VTEX_ENVIRONMENT = "vtexcommercestable";
  process.env.VTEX_APP_KEY = "test-key";
  process.env.VTEX_APP_TOKEN = "test-token";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("network disabled in tests");
    }),
  );
});

async function run(query: string, cookie = "", variables?: Record<string, unknown>) {
  const { getSchema } = await import("./schema");
  const { createContext } = await import("./context");
  const contextValue = await createContext({ cookie });
  return execute({ schema: getSchema(), document: parse(query), contextValue, variableValues: variables });
}

describe("GraphQL schema", () => {
  it("merges FastStore native operations with the B2B extensions", async () => {
    const { getSchema } = await import("./schema");
    const schema = getSchema();
    const q = schema.getQueryType()!.getFields();
    const m = schema.getMutationType()!.getFields();
    for (const f of ["search", "product", "listUserOrders", "b2bSession", "cart", "quotes", "savedCarts", "priceTiers", "categoryTree", "listUserQuotes"]) {
      expect(q[f], f).toBeDefined();
    }
    for (const f of ["validateCart", "processOrderAuthorization", "cartAddItems", "quickOrder", "checkoutHandoff", "requestQuoteFromCart", "convertQuoteToCart", "createSavedCart", "registerProspect"]) {
      expect(m[f], f).toBeDefined();
    }
    // StoreProduct extension ported from the reference store.
    const product = schema.getType("StoreProduct") as unknown as { getFields(): Record<string, unknown> };
    expect(Object.keys(product.getFields())).toEqual(expect.arrayContaining(["items", "properties", "referenceId"]));
  });

  it.each([
    "{ b2bSession { userId } }",
    "{ cart { orderFormId } }",
    "{ quotes { total } }",
    "{ savedCarts { id } }",
    "{ listUserQuotes { list { id } } }",
    '{ priceTiers(skuIds: ["1"]) { skuId } }',
  ])("rejects anonymous access: %s", async (query) => {
    const res = await run(query);
    expect(res.errors?.[0]?.message).toMatch(/authentication required|unauthori/i);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("validates prospect input before calling VTEX", async () => {
    const res = await run(
      `mutation($i: ProspectInput!) { registerProspect(input: $i) { success errorCode invalidFields } }`,
      "",
      {
        i: {
          corporateName: "Acme",
          document: "bad",
          firstName: "A",
          lastName: "B",
          email: "not-an-email",
          street: "s",
          number: "1",
          city: "c",
          state: "TX",
          postalCode: "78701",
        },
      },
    );
    expect(res.data?.registerProspect).toMatchObject({ success: false, errorCode: "VALIDATION" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
