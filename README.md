# Tidewalk Wholesale: B2B storefront

Standalone Next.js 16 storefront (App Router, Cache Components, Tailwind 4) for VTEX account **seglobal4**, hosted on Vercel. Layout and UX follow the VTEX B2B DemoStore (b2busdemos.com) with Tidewalk's brand and content. **Every page reads and writes real VTEX data** through the in-repo GraphQL layer (`/api/graphql`); there is no mock data.

## Run locally

```bash
cp .env.example .env.local   # fill VTEX_APP_KEY / VTEX_APP_TOKEN
npm install
npm run dev
```

Guests can browse the catalog. Prices, cart and checkout require a signed-in buyer ("Login for price"). Sign in at `/login` with a VTEX storefront user that belongs to a Buyer Portal organization.

## What's on each route

| Route | What it does | VTEX backing |
| --- | --- | --- |
| `/` | Visitor hero carousel / member home (open orders, waiting approval, budget), shop-by-category tiles, popular products | Intelligent Search, Buyer Portal, OMS |
| `/{department}/{category}…` | PLP: filters, sort, load more, list rows with Login for price | Intelligent Search facets |
| `/search?q=` | Search results (same listing) | Intelligent Search |
| `/{slug}/p` | PDP: gallery, price box, contract volume tiers, size-run order grid (cart / saved cart / quote), delivery & pickup by ZIP, details, People also saw | Search, Pricing, Checkout simulation, cross-selling |
| `/login` | Username/password sign-in | VTEX ID (Authenticator, classic fallback) |
| `/organization-application` | Request to buy (new company applies) | Buyer Portal contract/org registration |
| `/cart` | Edit lines, save as saved cart, request a quote, hosted checkout | Checkout (orderForm), myvtex.com checkout |
| `/quick-order` | Paste or CSV upload of SKU/ref + quantity | Catalog + Checkout |
| `/quotes`, `/quotes/[id]` | Quote list, negotiation table, submit / retract / decline / accept, comments | B2B Quotes |
| `/lists` | Saved carts: add/replace cart, rename, share with org, delete | Master Data v2 `tidewalk_savedCart` |
| `/orders`, `/orders/[id]` | Organization order history and detail | OMS (`listUserOrders` / `userOrder`) |
| `/approvals` | Orders held by buying policies; approve / reject on the order page | Commercial authorization (`processOrderAuthorization`) |
| `/organization` | Profile, budgets, buying policies, users, addresses, units | Buyer Portal |

Mapped from the old demo: persona switcher → real login; approvals → VTEX order authorization; DC routing → shipping/pickup simulation. Removed (no VTEX backing): new-product quotas, the assisted-selling persona and the invoice mock.

## Environment variables

See [.env.example](.env.example). All are server-side only.

| Name | Purpose |
| --- | --- |
| `VTEX_ACCOUNT`, `VTEX_ENVIRONMENT`, `VTEX_WORKSPACE` | Account and hosts (`seglobal4`, `vtexcommercestable`, `master`) |
| `VTEX_APP_KEY`, `VTEX_APP_TOKEN` | App key for Master Data, pricing, catalog and request to buy. **Sensitive.** |
| `VTEX_SALES_CHANNEL`, `VTEX_LOCALE` | Trade policy and locale for search/checkout |

## Project structure

| Path | Contents |
| --- | --- |
| `app/` | Routes (see table above), `api/graphql`, `api/auth/*`, `api/checkout` |
| `components/store/` | Header, footer, product cards, PLP, PDP, account shell, UI primitives |
| `lib/store/` | Page data helpers: `server.ts` (shopper calls, viewer), `public.ts` (cached catalog), `catalog.ts`, `product.ts`, `orders.ts`, fonts, image loader |
| `lib/graphql/` | GraphQL schema (FastStore VTEX schema + B2B extensions), resolvers, operations |
| `lib/vtex/` | VTEX REST clients, auth, cookies, mappers, saved carts |
| `lib/domain/quick-order.ts` | Quick-order line parser |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | Vitest (VTEX clients, schema, operations, quick-order parser) |
| `npm run setup:masterdata` | Creates the saved-cart Master Data schema (writes to the VTEX account) |

## Docs

- GraphQL API, operations and auth: [docs/GRAPHQL_API.md](docs/GRAPHQL_API.md)
- VTEX APIs used: [docs/VTEX_APIS.md](docs/VTEX_APIS.md)
- Deploy to Vercel: [docs/DEPLOY.md](docs/DEPLOY.md)

## Known limitations

- Listing prices come from public Intelligent Search (trade policy price), not the buyer's contract; the cart and the PDP volume tiers use the contract.
- The app key needs the **Organization Units** resources for request to buy and some organization sections (currently 403 on seglobal4).
- Sales-rep contract switching (assisted selling) is not implemented yet.
