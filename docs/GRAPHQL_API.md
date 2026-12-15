# GraphQL API (VTEX B2B integration)

In-repo integration layer for `seglobal4`, served at `/api/graphql`. Deploy notes: [DEPLOY.md](DEPLOY.md).

```bash
npm run dev   # GraphiQL at http://localhost:3000/api/graphql
```

## API integration

Modelled on VTEX's reference Buyer Portal store (`faststore-usb2bstore`), without FastStore tooling:

| Layer | Where |
|---|---|
| GraphQL entry point (`POST/GET /api/graphql`) | `app/api/graphql/route.ts`, `lib/graphql/server.ts` |
| Schema: FastStore VTEX schema (`@faststore/api`) + B2B extensions | `lib/graphql/schema.ts`, `lib/graphql/typeDefs.ts` |
| Resolvers (session/org, cart, quotes, saved carts, search, prospects, product) | `lib/graphql/resolvers/*` |
| In-process execution for Server Components | `lib/graphql/execute.ts` |
| VTEX clients (Buyer Portal BFF, Quotes, Checkout, Search, Master Data, Pricing, VTEX ID) | `lib/vtex/clients/*` |
| Login / logout | `app/api/auth/login`, `app/api/auth/logout` |
| Hosted checkout hand-off (302 to `seglobal4.myvtex.com/checkout/?orderFormId=…`) | `app/api/checkout` |

**Native FastStore operations** (reused as-is): `search`, `product`, `products`, `collection`, `allProducts`
(home/PLP/PDP), `listUserOrders`, `userOrder`, `cancelOrder`, `processOrderAuthorization`, `userDetails`,
`accountProfile`, `availableContracts`, `validateCart`, `validateSession`.

**B2B extensions**: `b2bSession`, `b2bOrgUnitChildren`, `b2bUsers`, `b2bRoles`, `b2bAddresses`, `b2bBudgets`,
`b2bBuyingPolicies`, `b2bAccountingFields`, `b2bOrderStats`, `priceTiers`, `cart`, `cartAddItems`,
`cartUpdateItems`, `cartClear`, `quickOrder`, `checkoutHandoff`, `quotes`, `quote`, `requestQuoteFromCart`,
`createQuote`, `updateQuote`, `submitQuote`, `retractQuote`, `declineQuote`, `addQuoteComment`,
`convertQuoteToCart`, `savedCarts`, `savedCart`, `createSavedCart`, `updateSavedCart`, `deleteSavedCart`,
`restoreSavedCart`, `categoryTree`, `topSearches`, `autocomplete`, `crossSellingProductIds`, `registerProspect`,
and an organization-scoped override of `listUserQuotes`.

### Security model

- Shopper identity always comes from the validated VTEX token/session (`lib/vtex/auth.ts`), never from arguments.
- Shopper-owned data (cart, quotes, Buyer Portal) is fetched **with the shopper's token**; the app key is used
  only for Master Data / Pricing / Catalog lookups, always filtered by the session's contract and user.
- Auth cookie `VtexIdclientAutCookie_seglobal4` is httpOnly, SameSite=Lax, Secure on https; the API rejects
  cross-origin browser requests. Non-typed errors are masked before reaching the client.
- Credentials live only in `.env.local` (git-ignored) and Vercel environment variables.

## Wiring the layout

Operations for every page live in `lib/graphql/operations.ts` (validated against the schema in CI tests).

**Server Components** (home, PLP, PDP, account pages):

```tsx
import { executeGraphQL } from "@/lib/graphql/execute";
import { PDP_QUERY } from "@/lib/graphql/operations";

const { product } = await executeGraphQL<{ product: Product }>(PDP_QUERY, { slug });
```

**Client Components** (add to cart, quick order, quotes, saved carts, login):

```tsx
"use client";
import { gql, login, formatCents } from "@/lib/graphql/client";
import { CART_ADD_MUTATION, type B2BCart } from "@/lib/graphql/operations";

const { cartAddItems } = await gql<{ cartAddItems: B2BCart }>(CART_ADD_MUTATION, {
  items: [{ skuId: "31", quantity: 6 }],
});
```

| Page | Operations |
|---|---|
| Header / home | `HOME_QUERY`, `AUTOCOMPLETE_QUERY`, `SESSION_QUERY` (401 = logged out) |
| PLP | `PLP_QUERY` (`selectedFacets: [{ key: "category-1", value: "women" }]`) |
| PDP | `PDP_QUERY`, `PRICE_TIERS_QUERY`, `CROSS_SELLING_QUERY` + `RELATED_PRODUCTS_QUERY` |
| Login | `login()` / `logout()` from `lib/graphql/client.ts` |
| Cart / quick order | `CART_QUERY`, `CART_ADD_MUTATION`, `CART_UPDATE_MUTATION`, `QUICK_ORDER_MUTATION` |
| Checkout | link to `/api/checkout` (302 to the VTEX hosted checkout) |
| Quotes | `QUOTES_QUERY`, `QUOTE_QUERY`, `REQUEST_QUOTE_FROM_CART_MUTATION`, `*_QUOTE_MUTATION`, `CONVERT_QUOTE_MUTATION` |
| Saved carts | `SAVED_CARTS_QUERY`, `CREATE_/UPDATE_/DELETE_/RESTORE_SAVED_CART_MUTATION` |
| Account dashboard / org | `DASHBOARD_QUERY`, `ORGANIZATION_QUERY`, `ORDERS_QUERY` |
| Request to buy (`/organization-application`) | `REGISTER_PROSPECT_MUTATION` |

Money: B2B fields ending in `Cents` are integer cents (`formatCents`); FastStore native prices are decimals.
Cart, quotes, saved carts and account data require login (Buyer Portal user); catalog queries are public.
