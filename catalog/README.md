# Tidewalk Footwear: demo catalog

Two things live here:

| Path | What it is | Who reads it |
|---|---|---|
| `accounthandler-dump/` | The catalog, logistics and inventory dump: 131 products, 1,743 SKUs, 20 categories, 996 images, 2 distribution centers | **AccountHandler** loads it |
| `b2b-seed.json` | B2B setup: customer profiles, organizations and units, cost centers, roles and users, price tables, payment terms, volume tiers, approval rules, new-product quotas, sample quote and saved cart | **Not** AccountHandler. The B2B setup step after the load, and the storefront's mock data |

All companies, people, addresses and emails are fictional. Everything is US: English, USD, US sizes, inches and pounds.

## Load the dump with AccountHandler

1. Create the demo account in VTEX with **country United States, currency USD, language en-US**. With those values the engine converts neither prices nor language.
2. Check that the account's catalog is empty. A new account's sample data is fine.
3. Copy the whole `accounthandler-dump/` folder to `AccountHandler/files/tidewalk/`. Keep `content/images/` inside it: the loader uploads each image from that folder.
4. Start the Web UI (`node server.js`, http://localhost:3000) and sign in with the demo account's own App Key and Token, or your user cookie.
5. Pick the `tidewalk` dump, choose **Upload in parts**, and tick **Catalog**, **Logistics**, **Inventory** and **Activate Intelligent Search**. Payments is optional. Tick **Create FastStore project** only if a FastStore storefront is wanted.
6. Follow the log. If a step fails, fix the cause and press **Resume from the failed step**.
7. Report the account name when the load is done, so the load can be verified (read-only).

## What is in the dump

- **Brand**: Tidewalk.
- **Categories**: Women, Men and Kids, each with Footwear (Flip Flops, Sandals, Slides, Espadrilles, Slippers), Swimwear and Accessories.
- **SKUs**: color × size. Adult footwear sizes read like `US W 6.5-7 / M 5.5-6` and kids sizes like `US 10C-10.5C`. Specs: Color and Size on the SKU, Case Pack on the product. A style with more than 40 SKUs is split into `<name> - More Colors`.
- **Prices**: one base price per SKU on trade policy 1, `Tidewalk Wholesale` (USD, en-US). Per-customer prices are in `b2b-seed.json` (`priceTables`).
- **Logistics**: two distribution centers.

  | DC | Warehouse | ZIP codes served |
  |---|---|---|
  | East DC, New York | `tw-wh-east` | 00501–69999 |
  | West DC, Colorado | `tw-wh-west` | 70000–99950 |

  Each has its own dock, shipping policy and freight table: $12, 2 days.
- **Inventory**: every in-stock SKU has 600 units in East and 400 in West. Sold-out sizes have 0.
- **Package**: 4 × 7 × 12 in, 1 lb, when the source gives none.

## What AccountHandler does not load

These need a step after the load. `b2b-seed.json` holds the data for each:

- B2B organizations, units, cost centers, roles and users;
- price tables per customer profile, payment terms and volume tiers;
- approval rules, B2B quotes, saved carts;
- new-product quotas per sales rep;
- collections.

AccountHandler's dump format has no collections.
