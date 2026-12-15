# Tidewalk Footwear: 20-minute demo script

Walks the POC's 10 capabilities in about 20 minutes. Everything on screen comes from the **seglobal4** VTEX account: the catalog from its public Intelligent Search, and all B2B data through the BFF. There is no demo data in the store.

## Before the demo

- `BFF_URL` is set and the BFF answers (`/login` shows the sign-in form, not "Sign-in needs the BFF").
- In the seglobal4 admin, have ready (created by the team, not by the store):
  - **a buyer** at a store unit of an East-coast organization (store unit address in a 0xxxx-6xxxx ZIP);
  - **a buyer** at a West organization (7xxxx-9xxxx ZIP);
  - **an approver / organization admin** for the East organization;
  - **a sales rep** in a Sales Team unit with that organization as a customer.
- Keep each login and password at hand. Use a private window per user, or sign out between users.
- An order over the organization's approval limit is easiest to build with quick order (step 4): have three SKU reference codes and quantities ready.

Audience notes: **CIO** (architecture, security, integration), **CFO** (control, terms, credit), **VP Sales** (reps, quotes, allocations).

## 1. Onboard the organization (2 min) · `/organization`

Sign in as the **approver / org admin**. Show the organization header, the units tree (HQ, stores, cost centers), users with their roles, the contract (price table, trade policy, payment terms, credit limit), budgets and buying policies.

- **CIO:** all of this is native B2B Buyer Portal data in VTEX (organization units, Storefront Permissions, contracts); the store only reads it.
- **CFO:** buying policies and budgets are where spend control lives.

## 2. Catalog and prices by customer (2 min) · `/catalog`, `/cart`

Sign out, sign in as the **East buyer**. Browse the catalog and a product page. Add a size run, open the cart: the cart shows the contract's prices. Sign in as the **West buyer** in another window and add the same style: different price table, different total.

- **VP Sales:** each customer class sees its own assortment and price table without a separate site.

## 3. Find and buy (2 min) · search, product page, `/lists`

Search ("flip flop"), filter by category and size. On a product page, add a full size run in one click, add to a list and to favorites. Open `/lists`: shopping lists and saved carts; add one back to the cart.

## 4. Bulk and repeat orders (2 min) · `/quick-order`, `/orders`

Paste three rows (`code, quantity`) or upload the CSV template; the BFF resolves each row against the contract and reports any it can't add. Then on `/orders`, **Reorder** a past order.

- **CIO:** the CSV and paste paths call the same quick-order resolution; no client-side catalog copy.

## 5. Quotes (3 min) · `/cart`, `/quotes`

As the **East buyer**, in the cart: **Save cart as quote**, ask for a discount and add a note. Submit it to the rep. Sign in as the **sales rep**: open the quote, **Start review**, send a **counter-offer** with a note. Back as the buyer: accept it; the cart opens with the quote's locked prices.

- **VP Sales:** the negotiation thread stays on the quote; no email chains.

## 6. Assisted selling (2 min) · `/assisted`

As the **sales rep**, open **My customers** and choose **Shop as customer**. The header shows who the rep acts for. Build a cart, place the order or save a quote; the order records that the rep placed it. **Stop acting** when done.

## 7. Approval workflow (2 min) · `/cart`, `/approvals`

As the **East buyer**, place an order over the approval limit (quick order helps). The order lands in "waiting for approval". Sign in as the **approver**: `/approvals` lists it with the rule that held it; approve with a comment. The order moves on.

- **CFO:** limits come from VTEX buying policies; sequential approvers are supported.

## 8. Quotas for new products (1 min) · `/quotas`

As the **sales rep**, open `/quotas`: allocated, used and remaining pairs per new style. Try to order more than what remains: the BFF refuses it with the remaining quantity.

## 9. Order tracking (2 min) · `/orders/[id]`, invoice

Open an invoiced order: status history, packages with carrier tracking links, and the invoice page. The same order is visible to the buyer, the approver and the rep.

## 10. Two distribution centers (1 min) · `/distribution`

Show the East (New York) and West (Colorado) distribution centers and their ZIP ranges. Type an East ZIP and a West ZIP; the page names the DC that ships. Orders show "Ships from" with the warehouse.

## If something is empty

- "Connect the BFF…": `BFF_URL` is not set on this deployment.
- "Sign in to see…": the session expired; sign in again.
- "The BFF could not answer": the message is the BFF's; check the BFF logs.
- An empty table means the account has no such data yet for this user (e.g. no quotes); create it in the flow above or in the admin.
