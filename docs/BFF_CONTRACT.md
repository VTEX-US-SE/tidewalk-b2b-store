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

## Who the users are (seglobal4, checked 2026-12-15)

Users are real VTEX storefront users created in the seglobal4 admin; the front has no personas. Read-only check (Organization Units users + Storefront Roles + `shopper` entity):

| Login | Unit (path) | Unit type | Storefront roles | Kind |
|---|---|---|---|---|
| `russellgrant` | Coastline Supermarkets | Buyer Org (root) | Organizational Unit Admin, Order Approver, Buyer, Buyer Organization Manager | buyer (org admin, approver) |
| `meganwhitfield` | Coastline Supermarkets / Headquarters / CC-200 Seasonal - Summer | Buyer Org | Buyer | buyer (cost center) |
| `tashamonroe` | Coastline Supermarkets / Store 104 - Savannah, GA | Buyer Org | Buyer | buyer (store) |
| `aikotanaka` | Tidewalk Store - Pacific Steps | Buyer Org (root) | Organizational Unit Admin, Order Approver, Buyer, Buyer Organization Manager | buyer (franchise org admin) |
| `luisortega` | Tidewalk Store - Pacific Steps / Tidewalk #0418 - Santa Monica, CA | Buyer Org | Buyer | buyer (store) |
| `hannahbrooks` | Tidewalk Store - Pacific Steps / Tidewalk #0405 - San Diego, CA | Buyer Org | Buyer | buyer (store) |
| `benwhitaker` | Sales Territory - Mountain & Pacific | Sales Team | Buyer, Contract Manager | sales rep |
| `carlosmedina` | Sales Territory - Southeast | Sales Team | Buyer, Contract Manager | sales rep |

What this means for the contract:
- **Logins are usernames** (`russellgrant`), not emails; sign-in takes `login`.
- **Reps are not recognizable by role** (they hold Buyer + Contract Manager). `Me.kind` tells: `"sales-rep"` when the user's unit `type` is `Sales Team`.
- A user's unit can be the organization root, a store, or a **cost center unit** (`CC-200 ...` under Headquarters); `Me.organization` is always the root, `Me.orgUnit` the user's own unit, `Me.costCenter` set when that unit is a cost center.
- `GET /api/organization-units/v1/users/{userId}/scopes` returns `[]` for all of them: contract and addresses come from the organization's unit scopes, which the BFF resolves walking up the tree.

## Auth

| Step | Call | Notes |
|---|---|---|
| Sign in | `POST /auth/login` → `signIn({ login, password })` → `{ "token": "<VTEX ID token>", "expiresAt": "2026-12-16T04:00:00Z" }` | No token header. `login` is the VTEX username or email. `401 UNAUTHENTICATED` on bad credentials. The front stores `token` in an httpOnly cookie and never shows it. |
| Every call | header `VtexIdclientAutCookie: <token>` | `401` from any endpoint = signed out. |
| Session | `GET /me` → `getMe()` | Shape below. |
| Act as customer (reps) | `POST /session/acting-as`, then header `X-Acting-As: <organizationId>` | See Assisted selling. |
| Sign out | `POST /auth/logout` → `signOut()` | Front also deletes its cookie. |

## Endpoints

### Identity and organization (capability 01)

#### `GET /me` → `getMe()`
The session: user, organization, unit, cost center, contract, price table, roles/permissions, sales rep, acting-as.
```json
{
  "user": { "id": "827fff06-...", "login": "meganwhitfield", "name": "Megan Whitfield", "email": "megan@coastline.example", "title": "Buyer", "phone": null },
  "roles": ["Buyer"],
  "resources": ["PlaceOrders", "ViewQuotes"],
  "kind": "buyer",
  "orgUnit": { "id": "4b1e...", "name": "CC-200 Seasonal - Summer", "parentId": "3d8a75c9-...", "type": "Buyer Org", "kind": "CostCenter", "path": ["Coastline Supermarkets", "Headquarters", "CC-200 Seasonal - Summer"] },
  "costCenter": { "id": "4b1e...", "code": "CC-200", "name": "Seasonal - Summer" },
  "organization": { "id": "170fa1d1-...", "name": "Coastline Supermarkets" },
  "contractId": "49ecab7b-...",
  "priceTable": "tw-supermarkets",
  "tradePolicy": "1",
  "salesRep": { "id": "2548c102-...", "name": "Carlos Medina", "email": "carlos@tidewalk.example", "phone": "+1 843 555 0100" },
  "salesTeam": null,
  "actingAs": null
}
```
For a sales rep: `"kind": "sales-rep"`, `orgUnit.type` `"Sales Team"`, `salesTeam: { "id", "name": "Sales Territory - Southeast" }`, and `organization`, `contractId`, `priceTable` are `null` until `actingAs` is set, then they describe the customer.

#### `GET /organizations/{orgId}` → `getOrganization(orgId)`
The buyer organization (root unit) with its unit tree, unit details and the assigned rep.
```json
{
  "id": "170fa1d1-...", "name": "Coastline Supermarkets", "contractId": "49ecab7b-...",
  "customerClass": "Supermarket", "region": "East", "distributionCenterId": "wh-us-east",
  "salesRep": { "id": "2548c102-...", "name": "Carlos Medina", "email": "carlos@tidewalk.example", "phone": "+1 843 555 0100" },
  "units": [
    { "id": "3d8a75c9-...", "name": "Headquarters", "parentId": "170fa1d1-...", "type": "Buyer Org", "kind": "HQ", "path": ["Coastline Supermarkets", "Headquarters"],
      "address": { "id": "e34afa21-...", "name": "HQ", "street": "400 Harbor Dr", "city": "Charleston", "state": "SC", "zip": "29401", "country": "USA" },
      "costCenters": [{ "id": "cc-100-id", "code": "CC-100", "name": "Merchandising" }], "approvalLimitCents": 2500000, "discountLimitPct": 12 },
    { "id": "180fcb8a-...", "name": "Store 121 - Myrtle Beach, SC", "parentId": "170fa1d1-...", "type": "Buyer Org", "kind": "Store", "path": ["Coastline Supermarkets", "Store 121 - Myrtle Beach, SC"],
      "address": null, "costCenters": [], "approvalLimitCents": null, "discountLimitPct": 12 }
  ]
}
```
`approvalLimitCents` / `discountLimitPct` are read from the unit's buying-policy rules; `null` when there is none.

#### `GET /units/{unitId}/users` → `listUnitUsers(unitId)`
Users of the unit and its descendants.
```json
[{ "id": "827fff06-...", "login": "meganwhitfield", "name": "Megan Whitfield", "email": "megan@coastline.example", "roles": ["Buyer"], "unitId": "4b1e..." }]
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

#### `GET /products?q=&category=&page=&pageSize=` → `searchProducts(query)` (optional)
The front reads products from seglobal4's **public Intelligent Search** directly; implement this (and `getProduct`) only if the BFF scopes search by contract. Search scoped by the caller's contract (trade policy, price table, collections). Prices are the caller's prices.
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
{ "id": "of-abc", "items": [{ "itemId": "A1B2C3", "skuId": "2001", "productId": "1001", "name": "Harbor Slide Navy US W 7", "quantity": 96, "unitPriceCents": 1190, "listUnitPriceCents": 1890, "totalCents": 114240 }], "subtotalCents": 114240, "discountCents": 0, "totalCents": 114240 }
```
#### `POST /cart/items` → `addToCart(items)` (**write**)
Request: `{ "items": [{ "skuId": "2001", "quantity": 48 }] }`. Response: the cart.
#### `PATCH /cart/items/{itemId}` → `updateCartItem({ itemId, quantity })` (**write**)
Request: `{ "quantity": 96 }`; `0` removes the line. `itemId` is the cart line's `itemId` (orderForm item `uniqueId`). VTEX: `POST /api/checkout/pub/orderForm/{orderFormId}/items/update` with `{ "orderItems": [{ "index": <line index>, "quantity": 96 }] }`. Response: the cart.
#### `DELETE /cart/items/{itemId}` → `removeCartItem(itemId)` (**write**)
Same as `updateCartItem` with quantity `0`. Response: the cart.
#### `DELETE /cart/items` → `clearCart()` (**write**)
VTEX: `POST /api/checkout/pub/orderForm/{orderFormId}/items/removeAll`. Response: the empty cart.

#### `POST /quick-order/resolve` → `resolveQuickOrder(input)` (read-only)
Turns pasted text, CSV rows or SKU codes into cart lines; nothing is added.
Request: `{ "text": "HS-NV-7, 48\nHS-NV-8, 24" }` or `{ "rows": [{ "code": "HS-NV-7", "quantity": 48 }] }`
```json
{ "lines": [{ "code": "HS-NV-7", "skuId": "2001", "name": "Harbor Slide Navy US W 7", "quantity": 48, "unitPriceCents": 1190 }], "errors": [{ "line": 2, "code": "HS-NV-8", "reason": "NOT_IN_CONTRACT" }] }
```

#### `GET /saved-carts` → `listSavedCarts()` · `POST /saved-carts` → `saveCart(name)` (**write**)
Request: `{ "name": "Weekly top-up" }` (saves the current cart).
```json
[{ "id": "sc1", "name": "Weekly top-up", "createdAt": "2026-12-01T09:00:00Z", "ownerId": "827fff06-...", "items": [{ "skuId": "2001", "quantity": 48 }] }]
```

### Orders (04, 09)

#### `POST /orders` → `placeOrder(input)` (**write**)
Request: `{ "addressId": "9a24839b-...", "costCenterId": "cc-100", "paymentMethod": "promissoryPaymentGroup", "poNumber": "PO-7781", "quoteId": null }`
Response: `{ "orderId": "1500123456789-01", "status": "waiting-for-authorization" }` (or `"ready-for-handling"` when no buying policy holds it).

#### `POST /orders/{orderId}/reorder` → `reorder(orderId)` (**write**)
Copies the order's lines into the current cart. Response: the cart.

#### `GET /orders?page=&pageSize=&status=&unitId=` → `listOrders(query)`
```json
{ "items": [{ "id": "1500123456789-01", "createdAt": "2026-12-10T14:00:00Z", "status": "invoiced", "statusLabel": "Invoiced", "totalCents": 114240, "organizationId": "170fa1d1-...", "organizationName": "Coastline Supermarkets", "unitId": "180fcb8a-...", "unitName": "Store 121 - Myrtle Beach, SC", "placedBy": "megan@coastline.example", "placedByRep": null, "warehouseId": "wh-us-east", "quoteId": null }], "page": 1, "pageSize": 20, "total": 3 }
```

#### `GET /orders/{orderId}` → `getOrder(orderId)`
```json
{
  "id": "1500123456789-01", "createdAt": "2026-12-10T14:00:00Z", "status": "invoiced", "statusLabel": "Invoiced",
  "organizationId": "170fa1d1-...", "organizationName": "Coastline Supermarkets",
  "unitId": "180fcb8a-...", "unitName": "Store 121 - Myrtle Beach, SC",
  "costCenter": { "id": "cc-100-id", "code": "CC-100", "name": "Merchandising" },
  "placedBy": "megan@coastline.example", "placedByRep": null, "quoteId": null,
  "items": [{ "skuId": "2001", "productId": "1001", "name": "Harbor Slide Navy US W 7", "size": "US W 7", "quantity": 96, "listUnitPriceCents": 1890, "unitPriceCents": 1190, "discountPct": 0, "tierMinQuantity": 48, "totalCents": 114240 }],
  "totals": { "subtotalCents": 114240, "discountCents": 0, "shippingCents": 0, "totalCents": 114240 },
  "paymentMethod": "promissoryPaymentGroup", "paymentTerm": "Net 30", "poNumber": "PO-7781", "warehouseId": "wh-us-east",
  "history": [{ "at": "2026-12-10T14:00:00Z", "status": "order-created", "note": "Placed" }],
  "packages": [{ "invoiceNumber": "INV-88412", "invoiceUrl": "https://...", "issuedAt": "2026-12-11T09:00:00Z", "courier": "UPS", "trackingNumber": "1Z999", "trackingUrl": "https://..." }],
  "approval": null
}
```
When held: `"status": "waiting-for-authorization"`, `"approval": { "reason": "Discount 18% above the 12% limit", "rule": "Discount over limit", "steps": ["Coastline HQ", "Tidewalk Sales Admin"], "approvedSteps": ["Coastline HQ"], "decidedBy": null, "decidedAt": null }`.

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
  "createdBy": "megan@coastline.example", "organizationId": "170fa1d1-...", "organizationName": "Coastline Supermarkets", "unitId": "180fcb8a-...",
  "itemCount": 1, "cartId": null, "orderId": null,
  "items": [{ "skuId": "2001", "productId": "1001", "name": "Harbor Slide Navy US W 7", "size": "US W 7", "quantity": 480, "listUnitPriceCents": 1890, "quotedUnitPriceCents": 1090 }],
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
[{ "organizationId": "170fa1d1-...", "name": "Coastline Supermarkets", "contractId": "49ecab7b-...", "customerClass": "Supermarket", "region": "East", "territory": "Sales Territory - Southeast",
   "units": [{ "id": "180fcb8a-...", "name": "Store 121 - Myrtle Beach, SC", "parentId": "170fa1d1-...", "type": "Buyer Org", "kind": "Store", "path": ["Coastline Supermarkets", "Store 121 - Myrtle Beach, SC"] }],
   "openQuotes": 2, "pendingApprovals": 1, "lastOrderAt": "2026-12-10T14:00:00Z" }]
```
#### `POST /session/acting-as` → `startActingAs(organizationId)` (**write**, session only)
Request: `{ "organizationId": "170fa1d1-...", "userId": null }`. Response: `getMe()` shape with `actingAs` set.
#### `DELETE /session/acting-as` → `stopActingAs()` (**write**, session only)

### Approvals, budgets, buying policies (07)

#### `GET /approvals?status=pending` → `listApprovals(query)`
Orders held by a buying policy that the caller can decide.
```json
{ "items": [{ "orderId": "1500123456790-01", "createdAt": "2026-12-12T11:00:00Z", "organizationName": "Coastline Supermarkets", "unitName": "Store 104 - Savannah, GA", "totalCents": 2450000, "discountPct": 18, "placedBy": "tashamonroe", "placedByRep": "carlosmedina", "reason": "Discount 18% above the 12% limit", "rule": "Discount over limit", "step": 1, "steps": 2, "approval": { "reason": "Discount 18% above the 12% limit", "rule": "Discount over limit", "steps": ["Coastline HQ", "Tidewalk Sales Admin"], "approvedSteps": [] }, "canDecide": true }], "page": 1, "pageSize": 20, "total": 1 }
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
[{ "repId": "2548c102-...", "repName": "Carlos Medina", "productId": "1101", "productName": "Tidal Wave Slide (new)", "imageUrl": "https://...", "allocated": 600, "used": 240, "remaining": 360 }]
```
#### `POST /quotas/check` → `checkQuota(input)` (read-only)
Request: `{ "repId": "rep-07", "items": [{ "productId": "1101", "quantity": 400 }] }`
```json
{ "ok": false, "violations": [{ "productId": "1101", "requested": 400, "remaining": 360 }] }
```

### Distribution centers (10)

#### `GET /distribution-centers` → `listDistributionCenters()`
```json
[{ "id": "wh-us-east", "name": "New York DC (East)", "city": "New York", "state": "NY", "dockId": "dock-us-east", "serves": "East", "zipRanges": [["00000", "69999"]] },
 { "id": "wh-us-west", "name": "Colorado DC (West)", "city": "Denver", "state": "CO", "dockId": "dock-us-west", "serves": "West", "zipRanges": [["70000", "99999"]] }]
```
#### `GET /inventory?skuIds=2001,2002` → `getInventory(skuIds)`
```json
[{ "skuId": "2001", "byWarehouse": { "wh-us-east": 420, "wh-us-west": 180 } }]
```

## Per page: BFF calls and fields used

Products (tiles, PDP, search) come from seglobal4's public Intelligent Search in every page; the BFF adds the caller's prices, stock and quotas. Every signed-in page also calls `getMe` (header, account bar, permissions).

| Route | BFF calls | Fields the page renders |
|---|---|---|
| `/login` | `signIn` | `token` (cookie only) |
| every page (header, account bar) | `getMe`, `getContract(me.contractId)` | `user.name/title`, `kind`, `roles`, `resources`, `organization.name`, `orgUnit.name/kind`, `costCenter`, `salesRep.name/email/phone`, `salesTeam.name`, `actingAs.name`; contract `corporateName`, `priceTable`, `paymentTerms`, `creditLimitCents` |
| `/` home | `listOrders`, `listQuotes`, `listApprovals`, `listQuotas`, `getPriceForSkus` | dashboard counts; order `id/status/statusLabel/totalCents/createdAt`; quote `id/name/status`; approval `orderId/totalCents/reason`; quota `productName/remaining`; tile prices `unitPriceCents/listUnitPriceCents` |
| `/catalog` | `getPriceForSkus`, `getInventory`, `listShoppingLists` | prices, tier `tierMinQuantity`, stock `byWarehouse`, wishlist membership |
| `/products/[id]` | `getPriceForSkus` (tier rows), `getInventory`, `listReviews`, `listQuotas`, `listShoppingLists`; writes `addToCart`, `setShoppingListItems` | tiers `unitPriceCents` per quantity break, `byWarehouse`, reviews `average/total/items[].author/location/rating/title/text/createdAt`, quota `remaining` |
| `/quick-order` | `resolveQuickOrder`; write `addToCart` | `lines[].code/skuId/name/quantity/unitPriceCents`, `errors[].line/code/reason` |
| `/cart` | `getCart`, `getPriceForSkus`, `checkQuota`, `listAddresses`, `listCostCenters`; writes `updateCartItem`, `removeCartItem`, `clearCart`, `placeOrder`, `saveCart`, `createQuote` | cart lines `itemId/name/quantity/unitPriceCents/listUnitPriceCents/totalCents`, totals, quota `violations`, address and cost center pickers |
| `/lists` | `listShoppingLists`, `listSavedCarts`, `getPriceForSkus`; writes `createShoppingList`, `setShoppingListItems`, `addToCart` | list `id/name/createdAt/items`; saved cart `id/name/createdAt/ownerId/items` |
| `/quotes` | `listQuotes` | `id/name/status/createdAt/expiresAt/createdBy/organizationName/itemCount/requestedDiscountPct/offeredDiscountPct/totalCents/orderId` |
| `/quotes/[id]` | `getQuote`; writes `submitQuote`, `acknowledgeQuote`, `reviseQuote`, `declineQuote`, `retractQuoteToDraft`, `convertQuoteToCart`, `addQuoteComment` | all of `Quote`: `items[].name/size/quantity/listUnitPriceCents/quotedUnitPriceCents`, `comments[]`, `status`, `version` |
| `/approvals` | `listApprovals`, `listBuyingPolicies`; write `decideApproval` | `orderId/createdAt/organizationName/unitName/totalCents/discountPct/placedBy/placedByRep/reason/rule/step/steps/approval.approvedSteps/canDecide` |
| `/assisted` | `listRepCustomers`; writes `startActingAs`, `stopActingAs` | `name/customerClass/region/territory/units/openQuotes/pendingApprovals/lastOrderAt` |
| `/quotas` | `listQuotas` | `repName/productName/imageUrl/allocated/used/remaining` |
| `/orders` | `listOrders` | all of `OrderSummary` |
| `/orders/[id]` | `getOrder`; write `reorder` | `items[]`, `totals`, `history[]`, `packages[].courier/trackingNumber/trackingUrl`, `approval`, `costCenter`, `paymentTerm`, `poNumber`, `warehouseId`, `placedByRep`, `quoteId` |
| `/orders/[id]/invoice` | `getOrder`, `getInvoice` | invoice `number/issuedAt/amountCents/url`; order lines, totals, organization and unit names |
| `/organization` | `getOrganization`, `listUnitUsers`, `listCostCenters`, `listAddresses`, `listRoles`, `getContract`, `listBudgets`, `listBuyingPolicies` | units `name/kind/path/address/costCenters/approvalLimitCents/discountLimitPct`, `salesRep`, users `login/name/email/roles`, roles `name/resources`, contract, budgets `name/amountCents/remainingCents/startDate/endDate`, policies `name/effect/approverUnits` |
| `/distribution` | `listDistributionCenters`, `getOrganization` (region) | `id/name/city/state/serves/zipRanges`, organization `region/distributionCenterId` |

## Open questions for the BFF owner

1. Auth: proposed above (`POST /auth/login` returns the VTEX ID token, forwarded as `VtexIdclientAutCookie`). If the BFF issues its own session instead, tell us the cookie/header.
2. Assisted selling: does the BFF use VTEX's call-center/impersonation session, or does it place orders with the rep's token plus the buyer's contract (`X-Acting-As`)?
3. Quotas (08), shopping lists, saved carts: no public VTEX API (see `VTEX_APIS.md`). Will the BFF persist them (e.g. Master Data custom entities) or answer `501`?
4. Cost centers: the account models them as child units named `CC-100 ...` / `CC-200 ...` (a user can belong to one). The BFF derives `kind: "CostCenter"` and `code` from the name unless accounting fields are added later.
5. Sales rep of an organization: which data links a buyer organization to its rep? Proposal: the customer's contract id in the rep's Sales Team unit `contractIds` scope.

## Mismatches with the real BFF

None yet: no BFF code has landed in this repo (checked `origin/main` on 2026-12-15). When it lands, list each difference here (route, field, status) and update `lib/bff/contract.ts`.
