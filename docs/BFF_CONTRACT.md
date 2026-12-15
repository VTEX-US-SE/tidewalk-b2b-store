# BFF contract (proposal)

What the Tidewalk B2B front end expects from the BFF. The front never holds VTEX keys: it calls the BFF, the BFF calls VTEX. This is a **proposal** the BFF owner can implement as is, or answer with the real routes; we then align `lib/bff/contract.ts` and list the differences in [Mismatches with the real BFF](#mismatches-with-the-real-bff).

- Types: [`lib/bff/contract.ts`](../lib/bff/contract.ts) (one function per endpoint below).
- Client: [`lib/bff/client.ts`](../lib/bff/client.ts) (server-side fetch to `BFF_URL`).
- Which VTEX API sits behind each endpoint: [`VTEX_APIS.md`](VTEX_APIS.md). Which demo capability uses it: [`CAPABILITY_MATRIX.md`](CAPABILITY_MATRIX.md).

## Conventions

| Topic | Rule |
|---|---|
| Base URL | `${BFF_URL}/v1` (env `BFF_URL`, server-side only). |
| Auth | The front forwards the shopper's VTEX ID token as header `VtexIdclientAutCookie: <token>` (the same header VTEX APIs accept, so the BFF can call VTEX as the user and VTEX enforces storefront roles and org-unit scopes). The front never sends app keys. |
| Assisted selling | While a sales rep acts for a buyer, the front also sends `X-Acting-As: <buyer organization id>`. The BFF must check that the rep's Sales Team unit has that customer's contract in its `contractIds` scope before honoring it. |
| Money | Integer **USD cents** everywhere (`12900` = $129.00). VTEX returns cents in OMS and checkout; the BFF converts Pricing API floats. |
| Dates | ISO 8601 strings in UTC. |
| Ids | VTEX ids as strings (org unit UUIDs, contract ids, SKU ids, order ids). |
| Pagination | Query `page` (1-based) and `pageSize` (default 20, max 100). Response: `{ "items": [...], "page": 1, "pageSize": 20, "total": 57 }`. |
| Errors | Non-2xx with body `{ "error": { "code": "FORBIDDEN", "message": "Human readable", "details": {} } }`. Codes: `UNAUTHENTICATED` (401), `FORBIDDEN` (403, missing storefront resource), `NOT_FOUND` (404), `VALIDATION` (422), `CONFLICT` (409, e.g. quote in wrong state), `UPSTREAM` (502, VTEX failed), `NOT_IMPLEMENTED` (501, endpoint stubbed). |
| Writes | Marked **write** below. The front only calls them from server actions after a user click. |

## Endpoints

### Identity and organization (capability 01)

#### `GET /me` → `getMe()`
Who is logged in, their unit, organization, contract and roles.
```json
{
  "user": { "id": "u-123", "name": "Megan Whitfield", "email": "megan@coastline.example", "title": "Buyer" },
  "roles": ["Buyer", "Order Approver"],
  "resources": ["PlaceOrders", "ApproveOrders", "ViewQuotes"],
  "orgUnit": { "id": "180fcb8a-...", "name": "Store 121 - Myrtle Beach, SC", "parentId": "170fa1d1-...", "type": "Buyer Org", "path": ["Coastline Supermarkets", "Store 121 - Myrtle Beach, SC"] },
  "organization": { "id": "170fa1d1-...", "name": "Coastline Supermarkets" },
  "contractId": "49ecab7b-...",
  "actingAs": null
}
```

#### `GET /organizations/{orgId}` → `getOrganization(orgId)`
The buyer organization (root unit) with its unit tree.
```json
{
  "id": "170fa1d1-...", "name": "Coastline Supermarkets", "contractId": "49ecab7b-...",
  "customerClass": "Supermarket",
  "units": [
    { "id": "3d8a75c9-...", "name": "Headquarters", "parentId": "170fa1d1-...", "type": "Buyer Org", "path": ["Coastline Supermarkets", "Headquarters"] },
    { "id": "180fcb8a-...", "name": "Store 121 - Myrtle Beach, SC", "parentId": "170fa1d1-...", "type": "Buyer Org", "path": ["Coastline Supermarkets", "Store 121 - Myrtle Beach, SC"] }
  ]
}
```

#### `GET /units/{unitId}/users` → `listUnitUsers(unitId)`
```json
[{ "id": "u-123", "name": "Megan Whitfield", "email": "megan@coastline.example", "roles": ["Buyer"] }]
```

#### `GET /units/{unitId}/cost-centers` → `listCostCenters(unitId)`
Cost centers are child units (or accounting-field values) of a store/HQ unit.
```json
[{ "id": "cc-100", "code": "CC-100", "name": "Merchandising" }]
```

#### `GET /units/{unitId}/addresses` → `listAddresses(unitId)`
Addresses in the unit's `addresses` scope.
```json
[{ "id": "9a24839b-...", "name": "Store 121 dock", "street": "1200 Ocean Blvd", "city": "Myrtle Beach", "state": "SC", "zip": "29577", "country": "USA" }]
```

#### `GET /roles` → `listRoles()`
```json
[{ "id": 4, "name": "Buyer", "resources": ["PlaceOrders"] }]
```

### Contract, catalog and prices (02, 03)

#### `GET /contracts/{contractId}` → `getContract(contractId)`
```json
{
  "id": "49ecab7b-...", "corporateName": "Coastline Supermarkets Inc.", "customerClass": "Supermarket",
  "priceTable": "tw-supermarkets", "tradePolicy": "1",
  "paymentMethods": ["promissoryPaymentGroup"], "paymentTerms": ["Net 30"],
  "collections": ["core", "summer-2027"], "creditLimitCents": 5000000
}
```

#### `GET /products?q=&category=&page=&pageSize=` → `searchProducts(query)`
Search scoped by the caller's contract (trade policy, price table, collections). Prices are the caller's prices.
```json
{
  "items": [{ "id": "1001", "name": "Harbor Slide", "category": "Flip Flops", "department": "Women", "imageUrl": "https://...", "priceCents": 1290, "listPriceCents": 1890, "rating": 4.6, "reviewCount": 38, "isNew": true, "available": true }],
  "page": 1, "pageSize": 20, "total": 131
}
```

#### `GET /products/{productId}` → `getProduct(productId)`
```json
{
  "id": "1001", "name": "Harbor Slide", "description": "...", "category": "Flip Flops", "department": "Women",
  "images": ["https://..."], "rating": 4.6, "reviewCount": 38, "isNew": true, "casePack": 6,
  "skus": [{ "id": "2001", "name": "Harbor Slide Navy US W 7", "color": "Navy", "size": "US W 7", "refId": "HS-NV-7",
             "priceCents": 1290, "listPriceCents": 1890,
             "tiers": [{ "minQuantity": 1, "unitPriceCents": 1290 }, { "minQuantity": 48, "unitPriceCents": 1190 }],
             "stock": { "wh-us-east": 420, "wh-us-west": 180 } }]
}
```

#### `POST /prices/simulate` → `getPriceForSkus(items)` (read-only)
Volume-tier and promotion-aware prices for the caller's contract (VTEX checkout simulation underneath).
Request: `{ "items": [{ "skuId": "2001", "quantity": 96 }], "postalCode": "29577" }`
```json
{
  "items": [{ "skuId": "2001", "quantity": 96, "unitPriceCents": 1190, "listUnitPriceCents": 1890, "totalCents": 114240, "tierMinQuantity": 48, "available": true, "warehouseId": "wh-us-east" }],
  "subtotalCents": 114240, "discountCents": 0, "shippingCents": 0, "totalCents": 114240
}
```

#### `GET /products/{productId}/reviews` → `listReviews(productId)`
```json
{ "average": 4.6, "total": 38, "items": [{ "id": "r1", "author": "Dana R.", "location": "Tampa, FL", "rating": 5, "title": "Sells out", "text": "...", "createdAt": "2026-11-02T10:00:00Z" }] }
```

### Lists, saved carts, cart and quick order (03, 04)

#### `GET /lists` → `listShoppingLists()`
```json
[{ "id": "l1", "name": "Summer reorder", "createdAt": "2026-11-20T12:00:00Z", "items": [{ "skuId": "2001", "quantity": 48 }] }]
```
#### `POST /lists` → `createShoppingList(input)` (**write**)
Request: `{ "name": "Summer reorder", "items": [{ "skuId": "2001", "quantity": 48 }] }`. Response: the list.
#### `PUT /lists/{listId}/items` → `setShoppingListItems(listId, items)` (**write**)
Request: `{ "items": [{ "skuId": "2001", "quantity": 96 }] }`. Response: the list.

#### `GET /cart` → `getCart()`
```json
{ "id": "of-abc", "items": [{ "skuId": "2001", "productId": "1001", "name": "Harbor Slide Navy US W 7", "quantity": 96, "unitPriceCents": 1190, "listUnitPriceCents": 1890, "totalCents": 114240 }], "subtotalCents": 114240, "discountCents": 0, "totalCents": 114240 }
```
#### `POST /cart/items` → `addToCart(items)` (**write**)
Request: `{ "items": [{ "skuId": "2001", "quantity": 48 }] }`. Response: the cart.

#### `POST /quick-order/resolve` → `resolveQuickOrder(input)` (read-only)
Turns pasted text, CSV rows or SKU codes into cart lines; nothing is added.
Request: `{ "text": "HS-NV-7, 48\nHS-NV-8, 24" }` or `{ "rows": [{ "code": "HS-NV-7", "quantity": 48 }] }`
```json
{ "lines": [{ "code": "HS-NV-7", "skuId": "2001", "name": "Harbor Slide Navy US W 7", "quantity": 48, "unitPriceCents": 1190 }], "errors": [{ "line": 2, "code": "HS-NV-8", "reason": "NOT_IN_CONTRACT" }] }
```

#### `GET /saved-carts` → `listSavedCarts()` · `POST /saved-carts` → `saveCart(name)` (**write**)
Request: `{ "name": "Weekly top-up" }` (saves the current cart).
```json
[{ "id": "sc1", "name": "Weekly top-up", "createdAt": "2026-12-01T09:00:00Z", "items": [{ "skuId": "2001", "quantity": 48 }] }]
```

### Orders (04, 09)

#### `POST /orders` → `placeOrder(input)` (**write**)
Request: `{ "addressId": "9a24839b-...", "costCenterId": "cc-100", "paymentMethod": "promissoryPaymentGroup", "poNumber": "PO-7781", "quoteId": null }`
Response: `{ "orderId": "1500123456789-01", "status": "waiting-for-authorization" }` (or `"ready-for-handling"` when no buying policy holds it).

#### `POST /orders/{orderId}/reorder` → `reorder(orderId)` (**write**)
Copies the order's lines into the current cart. Response: the cart.

#### `GET /orders?page=&pageSize=&status=&unitId=` → `listOrders(query)`
```json
{ "items": [{ "id": "1500123456789-01", "createdAt": "2026-12-10T14:00:00Z", "status": "invoiced", "statusLabel": "Invoiced", "totalCents": 114240, "unitName": "Store 121 - Myrtle Beach, SC", "placedBy": "megan@coastline.example", "placedByRep": null, "warehouseId": "wh-us-east" }], "page": 1, "pageSize": 20, "total": 3 }
```

#### `GET /orders/{orderId}` → `getOrder(orderId)`
```json
{
  "id": "1500123456789-01", "createdAt": "2026-12-10T14:00:00Z", "status": "invoiced", "statusLabel": "Invoiced",
  "unitId": "180fcb8a-...", "costCenterId": "cc-100", "placedBy": "megan@coastline.example", "placedByRep": null,
  "items": [{ "skuId": "2001", "name": "Harbor Slide Navy US W 7", "quantity": 96, "unitPriceCents": 1190, "totalCents": 114240 }],
  "totals": { "subtotalCents": 114240, "discountCents": 0, "shippingCents": 0, "totalCents": 114240 },
  "paymentMethod": "Net 30", "warehouseId": "wh-us-east",
  "history": [{ "at": "2026-12-10T14:00:00Z", "status": "order-created", "note": "Placed" }],
  "packages": [{ "invoiceNumber": "INV-88412", "invoiceUrl": "https://...", "issuedAt": "2026-12-11T09:00:00Z", "courier": "UPS", "trackingNumber": "1Z999", "trackingUrl": "https://..." }],
  "approval": null
}
```

#### `GET /orders/{orderId}/invoice` → `getInvoice(orderId)`
```json
{ "orderId": "1500123456789-01", "number": "INV-88412", "issuedAt": "2026-12-11T09:00:00Z", "amountCents": 114240, "url": "https://..." }
```

### Quotes (05)

`status` is the VTEX Quotes API enum, passed through: `Draft` → (`submit`) `Requested` → (`acknowledge`, rep takes it) `InReview` → (`review`, rep sends terms back) `Reviewed` → (`convert`, buyer accepts) `ConvertedToCart`. From `Reviewed` the buyer can also `decline` or retract to `Draft` for another round; `Expired` is set by VTEX at `expiresAt`. VTEX has no separate "accept" action: accepting a quote **is** converting it into a locked cart.

#### `GET /quotes?page=&status=` → `listQuotes(query)` · `GET /quotes/{quoteId}` → `getQuote(quoteId)`
```json
{
  "id": "q-1", "name": "Spring floor set", "status": "Reviewed", "createdAt": "2026-12-01T10:00:00Z", "expiresAt": "2026-12-31T00:00:00Z",
  "createdBy": "megan@coastline.example", "unitId": "180fcb8a-...",
  "items": [{ "skuId": "2001", "name": "Harbor Slide Navy US W 7", "quantity": 480, "listUnitPriceCents": 1890, "quotedUnitPriceCents": 1090 }],
  "requestedDiscountPct": 15, "offeredDiscountPct": 10, "totalCents": 523200,
  "comments": [{ "id": "c1", "author": "rep@tidewalk.example", "text": "10% is our best for 480 pairs", "createdAt": "2026-12-02T10:00:00Z" }],
  "version": 2
}
```
List response is paginated with the same item shape minus `items` and `comments`.

#### Writes (**write**)
| Endpoint | Function | Request |
|---|---|---|
| `POST /quotes` | `createQuote(input)` | `{ "name": "Spring floor set", "fromCart": true, "requestedDiscountPct": 15, "comment": "Opening 6 stores" }` |
| `POST /quotes/{id}/actions/submit` | `submitQuote(id)` | `{}` (buyer; VTEX `actions/submit`) |
| `POST /quotes/{id}/actions/acknowledge` | `acknowledgeQuote(id)` | `{}` (sales rep takes the quote; VTEX `actions/acknowledge`) |
| `POST /quotes/{id}/actions/review` | `reviseQuote(id, input)` | `{ "offeredDiscountPct": 10, "items": [{ "skuId": "2001", "quotedUnitPriceCents": 1090 }], "comment": "..." }` (sales rep). BFF-composed: VTEX `PATCH /api/quoting/quotes/{id}` with the new item charges while `InReview`, then VTEX `actions/review` (no body) |
| `POST /quotes/{id}/actions/decline` | `declineQuote(id, reason)` | `{ "reason": "..." }` (reason is required by VTEX) |
| `POST /quotes/{id}/actions/retract-to-draft` | `retractQuoteToDraft(id)` | `{}` (buyer asks for another round) |
| `POST /quotes/{id}/actions/convert` | `convertQuoteToCart(id)` | `{}` → returns the cart (buyer accepts; VTEX locks the cart to the negotiated terms) |
| `POST /quotes/{id}/comments` | `addQuoteComment(id, text)` | `{ "text": "..." }` |

All return the updated quote except `convert` (cart). Wrong-state transitions answer `409 CONFLICT`.

### Assisted selling (06)

#### `GET /reps/me/customers` → `listRepCustomers()`
Customers in the rep's Sales Team unit (contracts in its `contractIds` scope).
```json
[{ "organizationId": "170fa1d1-...", "name": "Coastline Supermarkets", "contractId": "49ecab7b-...", "customerClass": "Supermarket", "territory": "Southeast", "openQuotes": 2, "lastOrderAt": "2026-12-10T14:00:00Z" }]
```
#### `POST /session/acting-as` → `startActingAs(organizationId)` (**write**, session only)
Request: `{ "organizationId": "170fa1d1-...", "userId": null }`. Response: `getMe()` shape with `actingAs` set.
#### `DELETE /session/acting-as` → `stopActingAs()` (**write**, session only)

### Approvals, budgets, buying policies (07)

#### `GET /approvals?status=pending` → `listApprovals(query)`
Orders held by a buying policy that the caller can decide.
```json
{ "items": [{ "orderId": "1500123456790-01", "createdAt": "2026-12-12T11:00:00Z", "unitName": "Store 104 - Savannah, GA", "totalCents": 2450000, "reason": "Discount 18% above the 12% limit", "rule": "Discount over limit", "step": 1, "steps": 2, "placedBy": "rep@tidewalk.example" }], "page": 1, "pageSize": 20, "total": 1 }
```
#### `POST /approvals/{orderId}/decision` → `decideApproval(orderId, input)` (**write**)
Request: `{ "decision": "approve", "note": "OK for the store opening" }` (`approve` | `deny`). Response: `{ "orderId": "...", "status": "approved" | "denied" | "pending-next-step" }`.

#### `GET /units/{unitId}/buying-policies` → `listBuyingPolicies(unitId)`
```json
[{ "id": "rule-1", "name": "Discount over limit", "expression": "...", "effect": "sequential-workflow", "approverUnits": ["Coastline HQ", "Tidewalk Sales Admin"], "priority": 1 }]
```
#### `GET /units/{unitId}/budgets` → `listBudgets(unitId)`
```json
[{ "id": "b-1", "name": "Q1 2027 store budget", "amountCents": 5000000, "remainingCents": 3120000, "startDate": "2027-01-01", "endDate": "2027-03-31", "status": "ACTIVE" }]
```

### Quotas for new products (08)

#### `GET /quotas?repId=` → `listQuotas(repId?)`
```json
[{ "repId": "rep-07", "productId": "1101", "productName": "Tidal Wave Slide (new)", "allocated": 600, "used": 240, "remaining": 360 }]
```
#### `POST /quotas/check` → `checkQuota(input)` (read-only)
Request: `{ "repId": "rep-07", "items": [{ "productId": "1101", "quantity": 400 }] }`
```json
{ "ok": false, "violations": [{ "productId": "1101", "requested": 400, "remaining": 360 }] }
```

### Distribution centers (10)

#### `GET /distribution-centers` → `listDistributionCenters()`
```json
[{ "id": "wh-us-east", "name": "New York DC (East)", "dockId": "dock-us-east", "serves": "East", "zipRanges": [["00000", "69999"]] },
 { "id": "wh-us-west", "name": "Colorado DC (West)", "dockId": "dock-us-west", "serves": "West", "zipRanges": [["70000", "99999"]] }]
```
#### `GET /inventory?skuIds=2001,2002` → `getInventory(skuIds)`
```json
[{ "skuId": "2001", "byWarehouse": { "wh-us-east": 420, "wh-us-west": 180 } }]
```

## Open questions for the BFF owner

1. Auth: is `VtexIdclientAutCookie` forwarding OK, or does the BFF issue its own session (cookie/JWT)? The demo login today picks a persona; with a real VTEX ID login the front would forward the real token.
2. Assisted selling: does the BFF use VTEX's call-center/impersonation session, or does it place orders with the rep's token plus the buyer's contract (`X-Acting-As`)?
3. Quotas (08), shopping lists, saved carts: no public VTEX API (see `VTEX_APIS.md`). Will the BFF persist them (e.g. Master Data custom entities) or answer `501`?
4. Cost centers: child org units, or accounting-field values (Custom Fields API)? The seed uses child units named `CC-100 ...`.

## Mismatches with the real BFF

None yet: no BFF code has landed in this repo (checked `origin/main` on 2026-12-15). When it lands, list each difference here (route, field, status) and update `lib/bff/contract.ts`.
