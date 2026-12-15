# Tidewalk Footwear: B2B storefront (POC front end)

The front end of the Tidewalk Footwear B2B proof of concept. Tidewalk is a fictional US wholesale footwear brand (flip flops, sandals, slides, espadrilles, slippers, swimwear) that sells to supermarkets, grocery chains, neighborhood stores and a franchise network, with one sales rep per territory.

- **Stack:** Next.js 16 (App Router, TypeScript), React 19, Tailwind CSS 4, Vitest.
- **This repo is the UI layer.** All data comes from the **seglobal4** VTEX account:
  - **Catalog** (home, catalog, product pages, search): seglobal4's public Intelligent Search, read with GET and no credentials. Prices and images are the account's.
  - **Everything B2B** (organization, contract, cart, lists, quotes, orders, approvals, quotas, distribution centers, assisted selling): the BFF, per [docs/BFF_CONTRACT.md](docs/BFF_CONTRACT.md).
- **No demo data and no demo users.** Users are real VTEX users created in the seglobal4 admin. Without a BFF session the store is signed out; without `BFF_URL` the B2B pages show "Connect the BFF to load … from VTEX".
- **Market:** US only, English, USD.

The demo walks the POC's 10 capabilities: see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md). How each maps to pages and VTEX APIs: [docs/CAPABILITY_MATRIX.md](docs/CAPABILITY_MATRIX.md) and [docs/VTEX_APIS.md](docs/VTEX_APIS.md).

## Run locally

```bash
npm ci
cp .env.example .env   # VTEX_ACCOUNT=seglobal4 is enough for the catalog
npm run dev            # http://localhost:3000
```

- With only `VTEX_ACCOUNT`, the home, catalog and product pages show seglobal4's products. The account pages show the "connect the BFF" state and `/login` says sign-in needs the BFF.
- With `BFF_URL` too, `/login` signs in through the BFF (username or email and password of a seglobal4 user) and the account pages load that user's data.

## Environment variables

Copy `.env.example` to `.env` (gitignored). All are server-side only: none has the `NEXT_PUBLIC_` prefix, and no key, token or user token reaches the browser (the user's VTEX token lives in a signed httpOnly cookie).

| Variable | Default | What it does |
|---|---|---|
| `VTEX_ACCOUNT` | `seglobal4` | Account whose public Intelligent Search serves the catalog. |
| `VTEX_ENVIRONMENT` | `vtexcommercestable` | VTEX host segment. |
| `VTEX_LOCALE` | `en-US` | Search locale. |
| `BFF_URL` | empty | Base URL of the BFF (the client calls `BFF_URL/v1/...`). Turns on sign-in and every B2B page. |
| `SESSION_SECRET` | dev default | Signs the session cookie. **Set a long random value on Vercel.** |
| `VTEX_APP_KEY`, `VTEX_APP_TOKEN` | empty | Only for the GraphQL integration layer below; the pages never use them. |

## Where each page gets its data

| Page | Source |
|---|---|
| `/`, `/catalog`, `/products/[id]` | Intelligent Search (`lib/data/is-adapter.ts`, mapping in `lib/data/is-mapping.ts`). Product id = `linkText`; SKU id = VTEX `itemId`, the id the BFF's cart and quick order take. |
| `/login` | `signIn` / `signOut` on the BFF; the session is the BFF's `getMe`. |
| `/organization` | `getOrganization`, `listUnitUsers`, `listCostCenters`, `listAddresses`, `listRoles`, `getContract`, `listBudgets`, `listBuyingPolicies`. |
| `/cart`, `/lists`, `/quick-order` | `getCart`, `addToCart`, `saveCart`, `listSavedCarts`, `listShoppingLists`, `resolveQuickOrder`, `placeOrder`, `reorder`. |
| `/quotes`, `/quotes/[id]` | `listQuotes`, `getQuote`, `createQuote`, `submitQuote`, `acknowledgeQuote`, `reviseQuote`, `declineQuote`, `retractQuoteToDraft`, `convertQuoteToCart`, `addQuoteComment`. |
| `/assisted` | `listRepCustomers`, `startActingAs`, `stopActingAs` (shown only when `me.kind` is `sales-rep`). |
| `/approvals` | `listApprovals`, `decideApproval`. |
| `/quotas` | `listQuotas` (the BFF blocks over-allocation via `checkQuota`). |
| `/orders`, `/orders/[id]`, `/orders/[id]/invoice` | `listOrders`, `getOrder`, `getInvoice`. |
| `/distribution` | `listDistributionCenters`; the ZIP lookup matches the returned ZIP ranges. |

Business rules (prices, volume tiers, approval limits, quotas, DC routing) are applied by VTEX and the BFF. `lib/domain/` keeps pure helpers for display only (formatting, ZIP-range matching, CSV parsing).

Every account page goes through one gate, `b2bGate()` in `components/account/B2bState.tsx`: no BFF → "connect the BFF"; no session → "sign in"; BFF error → an error note; otherwise the page renders with the user's BFF client.

## Project structure

Several agents work in this tree at once, so each path has an owner. Only change the paths you own.

| Path | What | Owner |
|---|---|---|
| `app/page.tsx`, `app/catalog/`, `app/products/`, `app/layout.tsx`, `components/Header.tsx`, `components/b2b/` | Home, PLP, PDP, layout | PAGES |
| `components/site/`, `app/site.css`, `public/local-assets/` (gitignored), `scripts/fetch-banners.mjs` | Storefront skin, shared EmptyState, SignInForm | SKIN |
| `docs/CAPABILITY_MATRIX.md`, `docs/VTEX_APIS.md`, `docs/BFF_CONTRACT.md`, `lib/bff/` | BFF contract and client | API |
| `lib/graphql/`, `lib/vtex/clients/`, `app/api/` | GraphQL integration layer | Colleague |
| `app/{approvals,assisted,cart,distribution,lists,login,orders,organization,quick-order,quotas,quotes}/`, `app/actions.ts`, `components/account/`, `components/capability/` | Capability pages, server actions, gate and states | Data/pages agent |
| `lib/data/`, `lib/domain/`, `lib/session.ts`, `lib/format.ts`, `lib/params.ts`, `lib/vtex/search.ts` | Catalog adapter, display helpers, session | Data/pages agent |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:3000. |
| `npm run build` / `npm start` | Production build and server. |
| `npm test` | Vitest (`lib/**/*.test.ts`). |
| `npm run lint` | ESLint. |
| `npx tsc --noEmit` | Type check. |

## Deploy to Vercel (steps for you to run)

Nothing has been deployed. To deploy:

1. In Vercel, **Add New → Project** and import `VTEX-US-SE/tidewalk-b2b-store`. The framework preset is Next.js; keep the default build command.
2. Under **Environment Variables**, set `VTEX_ACCOUNT=seglobal4`, `VTEX_ENVIRONMENT=vtexcommercestable`, `SESSION_SECRET` (a long random string) and `BFF_URL` once the BFF is deployed.
3. Deploy and open the URL. The catalog loads from seglobal4; sign in with a user created in the seglobal4 admin.

## Choices made

- **No mock layer.** A demo shows only what the account and the BFF return, so what you see is what VTEX does.
- **Catalog straight from public Intelligent Search**, cached for 60 seconds. It shows the account's list prices; contract prices appear in the cart, which the BFF prices.
- **Sales reps are recognized by `me.kind`**, not by role names (reps also hold buyer roles).
- **US conventions:** USD ($1,234.56), MM/DD/YYYY dates, state + ZIP addresses.

## GraphQL API (VTEX B2B integration)

`/api/graphql` is a VTEX integration layer in this repo, built from the `feat/connector` branch. It composes FastStore's VTEX schema with B2B Buyer Portal extensions: session and organization, cart and quick order, the hosted checkout hand-off, quotes, saved carts, price tiers and request to buy. Shoppers sign in with `/api/auth/login`, and `/api/checkout` hands off to the VTEX hosted checkout. The `lib/data` adapters above don't use it yet.

Endpoints, operations and how to call them from pages: [docs/GRAPHQL_API.md](docs/GRAPHQL_API.md). Vercel setup for it (needs `VTEX_APP_KEY`/`VTEX_APP_TOKEN` server-side): [docs/DEPLOY.md](docs/DEPLOY.md).
