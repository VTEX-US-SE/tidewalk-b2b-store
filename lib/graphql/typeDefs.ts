// GraphQL extensions merged on top of FastStore's VTEX schema (@faststore/api),
// the same composition FastStore core uses: `vtex` extends native types,
// `thirdParty` adds B2B queries and mutations.
//
// Native FastStore operations we rely on (not redefined here):
//   search, product, products, collection, allProducts, allCollections  -> home / PLP / PDP
//   validateCart, validateSession                                        -> FastStore cart & session
//   listUserOrders(pendingMyApproval), userOrder, cancelOrder            -> order history & approvals
//   processOrderAuthorization                                            -> approve / reject held orders
//   userDetails, accountProfile, availableContracts, isOrganizationMember
//   listUserQuotes (overridden: scoped to the shopper's organization)
//
// All personal data uses @cacheControl(scope: "private", sMaxAge: 0).

/** Port of the reference store's StoreProduct extension (src/graphql/vtex/typeDefs/product.graphql). */
export const vtexTypeDefs = /* GraphQL */ `
  type Property {
    name: String!
    originalName: String!
    values: [String!]!
  }

  type Image {
    imageId: String!
    imageLabel: String
    imageTag: String!
    imageUrl: String!
    imageText: String!
  }

  type CommertialOffer {
    Price: Float!
    ListPrice: Float!
    spotPrice: Float!
    PriceWithoutDiscount: Float
    AvailableQuantity: Int!
  }

  type Seller {
    commertialOffer: CommertialOffer!
    sellerId: String!
    sellerName: String!
    sellerDefault: Boolean!
  }

  type ReferenceId {
    Key: String!
    Value: String!
  }

  type Variation {
    name: String!
    values: [String]!
  }

  type Item {
    itemId: String!
    name: String!
    images: [Image!]!
    sellers: [Seller!]!
    referenceId: [ReferenceId]
    ean: String
    variations: [Variation]!
    "Case pack: quantities must be multiples of this."
    unitMultiplier: Float!
  }

  extend type StoreProduct {
    properties: [Property]!
    description: String!
    items: [Item!]!
    referenceId: [ReferenceId]!
    videos: [String]!
  }
`;

export const thirdPartyTypeDefs = /* GraphQL */ `
  scalar JSON

  # ---------------------------------------------------------------- Session & org

  type B2BOrgUnit {
    id: ID!
    name: String!
    "Names from the root unit to this one."
    path: [String!]!
    pathIds: [String!]!
  }

  type B2BContract {
    id: ID!
    name: String
    corporateName: String
    tradeName: String
    email: String
    isActive: Boolean!
    priceTables: [String!]!
    tradePolicy: String
  }

  type B2BSession {
    userId: ID!
    email: String!
    name: String
    contractId: ID
    contract: B2BContract
    orgUnit: B2BOrgUnit
    "Storefront roles (e.g. Buyer, Order Approver, Organizational Unit Admin)."
    roles: [String!]!
    "Sales representative acting on behalf of the buyer."
    isRepresentative: Boolean!
  }

  type B2BOrgUnitChild {
    id: ID!
    name: String!
    isActive: Boolean
    childrenCount: Int
  }

  type B2BUser {
    id: ID!
    name: String!
    email: String
    phone: String
    username: String
    roles: [String!]!
    orgUnitId: String
  }

  type B2BUsersPage {
    items: [B2BUser!]!
    total: Int!
  }

  type B2BRole {
    id: Int!
    name: String!
    isCustom: Boolean!
  }

  type B2BAddress {
    id: ID!
    name: String!
    types: [String!]!
    isActive: Boolean!
    isDefault: Boolean!
    street: String
    number: String
    unit: String
    neighborhood: String
    city: String
    state: String
    postalCode: String
    country: String
  }

  type B2BBudget {
    id: ID!
    name: String!
    description: String
    startDate: String
    endDate: String
    amountCents: Int!
    usedCents: Int!
    remainingCents: Int!
  }

  type B2BBuyingPolicy {
    id: ID!
    name: String!
    description: String
    criteria: String
    actionType: String
    actionLabel: String
  }

  type B2BAccountingValue {
    id: ID!
    value: String!
    description: String
    isDefault: Boolean!
  }

  type B2BAccountingField {
    id: ID!
    name: String!
    level: String!
    required: Boolean!
    enabled: Boolean!
    values: [B2BAccountingValue!]!
  }

  type B2BOrderStats {
    "Orders still in progress (payment, approval, handling)."
    open: Int!
    "Orders held by a buying policy, waiting for approval."
    pendingApproval: Int!
  }

  type B2BPriceTier {
    minQuantity: Int!
    unitPriceCents: Int!
  }

  type B2BSkuPriceTiers {
    skuId: ID!
    priceTable: String
    tiers: [B2BPriceTier!]!
  }

  # ---------------------------------------------------------------- Cart & checkout

  type B2BCartItem {
    index: Int!
    skuId: ID!
    productId: String
    name: String!
    skuName: String
    refId: String
    seller: String!
    quantity: Int!
    unitPriceCents: Int!
    listPriceCents: Int!
    totalCents: Int!
    unitMultiplier: Float!
    imageUrl: String
    detailUrl: String
    availability: String
  }

  type B2BCart {
    orderFormId: ID!
    items: [B2BCartItem!]!
    itemCount: Int!
    totalQuantity: Int!
    subtotalCents: Int!
    discountsCents: Int!
    shippingCents: Int!
    totalCents: Int!
    messages: [String!]!
    "Standard VTEX hosted checkout for this cart (null when empty)."
    checkoutUrl: String
  }

  input B2BCartItemInput {
    skuId: ID!
    quantity: Int!
    seller: String = "1"
  }

  input B2BCartItemUpdateInput {
    "Item index in the cart (B2BCartItem.index)."
    index: Int!
    "0 removes the item."
    quantity: Int!
  }

  type B2BQuickOrderLineError {
    line: Int!
    sku: String
    message: String!
  }

  type B2BQuickOrderResult {
    cart: B2BCart
    added: Int!
    errors: [B2BQuickOrderLineError!]!
  }

  type B2BCheckoutHandoff {
    orderFormId: ID!
    checkoutUrl: String!
  }

  # ---------------------------------------------------------------- Quotes

  type B2BQuoteSummary {
    id: ID!
    label: String
    status: String!
    createdAt: String!
    expiresAt: String
    lastUpdate: String
    totalCents: Int!
    totalQuantity: Int!
  }

  type B2BQuotePage {
    items: [B2BQuoteSummary!]!
    total: Int!
    page: Int!
    pageSize: Int!
  }

  type B2BQuoteItem {
    skuId: ID!
    productId: String
    name: String
    seller: String!
    quantity: Int!
    listUnitPriceCents: Int!
    unitPriceCents: Int!
    totalCents: Int!
    discountPct: Float!
  }

  type B2BQuoteComment {
    id: ID!
    content: String!
    createdAt: String!
    "Customer (buyer side) or Admin (sales side)."
    authorType: String!
    mine: Boolean!
  }

  type B2BQuote {
    id: ID!
    label: String
    "Draft, Requested, InReview, Reviewed, Declined, Expired, ConvertedToCart"
    status: String!
    description: String
    createdAt: String!
    expiresAt: String
    lastUpdate: String
    requestedAt: String
    reviewedAt: String
    declineReason: String
    cartId: String
    totalCents: Int!
    totalQuantity: Int!
    items: [B2BQuoteItem!]!
    warnings: [String!]!
    isCreator: Boolean!
    canEdit: Boolean!
    canSubmit: Boolean!
    canRetract: Boolean!
    canDecline: Boolean!
    canConvert: Boolean!
    comments: [B2BQuoteComment!]!
  }

  input B2BQuoteItemInput {
    skuId: ID!
    quantity: Int!
    seller: String = "1"
  }

  # ---------------------------------------------------------------- Saved carts

  enum B2BSavedCartVisibility {
    private
    organization
  }

  enum B2BRestoreMode {
    "Add saved items to the current cart."
    MERGE
    "Empty the current cart first."
    REPLACE
  }

  type B2BSavedCartItem {
    skuId: ID!
    seller: String!
    quantity: Int!
    productId: String
    name: String
  }

  type B2BSavedCart {
    id: ID!
    name: String!
    visibility: B2BSavedCartVisibility!
    isOwner: Boolean!
    ownerEmail: String
    items: [B2BSavedCartItem!]!
    itemCount: Int!
    totalQuantity: Int!
    createdAt: String!
    updatedAt: String!
  }

  input B2BSavedCartItemInput {
    skuId: ID!
    quantity: Int!
    seller: String = "1"
    productId: String
    name: String
  }

  # ---------------------------------------------------------------- Search helpers

  type B2BCategory {
    id: ID!
    name: String!
    url: String!
    "Path relative to the store, usable as a PLP route (e.g. /footwear/sandals)."
    slug: String!
    children: [B2BCategory!]!
  }

  type B2BSearchTerm {
    term: String!
    count: Int
  }

  enum B2BCrossSellingKind {
    whoboughtalsobought
    whosawalsobought
    whosawalsosaw
    accessories
    similars
    suggestions
  }

  # ---------------------------------------------------------------- Request to buy (prospects)

  "Data a buyer organization submits to register as a prospect (https://developers.vtex.com/docs/guides/b2b-prospect-management)."
  input ProspectInput {
    corporateName: String!
    tradeName: String
    "Tax ID (EIN), e.g. 12-3456789."
    document: String!
    firstName: String!
    lastName: String!
    email: String!
    phone: String
    street: String!
    number: String!
    complement: String
    city: String!
    "Two-letter US state code."
    state: String!
    "Five-digit US ZIP code."
    postalCode: String!
  }

  type RegisterProspectResult {
    "True when the prospect contract (CL, prospectWorkflow PENDING) was created."
    success: Boolean!
    contractId: String
    """
    VALIDATION, ALREADY_REGISTERED, NOT_AUTHORIZED (the store's app key lacks a
    VTEX permission) or CONTRACT_FAILED when success is false.
    ADDRESS_FAILED or ORGANIZATION_UNIT_FAILED when the contract exists but a
    follow-up record could not be created (the sales team completes it before approval).
    """
    errorCode: String
    invalidFields: [String!]
  }

  # ---------------------------------------------------------------- Root

  type Query {
    b2bSession: B2BSession @cacheControl(scope: "private", sMaxAge: 0)
    b2bOrgUnitChildren(orgUnitId: ID): [B2BOrgUnitChild!]! @cacheControl(scope: "private", sMaxAge: 0)
    b2bUsers(search: String, page: Int): B2BUsersPage! @cacheControl(scope: "private", sMaxAge: 0)
    b2bRoles: [B2BRole!]! @cacheControl(scope: "private", sMaxAge: 0)
    b2bAddresses(search: String): [B2BAddress!]! @cacheControl(scope: "private", sMaxAge: 0)
    b2bBudgets: [B2BBudget!]! @cacheControl(scope: "private", sMaxAge: 0)
    b2bBuyingPolicies: [B2BBuyingPolicy!]! @cacheControl(scope: "private", sMaxAge: 0)
    b2bAccountingFields: [B2BAccountingField!]! @cacheControl(scope: "private", sMaxAge: 0)
    b2bOrderStats: B2BOrderStats! @cacheControl(scope: "private", sMaxAge: 0)
    "Contract volume tiers (fixed prices with minQuantity) for the shopper's price table."
    priceTiers(skuIds: [ID!]!): [B2BSkuPriceTiers!]! @cacheControl(scope: "private", sMaxAge: 0)

    cart: B2BCart @cacheControl(scope: "private", sMaxAge: 0)

    quotes(status: [String!], page: Int, pageSize: Int, label: String): B2BQuotePage! @cacheControl(scope: "private", sMaxAge: 0)
    quote(id: ID!): B2BQuote @cacheControl(scope: "private", sMaxAge: 0)

    savedCarts: [B2BSavedCart!]! @cacheControl(scope: "private", sMaxAge: 0)
    savedCart(id: ID!): B2BSavedCart @cacheControl(scope: "private", sMaxAge: 0)

    categoryTree(levels: Int = 3): [B2BCategory!]! @cacheControl(scope: "public", sMaxAge: 300, staleWhileRevalidate: 3600)
    topSearches: [B2BSearchTerm!]! @cacheControl(scope: "public", sMaxAge: 300, staleWhileRevalidate: 3600)
    autocomplete(term: String!): [B2BSearchTerm!]! @cacheControl(scope: "public", sMaxAge: 60)
    "Product ids to load with the native products(productIds) query."
    crossSellingProductIds(productId: ID!, kind: B2BCrossSellingKind = whoboughtalsobought): [ID!]! @cacheControl(scope: "public", sMaxAge: 300)
  }

  type Mutation {
    cartAddItems(items: [B2BCartItemInput!]!): B2BCart!
    cartUpdateItems(items: [B2BCartItemUpdateInput!]!): B2BCart!
    cartClear: B2BCart!
    "Paste or upload 'SKU reference, quantity' lines; adds every valid line to the cart."
    quickOrder(text: String!): B2BQuickOrderResult!
    "Cart hand-off to the standard hosted checkout on myvtex.com."
    checkoutHandoff: B2BCheckoutHandoff!

    requestQuoteFromCart(label: String!, description: String, submit: Boolean = true): B2BQuote!
    createQuote(label: String!, items: [B2BQuoteItemInput!]!): B2BQuote!
    updateQuote(id: ID!, label: String, items: [B2BQuoteItemInput!]): B2BQuote!
    submitQuote(id: ID!): B2BQuote!
    retractQuote(id: ID!): B2BQuote!
    declineQuote(id: ID!, reason: String!): B2BQuote!
    addQuoteComment(id: ID!, content: String!): B2BQuoteComment!
    "Converts an agreed quote into a locked cart and returns the hosted checkout URL."
    convertQuoteToCart(id: ID!): B2BCheckoutHandoff!

    createSavedCart(name: String!, visibility: B2BSavedCartVisibility = private, fromCurrentCart: Boolean = true, items: [B2BSavedCartItemInput!]): B2BSavedCart!
    updateSavedCart(id: ID!, name: String, visibility: B2BSavedCartVisibility, items: [B2BSavedCartItemInput!]): B2BSavedCart!
    deleteSavedCart(id: ID!): Boolean!
    restoreSavedCart(id: ID!, mode: B2BRestoreMode = MERGE): B2BCart!

    "Request to buy: a company applies to become a buyer organization. Public."
    registerProspect(input: ProspectInput!): RegisterProspectResult!
  }
`;
