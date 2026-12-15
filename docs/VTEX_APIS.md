# VTEX APIs behind the BFF

The front end calls the BFF ([`BFF_CONTRACT.md`](BFF_CONTRACT.md)); the BFF calls the VTEX APIs below on account **`seglobal4`** (US, USD, en-US, trade policy 1). This file records what exists, how it was confirmed, and what has no public API.

## How this was confirmed (2026-12-15)

1. **OpenAPI specs** from [`vtex/openapi-schemas`](https://github.com/vtex/openapi-schemas) (`VTEX - Organization Units API.json`, `B2B Contracts API`, `Storefront Roles API`, `Budgets API`, `Buying Policies API`, `Quotes API`, `B2B Addresses API`, `B2B Buyer Data API`, `Custom Fields API`, `Default Values API`, `Authenticator API`).
2. **Developer guides**: [B2B Buyer Portal integration overview](https://developers.vtex.com/docs/guides/b2b-buyer-portal-integration-overview), [Buying Policies](https://developers.vtex.com/docs/guides/buying-policies), [Sales Team Management](https://developers.vtex.com/docs/guides/sales-team-management-integration-guide), [Budgets and allocations](https://developers.vtex.com/docs/guides/budgets-and-allocations).
3. **Read-only GETs on `seglobal4`** with a user token (`VtexIdclientAutCookie`, from `vtex local token`; `vtex whoami` = seglobal4, master). No writes. Results are in the "Probe" column.

### `vtex.buyer-portal-graphql@1.6.4` is not a data API

Introspecting the app through the admin GraphQL IDE route (`POST https://seglobal4.myvtex.com/_v/private/admin-graphql-ide/v0/vtex.buyer-portal-graphql@1.x`) returned only IDE helpers (`version`, `getLinkedAndInstalledApps`, `getAppSummary`, `getAppReadMe`, `getMarkdownFile`, `getAppMajors`, `getRecipeList`) and one mutation, `doNotCall`. The app's own GraphQL route answers 403 to the user token, the private gateway answers `GraphQL validation failed`, and its registry files are 403. **Buyer Portal data is served by the REST APIs below**, which is also how the developer docs describe it. The BFF should use REST.

## Auth

All Buyer Portal APIs accept `VtexIdclientAutCookie: <user token>` (VTEX enforces the user's storefront roles and unit scopes) or `X-VTEX-API-AppKey` / `X-VTEX-API-AppToken` (an API key is a License Manager user; give it only the resources it needs). The BFF holds keys; the front holds none. Storefront resources gate each call (e.g. `ViewBuyingPolicies`, `ApproveOrders`, `ViewBudget`, `ViewQuotes`, `ManageQuotes`).

Hosts: `{account}.vtexcommercestable.com.br` unless noted. Buying-policy dimensions live on `api.vtexcommercestable.com.br/{account}/...`; the approval callback on `{account}.myvtex.com`; Pricing on `api.vtex.com/{account}`.

## API surface

Status: **data** = API answers with Tidewalk data on seglobal4 · **empty** = API answers 200, needs data in the account · **no API** = no public VTEX API.

| Area | Operation | Method and path | Doc | Probe on seglobal4 |
|---|---|---|---|---|
| Org units | Root units | `GET /api/organization-units/v1/roots` | [Organization Units API](https://developers.vtex.com/docs/api-reference/organization-units-api) | data: Coastline Supermarkets, Greenleaf Grocery, ... |
| Org units | Search units | `GET /api/organization-units/v1?page=&pageSize=&type=` | same | data: 39 units (35 `Buyer Org`, 4 `Sales Team`) |
| Org units | Get unit / children | `GET /api/organization-units/v1/{id}` · `GET .../{id}/children?shallowSearch=true` | same | data: HQ, stores, `CC-100 Merchandising`, `CC-200 Seasonal - Summer` |
| Org units | Unit scopes | `GET /api/organization-units/v1/{id}/scopes` | same | data: `contractIds`, `addresses` |
| Org units | User's unit / scopes | `GET /api/organization-units/v1/{userId}/unit` · `GET .../users/{userId}/scopes` | same | user scopes: `[]` for all 8 users (contract and addresses come from the organization unit's scopes) |
| Org units | Unit users | `GET /api/vtexid/organization-units/{id}/users` | same | data (re-checked later on 2026-12-15): 8 admin-created users. 6 buyers in Coastline and Tidewalk Store - Pacific Steps units (root, HQ cost center, stores), 2 reps in Sales Team units. Each item is `{ userId, login }`; logins are usernames |
| Org units | Units by scope value | `GET /api/organization-units/v1/scope/{scope}/value/{value}` | same | not probed |
| Roles | List roles / resources | `GET /api/license-manager/storefront/role` · `GET .../storefront/resource` | [Storefront Roles API](https://developers.vtex.com/docs/api-reference/storefront-roles-api) | data: 14 roles (Organizational Unit Admin, Order Approver, Order Modifier, Buyer, Contract Manager, Buying Policy Manager, Budget Manager, Quote Manager, ...), 23 resources |
| Roles | User roles / resource check | `GET .../storefront/users/{userId}/roles` · `GET .../users/{userId}/resources/{key}/granted` | same | data: `{ UserId, Identifier, Roles: [{ Id, Name }] }`. Org admins: Organizational Unit Admin + Order Approver + Buyer + Buyer Organization Manager; store and cost-center buyers: Buyer; reps: Buyer + Contract Manager |
| Contracts | Get contract | `GET /api/dataentities/CL/documents/{id}?_fields=_all` | [B2B Contracts API](https://developers.vtex.com/docs/api-reference/b2b-contracts-api) | data: `corporateName`, `customerClass` (Supermarket...), `priceTables` (`tw-supermarkets`, `tw-grocery`, `tw-neighborhood`...), `tradePolicy` `1`, `restrictions.vtex.payments.paymentGroups` (`promissoryPaymentGroup`), `prospectWorkflow` `APPROVED` |
| Contracts | Search contracts | `GET /api/dataentities/CL/search?_fields=...` | [Master Data v1](https://developers.vtex.com/docs/api-reference/masterdata-api) | data |
| Addresses | Search / get | `GET /api/dataentities/AD/search` · `.../AD/documents/{id}` | [B2B Addresses API](https://developers.vtex.com/docs/api-reference/b2b-addresses) | data: store addresses (Wilmington NC, Myrtle Beach SC, Columbus OH, ...) |
| Addresses | Recipients, locations | `GET /api/dataentities/contact_information/search` · `.../customFieldValues/search` | same | not probed |
| Buyer data | Buyers | `GET /api/dataentities/shopper/search` | [B2B Buyer Data API](https://developers.vtex.com/docs/api-reference/b2b-buyer-data-api) | data: 8 shoppers (`userId`, `firstName`, `lastName`, `email`), one per user |
| Accounting fields | Settings / values | `GET /api/dataentities/customFieldSettings/search` · `.../customFieldValues/search` | [Custom Fields API](https://developers.vtex.com/docs/api-reference/custom-fields-api) | empty (`[]`) |
| Defaults | Unit checkout defaults | `GET /api/dataentities/defaultValues/documents/{unitId}` | [Default Values API](https://developers.vtex.com/docs/api-reference/default-values-api) | empty |
| Budgets | List budgets / allocations / statements | `GET /api/budgets/{contextType}/{contextId}` · `.../{budgetId}/allocations` · `.../{budgetId}/statements` | [Budgets API](https://developers.vtex.com/docs/api-reference/budgets-api) | empty. Both `contextType=UNIT` and `contextType=organizationUnit` answered 200 and echoed different `contextType` values (`unit`, `organizationunit`); confirm which one Buyer Portal writes before relying on either |
| Buying policies | Dimensions and rules | `GET https://api.vtexcommercestable.com.br/{account}/authorization-dimensions` | [Buying Policies API](https://developers.vtex.com/docs/api-reference/buying-policies-api) | empty (`[]`) |
| Buying policies | Approve / deny held order | `POST https://{account}.myvtex.com/commercial-authorizations/{orderAuthId}/callback` (**write**, score-based) | same | not called |
| Quotes | List / get / versions / comments | `GET /api/quoting/quotes?status=&customerId=&ownerId=&assignedReviewerId=` · `GET .../quotes/{id}` · `.../versions` · `.../comments` | [Quotes API](https://developers.vtex.com/docs/api-reference/quotes-api) | empty (`totalItems: 0`). Status enum: `Draft`, `Requested`, `InReview`, `Reviewed`, `Declined`, `Expired`, `ConvertedToCart` |
| Quotes | Create, import cart, update, submit, acknowledge, review, decline, convert to cart, retract, comment | `POST /api/quoting/quotes` · `POST .../quotes/import` · `PATCH .../quotes/{id}` · `POST .../quotes/{id}/actions/{submit,acknowledge,review,decline,convert,retract-to-review,retract-to-draft}` · `POST .../comments` (**writes**) | same | not called |
| Orders | List / get | `GET /api/oms/pvt/orders?f_status=&per_page=` · `GET /api/oms/pvt/orders/{orderId}` | [Orders API](https://developers.vtex.com/docs/api-reference/orders-api) | empty (0 orders) |
| Orders | Tracking and invoice | `packageAttachment.packages[]` on the order (`invoiceNumber`, `invoiceUrl`, `courier`, `trackingNumber`, `trackingUrl`); set by `POST /api/oms/pvt/orders/{id}/invoice` (**write**, OMS/ERP side) | [Orders API](https://developers.vtex.com/docs/api-reference/orders-api#post-/api/oms/pvt/orders/-orderId-/invoice) | empty |
| Checkout | Simulation (prices, tiers, promos, DC per item) | `POST /api/checkout/pub/orderForms/simulation?sc=1` (read-only POST) | [Checkout API](https://developers.vtex.com/docs/api-reference/checkout-api) | not called |
| Checkout | Cart, items, place order | `GET/POST /api/checkout/pub/orderForm` · `POST .../orderForm/{id}/items` (add) · `POST .../orderForm/{id}/items/update` (`{ orderItems: [{ index, quantity }] }`, quantity 0 removes) · `POST .../orderForm/{id}/items/removeAll` (clear) · `POST .../transaction` (**writes**) | [Checkout API](https://developers.vtex.com/docs/api-reference/checkout-api#post-/api/checkout/pub/orderForm/-orderFormId-/items/update) | not called |
| Pricing | Price tables / computed price per table and quantity | `GET https://api.vtex.com/{account}/pricing/tables` · `GET .../pricing/prices/{skuId}/computed/{priceTable}?quantity=` | [Pricing API](https://developers.vtex.com/docs/api-reference/pricing-api) | empty (`[]`): contracts point to `tw-*` price tables that do not exist yet |
| Promotions | Volume / B2B promotions | `GET /api/rnb/pvt/benefits/calculatorconfiguration` | [Promotions API](https://developers.vtex.com/docs/api-reference/promotions-and-taxes-api) | empty (0 promotions) |
| Search | Product search by trade policy | `GET /api/io/_v/api/intelligent-search/product_search/trade-policy/1?query=` | [Intelligent Search API](https://developers.vtex.com/docs/api-reference/intelligent-search-api) | used by the front already (`lib/vtex/search.ts`) |
| Reviews | Product reviews | `GET https://{account}.myvtex.com/reviews-and-ratings/api/reviews?product_id=` · `.../rating/{productId}` | [Reviews and Ratings API](https://developers.vtex.com/docs/api-reference/reviews-and-ratings-api) | empty (0 reviews) |
| Logistics | Warehouses, docks | `GET /api/logistics/pvt/configuration/warehouses` · `.../docks` | [Logistics API](https://developers.vtex.com/docs/api-reference/logistics-api) | data: `wh-us-east` "New York DC (East)" (`dock-us-east`), `wh-us-west` "Colorado DC (West)" (`dock-us-west`) |
| Logistics | Inventory per SKU and warehouse | `GET /api/logistics/pvt/inventory/skus/{skuId}` | same | not probed (catalog loading) |
| Sales teams | Rep's customers | Sales Team unit + its `contractIds` scope (org units API above) | [Sales Team Management](https://developers.vtex.com/docs/guides/sales-team-management-integration-guide) (beta) | data: 4 `Sales Team` units (e.g. "Sales Territory - Mountain & Pacific") |

## Not available as a public API

| Need | Finding | BFF option |
|---|---|---|
| Rep places an order **as** the buyer (impersonation) | Sales Team Management (beta) documents units, users and contract scopes only; no documented impersonate call. Unconfirmed whether the Buyer Portal checkout accepts a rep acting for another org. | BFF places the order with the rep's token and the buyer's contract and address, tags the order (e.g. `marketingData` / custom field "placed by rep"). Ask the Buyer Portal team. |
| Quotas of new products per rep (08) | No VTEX concept. | Master Data custom entity owned by the BFF; check at quote/order time. |
| Shopping lists / wishlist | `vtex.wish-list` is not in `vtex ls` on seglobal4; Buyer Portal has no lists API. | Master Data custom entity, or the Quotes API `Draft` status as "saved cart". |
| Saved carts | B2B Suite saved carts (`vtex.b2b-quotes`) are not Buyer Portal. | Quotes API `Draft` quotes, or a custom entity. |
| Payment terms ("Net 30") | Contracts restrict payment groups (`promissoryPaymentGroup`); terms text is not a field. | Store terms in the contract (custom CL field) or BFF config. |
| Credit limit per customer | No Buyer Portal field (Customer Credit is a separate app, not installed). | Budgets API as the spending envelope, or BFF config. |
| ERP, payment gateway | Out of POC scope. | Promissory payment; invoices written by a demo script. |

## Data gaps on seglobal4 (API exists, data missing)

Price tables `tw-*` (pricing/tables is empty), volume tiers or promotions, buying-policy dimensions, budgets, quotes, orders (and so tracking and invoices), reviews, accounting fields. Until loaded, the front shows mock data for those rows (see [`CAPABILITY_MATRIX.md`](CAPABILITY_MATRIX.md)).
