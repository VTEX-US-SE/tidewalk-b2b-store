# Tidewalk Footwear: B2B storefront (POC front end)

The front end of the Tidewalk Footwear B2B proof of concept. Tidewalk is a fictional US wholesale footwear brand (flip flops, sandals, slides, espadrilles, slippers, swimwear) that sells to supermarkets, grocery chains, neighborhood stores and a franchise network, with one sales rep per territory.

- **Stack:** Next.js 16 (App Router, TypeScript), React 19, Tailwind CSS 4, Vitest.
- **Back end:** a BFF built by a colleague in this same repo owns every VTEX / B2B Buyer Portal call. The front end talks to it through one data port. See [docs/BFF_CONTRACT.md](docs/BFF_CONTRACT.md).
- **Until `BFF_URL` is set**, the app runs on local mock data. The mock reads the catalog dump and `catalog/b2b-seed.json`. Nothing is written to any VTEX account; carts, quotes, orders and approvals live in server memory.
- **Market:** US only, English, USD. Payment is invoice / net terms or promissory note; there is no ERP or payment gateway.

The demo walks the POC's 10 capabilities: see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md). How each one maps to pages, the data port and VTEX APIs: [docs/CAPABILITY_MATRIX.md](docs/CAPABILITY_MATRIX.md) and [docs/VTEX_APIS.md](docs/VTEX_APIS.md).

## Run locally

```bash
npm ci
npm run dev          # http://localhost:3000
```

Every page opens as the default buyer persona, Casey Morgan (FreshWay Supermarkets, Store #112 - Brooklyn); there is no sign-in gate. Switch persona with the "Viewing as" switcher, or at `/login` (any password works with a demo account's email).

### The catalog dump (not in git)

`catalog/accounthandler-dump/` holds the full catalog: 131 products, 1,743 SKUs, 996 images, plus stock per distribution center. It is gitignored. To get it:

1. Ask the team for `tidewalk-accounthandler-dump.zip`.
2. Unzip it into `catalog/`, so you get `catalog/accounthandler-dump/content/productsAndSpecs.json`.
3. Restart `npm run dev`.

Without the dump, the app uses 13 fallback products. Organizations, users, price tables, quotas and approvals still come from `catalog/b2b-seed.json`, which is committed, so the demo personas are the same either way.

## Environment variables

Copy `.env.example` to `.env` (gitignored). All variables are server-side only: none has the `NEXT_PUBLIC_` prefix, and no key or token ever reaches the browser.

| Variable | Default | What it does |
|---|---|---|
| `BFF_URL` | empty | Base URL of the BFF. When set, the `bff` adapter answers instead of the mock. |
| `DATA_SOURCE` | empty (mock) | Forces a source: `mock`, `vtex-public` or `vtex`. |
| `VTEX_ACCOUNT` | `seglobal4` | Demo VTEX account. Used only by `vtex-public` and `vtex`. |
| `VTEX_ENVIRONMENT` | `vtexcommercestable` | VTEX host segment. |
| `VTEX_APP_KEY`, `VTEX_APP_TOKEN` | empty | Legacy direct reads (`vtex` source). They will be retired for the BFF. |
| `VTEX_SALES_CHANNEL` | `1` | Trade policy for direct reads. |
| `VTEX_LOCALE` | `en-US` | Locale for search. |
| `SESSION_SECRET` | dev default | Signs the session cookie. **Set a long random value on Vercel.** |
| `TIDEWALK_IGNORE_DUMP` | empty | `1` forces the fallback products even when the dump is present (handy to preview what Vercel shows). |

## Data sources

The pages read through one port, `lib/data/port.ts` (`DataPort`). `lib/data/index.ts` picks the adapter in this order:

| Source | Selected when | What answers |
|---|---|---|
| `bff` | `BFF_URL` is set | The BFF (`lib/bff/client.ts`), per [docs/BFF_CONTRACT.md](docs/BFF_CONTRACT.md). |
| `mock` | default | The catalog dump plus `catalog/b2b-seed.json` (`lib/mock/`). |
| `vtex-public` | `DATA_SOURCE=vtex-public` | The account's public Intelligent Search ranks the products (GET, no credentials); prices and contract scope stay local. Falls back to the mock when the account answers empty. |
| `vtex` | `VTEX_APP_KEY` + `VTEX_APP_TOKEN` set | Legacy GET-only clients in `lib/vtex/`, falling back to the mock per call. To be retired for the BFF. |

All writes (cart, quotes, orders, approvals, quota use) go to the in-memory demo store (`lib/data/demo-store.ts`) in every mode. "Reset demo data" on `/login` restores the seed.

## Project structure

Several agents work in this tree at once, so each path has an owner. Only change the paths you own.

| Path | What | Owner |
|---|---|---|
| `app/page.tsx`, `app/catalog/`, `app/products/`, `app/layout.tsx`, `components/Header.tsx`, `components/b2b/` | Home, PLP, PDP, layout and their B2B blocks | PAGES |
| `components/site/`, `app/site.css`, `public/local-assets/` (gitignored), `scripts/fetch-banners.mjs` | Cloned storefront skin: header, mega-menu, footer, tiles, banners | SKIN |
| `docs/CAPABILITY_MATRIX.md`, `docs/VTEX_APIS.md`, `docs/BFF_CONTRACT.md`, `lib/bff/` | API research, BFF contract and client | API |
| `bff/` (and any other new top-level folder) | The BFF | Colleague |
| `app/{approvals,assisted,cart,distribution,lists,login,orders,organization,quick-order,quotas,quotes}/`, `app/actions.ts`, `components/capability/` | Capability pages, server actions, loading and error states | Data/pages agent |
| `lib/data/`, `lib/domain/`, `lib/mock/`, `lib/session.ts`, `lib/commerce.ts`, `lib/quote*.ts`, `lib/format.ts`, `lib/params.ts`, `lib/vtex/` | Data port, business rules, mock world, session | Data/pages agent |
| `catalog/` | Catalog dump (gitignored), `b2b-seed.json`, `README.md` | Catalog session (read-only here) |
| `README.md`, `docs/DEMO_SCRIPT.md` | This file and the demo script | Data/pages agent |

Inside `lib/`:

- **`domain/`**: pure rules with unit tests: volume tiers, approval thresholds, quota checks, DC routing, quick-order parsing.
- **`mock/`**: reads the dump (`catalog.ts`) and the seed (`files.ts`), and builds the demo world (`world.ts`).
- **`session.ts`**: the signed demo cookie, the default persona and the persona list.
- **`commerce.ts`**: prices the cart, checks quotas, routes to a DC, places orders and builds the approval queues.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:3000. |
| `npm run build` / `npm start` | Production build and server. |
| `npm test` | Vitest: domain rules plus end-to-end flows on the mock (`lib/**/*.test.ts`). |
| `npm run lint` | ESLint. |
| `npx tsc --noEmit` | Type check. |

## Deploy to Vercel (steps for you to run)

Nothing has been deployed. To deploy:

1. In Vercel, **Add New → Project** and import `VTEX-US-SE/tidewalk-b2b-store`. The framework preset is Next.js; keep the default build command.
2. Under **Environment Variables**, set:
   - `SESSION_SECRET` (a long random string);
   - `BFF_URL`, once the BFF is deployed;
   - optionally `VTEX_ACCOUNT=seglobal4` and `VTEX_ENVIRONMENT=vtexcommercestable`.
   
   Don't add VTEX app keys to the front end; they belong to the BFF.
3. Deploy, then open the URL. Every page should render as Casey Morgan.

What Vercel will look like:

- **Catalog:** the dump and the downloaded banners are gitignored, so they aren't deployed. Vercel shows the 13 fallback products, placeholder product images and color-block banners. Every capability still works. For the full catalog, set `BFF_URL` (the BFF serves the real account's catalog).
- **Demo state:** carts, quotes, orders and approvals are kept in memory, one copy per server instance. They aren't shared between instances and reset when an instance restarts. For a multi-day demo, persist them through the BFF.

## Choices made

- **No sign-in gate.** Personas switch instantly, so a presenter can move between buyer, approver, rep and sales admin in one click. Real sign-in goes through the BFF.
- **Per-customer prices** come from the seed's price tables, each a percent off the MSRP: Supermarket 52%, Grocery Chain 48%, Neighborhood Store 40%, Franchise 55% with fixed-price overrides. Volume tiers are 3/6/10/15% off at 12/48/144/600 pairs, counted per style across sizes.
- **Approvals follow the seed's rules, in sequence.** An order over $10,000 goes to the organization's approver. A negotiated discount above the organization's limit goes to Tidewalk's sales admin.
- **DC routing** uses the shipping policies' ZIP ranges: East DC (New York) serves 00501–69999 and West DC (Colorado) 70000–99950. Each unit's DC is shown everywhere.
- **New-product quotas:** each rep can allocate 72 pairs per new style across their accounts. Ordering past that is blocked at the cart, quick order and checkout.
- **US conventions:** USD ($1,234.56), MM/DD/YYYY dates, US paired sizes (e.g. `US W 6.5-7 / M 5.5-6`), state + ZIP addresses.

## GraphQL API (VTEX B2B integration)

`/api/graphql` is a VTEX integration layer in this repo, built from the `feat/connector` branch. It composes FastStore's VTEX schema with B2B Buyer Portal extensions: session and organization, cart and quick order, the hosted checkout hand-off, quotes, saved carts, price tiers and request to buy. Shoppers sign in with `/api/auth/login`, and `/api/checkout` hands off to the VTEX hosted checkout. The `lib/data` adapters above don't use it yet.

Endpoints, operations and how to call them from pages: [docs/GRAPHQL_API.md](docs/GRAPHQL_API.md). Vercel setup for it (needs `VTEX_APP_KEY`/`VTEX_APP_TOKEN` server-side): [docs/DEPLOY.md](docs/DEPLOY.md).
