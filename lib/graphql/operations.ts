// Ready-to-use GraphQL operations for the layout. Safe to import from both
// Server Components (with `executeGraphQL`) and Client Components (with `gql`).
// Every document here is validated against the schema in operations.test.ts.
//
// Money: B2B fields ending in `Cents` are integer cents. FastStore native
// fields (offers.price, lowPrice...) are decimal currency units.

const PRODUCT_CARD = /* GraphQL */ `
  fragment ProductCard on StoreProduct {
    id: productID
    sku
    slug
    name
    brand { name }
    unitMultiplier
    image(limit: 2) { url alternateName }
    offers {
      lowPrice
      highPrice
      offers { price listPrice availability quantity seller { identifier } }
    }
    isVariantOf { productGroupID name }
  }
`;

// ---------------------------------------------------------------- Home / navigation

/** Header menu + home content. Public, cacheable. */
export const HOME_QUERY = /* GraphQL */ `
  ${PRODUCT_CARD}
  query Home($first: Int = 8) {
    categoryTree(levels: 2) { id name slug children { id name slug } }
    topSearches { term }
    featured: search(first: $first, sort: orders_desc) {
      products { edges { node { ...ProductCard } } }
    }
  }
`;

export const AUTOCOMPLETE_QUERY = /* GraphQL */ `
  ${PRODUCT_CARD}
  query Autocomplete($term: String!) {
    autocomplete(term: $term) { term }
    search(first: 5, term: $term) { products { edges { node { ...ProductCard } } } }
  }
`;

// ---------------------------------------------------------------- PLP

/**
 * Category / search / brand listing.
 * Category pages: selectedFacets [{ key: "category-1", value: "women" }, { key: "category-2", value: "dresses" }]
 * Full text: term. Paging: `after` = String(page * first - 1) (FastStore cursor convention).
 */
export const PLP_QUERY = /* GraphQL */ `
  ${PRODUCT_CARD}
  query PLP($first: Int!, $after: String, $sort: StoreSort, $term: String, $selectedFacets: [IStoreSelectedFacet!]) {
    search(first: $first, after: $after, sort: $sort, term: $term, selectedFacets: $selectedFacets) {
      products {
        pageInfo { totalCount hasNextPage }
        edges { cursor node { ...ProductCard } }
      }
      facets {
        __typename
        ... on StoreFacetBoolean { key label values { value label selected quantity } }
        ... on StoreFacetRange { key label min { selected absolute } max { selected absolute } }
      }
      metadata { isTermMisspelled logicalOperator }
    }
  }
`;

// ---------------------------------------------------------------- PDP

/** Product page. `items` (SKU matrix, case pack, stock per seller) comes from the B2B extension. */
export const PDP_QUERY = /* GraphQL */ `
  query PDP($slug: String!) {
    product(locator: [{ key: "slug", value: $slug }]) {
      id: productID
      sku
      slug
      name
      gtin
      description
      brand { name }
      unitMultiplier
      breadcrumbList { itemListElement { name item position } }
      image { url alternateName }
      seo { title description canonical }
      offers { lowPrice highPrice offers { price listPrice availability quantity seller { identifier } } }
      isVariantOf { productGroupID name skuVariants { activeVariations slugsMap availableVariations } }
      properties { name values }
      referenceId { Key Value }
      items {
        itemId
        name
        ean
        unitMultiplier
        referenceId { Key Value }
        variations { name values }
        images { imageUrl imageText }
        sellers { sellerId sellerName sellerDefault commertialOffer { Price ListPrice AvailableQuantity } }
      }
    }
  }
`;

/** Contract volume pricing for the logged-in buyer (call after PDP loads). */
export const PRICE_TIERS_QUERY = /* GraphQL */ `
  query PriceTiers($skuIds: [ID!]!) {
    priceTiers(skuIds: $skuIds) { skuId priceTable tiers { minQuantity unitPriceCents } }
  }
`;

export const RELATED_PRODUCTS_QUERY = /* GraphQL */ `
  ${PRODUCT_CARD}
  query Related($productIds: [String!]!) {
    products(productIds: $productIds) { ...ProductCard }
  }
`;

export const CROSS_SELLING_QUERY = /* GraphQL */ `
  query CrossSelling($productId: ID!, $kind: B2BCrossSellingKind) {
    crossSellingProductIds(productId: $productId, kind: $kind)
  }
`;

// ---------------------------------------------------------------- Session / account

const SESSION_FIELDS = /* GraphQL */ `
  fragment SessionFields on B2BSession {
    userId
    email
    name
    isRepresentative
    roles
    contractId
    contract { id name corporateName priceTables }
    orgUnit { id name path }
  }
`;

/** Header account menu. Returns an Unauthorized (401) error when logged out. */
export const SESSION_QUERY = /* GraphQL */ `
  ${SESSION_FIELDS}
  query Session {
    b2bSession { ...SessionFields }
  }
`;

export const DASHBOARD_QUERY = /* GraphQL */ `
  ${SESSION_FIELDS}
  query Dashboard {
    b2bSession { ...SessionFields }
    b2bOrderStats { open pendingApproval }
    b2bBudgets { id name amountCents usedCents remainingCents endDate }
    quotes(pageSize: 5) { total items { id label status totalCents lastUpdate } }
  }
`;

export const ORGANIZATION_QUERY = /* GraphQL */ `
  query Organization($search: String, $page: Int) {
    b2bUsers(search: $search, page: $page) { total items { id name email username roles } }
    b2bRoles { id name }
    b2bOrgUnitChildren { id name childrenCount }
    b2bAddresses { id name types isDefault street number city state postalCode country }
    b2bBuyingPolicies { id name description actionType }
  }
`;

/** Native FastStore order history (pendingMyApproval: true for the approver inbox). */
export const ORDERS_QUERY = /* GraphQL */ `
  query Orders($page: Int, $perPage: Int, $pendingMyApproval: Boolean) {
    listUserOrders(page: $page, perPage: $perPage, pendingMyApproval: $pendingMyApproval) {
      list {
        orderId creationDate clientName status statusDescription totalValue currencyCode ShippingEstimatedDate
        items { id productId refId description quantity price sellingPrice seller }
        customFields { type value }
      }
      paging { total pages currentPage perPage }
    }
  }
`;

// ---------------------------------------------------------------- Cart & checkout

const CART_FIELDS = /* GraphQL */ `
  fragment CartFields on B2BCart {
    orderFormId
    itemCount
    totalQuantity
    subtotalCents
    discountsCents
    shippingCents
    totalCents
    messages
    checkoutUrl
    items {
      index skuId productId name skuName refId seller quantity
      unitPriceCents listPriceCents totalCents unitMultiplier imageUrl detailUrl availability
    }
  }
`;

export const CART_QUERY = /* GraphQL */ `
  ${CART_FIELDS}
  query Cart { cart { ...CartFields } }
`;

export const CART_ADD_MUTATION = /* GraphQL */ `
  ${CART_FIELDS}
  mutation CartAdd($items: [B2BCartItemInput!]!) { cartAddItems(items: $items) { ...CartFields } }
`;

/** quantity 0 removes the line. */
export const CART_UPDATE_MUTATION = /* GraphQL */ `
  ${CART_FIELDS}
  mutation CartUpdate($items: [B2BCartItemUpdateInput!]!) { cartUpdateItems(items: $items) { ...CartFields } }
`;

export const CART_CLEAR_MUTATION = /* GraphQL */ `
  ${CART_FIELDS}
  mutation CartClear { cartClear { ...CartFields } }
`;

/** Paste "SKU or RefId, quantity" lines (CSV/TSV/space separated). */
export const QUICK_ORDER_MUTATION = /* GraphQL */ `
  ${CART_FIELDS}
  mutation QuickOrder($text: String!) {
    quickOrder(text: $text) { added errors { line sku message } cart { ...CartFields } }
  }
`;

/** Prefer a plain link to /api/checkout; use this when you need the URL in JS. */
export const CHECKOUT_HANDOFF_MUTATION = /* GraphQL */ `
  mutation CheckoutHandoff { checkoutHandoff { orderFormId checkoutUrl } }
`;

// ---------------------------------------------------------------- Quotes

const QUOTE_FIELDS = /* GraphQL */ `
  fragment QuoteFields on B2BQuote {
    id label status description createdAt expiresAt lastUpdate declineReason
    totalCents totalQuantity warnings
    isCreator canEdit canSubmit canRetract canDecline canConvert
    items { skuId productId name seller quantity listUnitPriceCents unitPriceCents totalCents discountPct }
    comments { id content createdAt authorType mine }
  }
`;

/** status: Draft, Requested, InReview, Reviewed, Declined, Expired, ConvertedToCart */
export const QUOTES_QUERY = /* GraphQL */ `
  query Quotes($status: [String!], $page: Int, $pageSize: Int, $label: String) {
    quotes(status: $status, page: $page, pageSize: $pageSize, label: $label) {
      total page pageSize
      items { id label status createdAt expiresAt lastUpdate totalCents totalQuantity }
    }
  }
`;

export const QUOTE_QUERY = /* GraphQL */ `
  ${QUOTE_FIELDS}
  query Quote($id: ID!) { quote(id: $id) { ...QuoteFields } }
`;

export const REQUEST_QUOTE_FROM_CART_MUTATION = /* GraphQL */ `
  ${QUOTE_FIELDS}
  mutation RequestQuote($label: String!, $description: String, $submit: Boolean) {
    requestQuoteFromCart(label: $label, description: $description, submit: $submit) { ...QuoteFields }
  }
`;

export const CREATE_QUOTE_MUTATION = /* GraphQL */ `
  ${QUOTE_FIELDS}
  mutation CreateQuote($label: String!, $items: [B2BQuoteItemInput!]!) { createQuote(label: $label, items: $items) { ...QuoteFields } }
`;

export const UPDATE_QUOTE_MUTATION = /* GraphQL */ `
  ${QUOTE_FIELDS}
  mutation UpdateQuote($id: ID!, $label: String, $items: [B2BQuoteItemInput!]) { updateQuote(id: $id, label: $label, items: $items) { ...QuoteFields } }
`;

export const SUBMIT_QUOTE_MUTATION = /* GraphQL */ `
  ${QUOTE_FIELDS}
  mutation SubmitQuote($id: ID!) { submitQuote(id: $id) { ...QuoteFields } }
`;

export const RETRACT_QUOTE_MUTATION = /* GraphQL */ `
  ${QUOTE_FIELDS}
  mutation RetractQuote($id: ID!) { retractQuote(id: $id) { ...QuoteFields } }
`;

export const DECLINE_QUOTE_MUTATION = /* GraphQL */ `
  ${QUOTE_FIELDS}
  mutation DeclineQuote($id: ID!, $reason: String!) { declineQuote(id: $id, reason: $reason) { ...QuoteFields } }
`;

export const ADD_QUOTE_COMMENT_MUTATION = /* GraphQL */ `
  mutation AddQuoteComment($id: ID!, $content: String!) {
    addQuoteComment(id: $id, content: $content) { id content createdAt authorType mine }
  }
`;

/** Returns the hosted checkout URL for the locked quote cart: redirect the browser to it. */
export const CONVERT_QUOTE_MUTATION = /* GraphQL */ `
  mutation ConvertQuote($id: ID!) { convertQuoteToCart(id: $id) { orderFormId checkoutUrl } }
`;

// ---------------------------------------------------------------- Saved carts

const SAVED_CART_FIELDS = /* GraphQL */ `
  fragment SavedCartFields on B2BSavedCart {
    id name visibility isOwner ownerEmail itemCount totalQuantity createdAt updatedAt
    items { skuId seller quantity productId name }
  }
`;

/** Note: Master Data search lags ~5-20 s; merge mutation results into the list client-side. */
export const SAVED_CARTS_QUERY = /* GraphQL */ `
  ${SAVED_CART_FIELDS}
  query SavedCarts { savedCarts { ...SavedCartFields } }
`;

export const SAVED_CART_QUERY = /* GraphQL */ `
  ${SAVED_CART_FIELDS}
  query SavedCart($id: ID!) { savedCart(id: $id) { ...SavedCartFields } }
`;

export const CREATE_SAVED_CART_MUTATION = /* GraphQL */ `
  ${SAVED_CART_FIELDS}
  mutation CreateSavedCart($name: String!, $visibility: B2BSavedCartVisibility, $fromCurrentCart: Boolean, $items: [B2BSavedCartItemInput!]) {
    createSavedCart(name: $name, visibility: $visibility, fromCurrentCart: $fromCurrentCart, items: $items) { ...SavedCartFields }
  }
`;

export const UPDATE_SAVED_CART_MUTATION = /* GraphQL */ `
  ${SAVED_CART_FIELDS}
  mutation UpdateSavedCart($id: ID!, $name: String, $visibility: B2BSavedCartVisibility, $items: [B2BSavedCartItemInput!]) {
    updateSavedCart(id: $id, name: $name, visibility: $visibility, items: $items) { ...SavedCartFields }
  }
`;

export const DELETE_SAVED_CART_MUTATION = /* GraphQL */ `
  mutation DeleteSavedCart($id: ID!) { deleteSavedCart(id: $id) }
`;

export const RESTORE_SAVED_CART_MUTATION = /* GraphQL */ `
  ${CART_FIELDS}
  mutation RestoreSavedCart($id: ID!, $mode: B2BRestoreMode) { restoreSavedCart(id: $id, mode: $mode) { ...CartFields } }
`;

// ---------------------------------------------------------------- Request to buy

export const REGISTER_PROSPECT_MUTATION = /* GraphQL */ `
  mutation RegisterProspect($input: ProspectInput!) {
    registerProspect(input: $input) { success contractId errorCode invalidFields }
  }
`;

// ---------------------------------------------------------------- Result types (B2B extensions)

export type {
  B2BCart,
  B2BQuote,
  B2BQuoteComment,
  B2BQuoteSummary,
  B2BSavedCart,
} from "@/lib/vtex/mappers";
