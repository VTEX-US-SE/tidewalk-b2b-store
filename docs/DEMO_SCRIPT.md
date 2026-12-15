# Tidewalk B2B demo: 20-minute script

The walkthrough covers the POC's 10 capabilities as one working week at Tidewalk Footwear. The **audience** is the buying committee: the CIO, the CFO and the VP Sales.

**Story:** FreshWay's store buyer restocks and reorders. Pacific Grocers negotiates a summer swim quote with its rep. A big order waits for approval. Underneath it all, two distribution centers and a cap on new releases keep supply honest.

## Before you start

- Run `npm run dev`, or open the Vercel URL. With the catalog dump in `catalog/`, you get the full catalog of 131 styles.
- On `/login`, click **Reset demo data**. The demo then starts from the seed, with the same orders, quote and cart every time.
- To switch persona, use the **Viewing as ▾** switcher in the account bar. On `/login`, the "Demo accounts" list does the same.

| Persona | Who | Organization / unit |
|---|---|---|
| Casey Morgan | Buyer (default persona) | FreshWay Supermarkets, Store #112 - Brooklyn (NY) |
| Avery Brooks | Organization manager | FreshWay Supermarkets, HQ - Newark (NJ) |
| Sam Patel | Buyer | Pacific Grocers, Store - San Diego (CA) |
| Riley Chen | Organization manager and approver | Pacific Grocers, HQ - Sacramento (CA) |
| Robin Hayes | Organization manager | Tidewalk Franchise Group - Rockies, Franchise #214 - Denver (CO) |
| Dana Ortiz | Sales rep, Pacific | Tidewalk (account: Pacific Grocers) |
| Alex Rivera | Sales rep, Northeast | Tidewalk (account: FreshWay Supermarkets) |
| Pat Quinn | Sales admin | Tidewalk (all accounts) |

---

## 1. Onboard the organization (Capability 01): 2 min

- **Persona:** Avery Brooks (FreshWay, organization manager)
- **Route:** `/organization`
- **Click:**
  1. Open the HQ - Newark unit and the two stores under it (Brooklyn #112, Hartford #245).
  2. Show each unit's cost center and address.
  3. Show the users with their roles: manager, approver, buyers.
  4. Show the contract card: price table, payment terms, credit limit.
- **Say:** "This is how FreshWay is set up once: headquarters, stores, cost centers, who can buy and who approves. Every store sees only what its unit allows."
- **CIO:** The setup comes from the B2B Buyer Portal organization units, roles and contracts, served through the BFF, not custom tables.
- **CFO:** Cost centers and a credit limit per organization mean every order lands on the right budget line.
- **VP Sales:** Onboarding a new chain is configuration, not a project; with 574 franchised stores, that matters.

## 2. Catalog and prices by customer (Capability 02): 2 min

- **Persona:** Casey Morgan (Brooklyn), then Robin Hayes (Franchise, Denver)
- **Route:** `/` (Home), then `/catalog`
- **Click:**
  1. Point to the account bar: organization, unit, price list "Supermarket - Contract", rep, DC.
  2. Open the catalog: core flip flops and kids, no apparel. Show net price vs. struck-through MSRP and the case pack.
  3. Switch to Robin and reload `/catalog`. The franchise sees the full line, swimwear and new releases included, at the "Franchise - Network Cost" price list, with different terms (invoice on delivery, Net 30).
- **Say:** "Same store, two customers: each sees its own assortment, its own prices and its own payment terms, from the contract."
- **CIO:** One storefront serves four customer profiles from configuration (collections, price tables, payment terms per contract), not four portals.
- **CFO:** Price lists and terms are enforced at checkout, so there's no off-contract pricing by mistake.
- **VP Sales:** Channel strategy (supermarket vs. franchise) shows up in the catalog itself, so reps stop policing it by hand.

## 3. Find and buy (Capability 03): 3 min

- **Persona:** Casey Morgan
- **Route:** `/catalog?q=slim`, then a product page (PDP), then `/cart`
- **Click:**
  1. Search "slim". Show the ratings and the wishlist heart.
  2. On the PDP, use the size-run matrix (colors × US sizes) and click **1 case each**. The tier table shows the price dropping at 48 and 144 pairs, and the price updates as quantities pass a tier.
  3. Show stock per DC with ETA.
  4. Click **Add to cart**, then open `/cart` and click **Save** to keep it as a saved cart.
- **Say:** "Buying by the size run, the way a store actually buys: whole cases, volume pricing they can see, stock where it ships from."
- **CIO:** Search, reviews and wishlists are platform features (Intelligent Search, Reviews and Ratings), not custom builds.
- **CFO:** Volume tiers reward bigger baskets automatically, and the discount is visible and rule-based.
- **VP Sales:** Buyers self-serve the routine orders, so reps' time goes to selling, not order entry.

## 4. Bulk and repeat orders (Capability 04): 2 min

- **Persona:** Casey Morgan
- **Route:** `/quick-order`, then `/orders`
- **Click:**
  1. Download **template.csv** and upload it with **Upload and add**. Or paste SKU and quantity lines, or type a SKU.
  2. Point out the line-level errors for unknown or out-of-contract SKUs.
  3. On `/orders`, click **Reorder** on last month's delivered order.
- **Say:** "A weekly replenishment is a spreadsheet or one click on last week's order."
- **CIO:** CSV and paste parsing run in the front end against the buyer's own catalog, so there's no integration per customer.
- **CFO:** Fewer manual orders means fewer keying errors and credit notes.
- **VP Sales:** 147,253 orders a year: most are repeats, and this makes them self-service.

## 5. Quotes (Capability 05): 3 min

- **Persona:** Sam Patel (Pacific Grocers), then Dana Ortiz (rep), then Sam again
- **Route:** `/quotes`, then `/quotes/Q-1001`
- **Click:**
  1. As Sam, open **Q-1001 "Summer swim wall"**: submitted, asking 15% off.
  2. Switch to Dana and open the same quote. Read the thread, then **Send offer** at 12% with a note.
  3. Switch back to Sam. The quote shows **countered**. Click **Accept and place order**.
  4. Also show **Ask again** and **Decline quote**.
- **Say:** "Negotiation happens in the store, with the history attached, instead of in email threads."
- **CIO:** Quotes, notes and status live in one record the BFF exposes; no separate CPQ tool.
- **CFO:** Every concession is written down, with who offered it and when.
- **VP Sales:** Reps answer quotes from their own queue, and buyers can convert in one click.

## 6. Assisted selling (Capability 06): 2 min

- **Persona:** Alex Rivera (rep, Northeast)
- **Route:** `/assisted`
- **Click:**
  1. Alex lands on his accounts: FreshWay, with its open balance and last order.
  2. Click **Shop as buyer** next to Casey Morgan. The account bar now says Alex is acting for Casey.
  3. Add a case from the catalog and click **Place order for Casey Morgan**.
  4. Open the order: it records "placed by Alex Rivera on behalf of Casey Morgan". Click **Stop acting as buyer**.
- **Say:** "Buyers order themselves and reps order for them, in the same store, with the same rules."
- **CIO:** Impersonation is scoped: a rep can only act for their own accounts (try Pacific: it's refused).
- **CFO:** Rep-placed orders go through the same contract prices, credit and approvals.
- **VP Sales:** 100 reps, one territory each, one tool; the legacy multi-portal goes away.

## 7. Approval workflow (Capability 07): 2 min

- **Persona:** Riley Chen (Pacific Grocers manager), then Pat Quinn (sales admin)
- **Route:** `/approvals`
- **Click:**
  1. As Riley, the queue shows Pacific's order over $10,000, with the reason and the steps. Add a comment and click **Approve**.
  2. Switch to Pat Quinn. The queue shows orders whose negotiated discount is over the organization's limit (e.g. the 12% quote order against Pacific's 10% limit). Approve it.
  3. Open the order to show both decisions in its history.
- **Say:** "Big orders wait for the customer's own approver; deep discounts wait for Tidewalk. Nothing ships until both say yes."
- **CIO:** These are buying-policy rules (order authorization), not code paths.
- **CFO:** Discount authority above each organization's limit stays with Tidewalk, with a full audit trail.
- **VP Sales:** Reps can still promise; the system routes the exception to the right person instead of blocking the deal.

## 8. Quotas for new products (Capability 08): 1.5 min

- **Persona:** Dana Ortiz (rep), then Robin Hayes
- **Route:** `/quotas`, then a new-release PDP
- **Click:**
  1. Open Dana's allocation: 72 pairs per new style, used vs. left, with the season-to-date pairs.
  2. Open a new style, try to add more than what is left, and see it blocked with the remaining number.
- **Say:** "Launch styles are scarce. Each rep gets a fair share for their customers, and the store enforces it."
- **CIO:** The allocation is data the BFF owns (Master Data), checked at cart and checkout.
- **CFO:** Scarce inventory isn't over-promised, so there are no cancellations after the fact.
- **VP Sales:** Reps decide which customers get launch pairs, and the remaining count is visible to everyone.

## 9. Order tracking (Capability 09): 1.5 min

- **Persona:** Casey Morgan, then Pat Quinn
- **Route:** `/orders`, then an order page, then its invoice
- **Click:**
  1. Open a shipped order. Show the status steps, the tracking link, the DC it shipped from and the history.
  2. Click the invoice number to open the invoice.
  3. Switch to Pat Quinn: `/orders` now shows every account's orders, with filters.
- **Say:** "The buyer and Tidewalk's team look at the same order: status, tracking and invoice."
- **CIO:** Status, tracking and invoice come from the order management system through the BFF; no separate tracking portal.
- **CFO:** Invoices are one click from the order, which speeds up three-way matching.
- **VP Sales:** Reps answer "where is my order?" without opening a ticket.

## 10. Two distribution centers (Capability 10): 1 min

- **Persona:** Casey Morgan (Brooklyn, NY), then Sam Patel (San Diego, CA)
- **Route:** `/distribution`
- **Click:**
  1. Casey's unit is served by the East DC in New York.
  2. Look up ZIP `80202` (Denver), then `75201` (Dallas): both are served by the West DC in Colorado.
  3. Switch to Sam: the account bar, the PDP stock and the cart all say West DC.
- **Say:** "East customers ship from New York, West customers from Colorado, decided by the ship-to ZIP."
- **CIO:** Routing is shipping-policy configuration (two warehouses, two docks, ZIP ranges).
- **CFO:** Shipping from the nearest DC lowers freight cost per order.
- **VP Sales:** Delivery promises (2–3 business days from the home DC) are accurate per customer.

## Wrap-up: 1 min

Recap the dossier's four needs:

- buyers self-serve AND reps order for them (steps 3, 4, 6);
- catalog, prices and terms by profile and channel (step 2);
- fast, responsive and secure: dense pages that work on a phone at 390 px, with keys only server-side (all steps);
- full order tracking for buyer and internal team (step 9).

---

## Likely CFO objections

**"What does this cost us up front, compared with keeping the legacy portals?"**
The capabilities in this demo are standard B2B features of the platform plus configuration (organizations, contracts, price tables, buying policies, shipping policies). The custom pieces are the storefront and a thin BFF. For licensing and implementation figures, see the pricing proposal; we won't quote numbers here.

**"Will the per-customer prices and volume tiers hold up with our 147,253 orders a year, and who maintains them?"**
Price tables and tiers are data, maintained by your pricing team, not code. The demo shows the rules applied automatically at cart and checkout. Volume-based pricing for the platform itself is in the pricing proposal, sized on the 147,253 orders a year.

**"We already paid for the current portals. Why replace them now?"**
The demo replaces several portals with one store for buyers, reps and the internal team, and enforces credit, discounts and approvals in the flow. The business case (consolidation, fewer manual orders, faster reorders) sits next to the costs in the pricing proposal.
