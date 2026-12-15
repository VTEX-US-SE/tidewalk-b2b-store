// The BFF contract the front end expects. Proposal: see docs/BFF_CONTRACT.md.
// Money is integer USD cents; dates are ISO 8601 strings.

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
}

export type BffErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "UPSTREAM"
  | "NOT_IMPLEMENTED"
  | "NETWORK"
  | "UNKNOWN";

export interface BffErrorBody {
  error: { code: BffErrorCode; message: string; details?: Record<string, unknown> };
}

// ---- Auth

/** POST /auth/login. `login` is the VTEX storefront username (e.g. "russellgrant") or the email. */
export interface SignInInput {
  login: string;
  password: string;
}

/** `token` is the user's VTEX ID token; the front keeps it in an httpOnly cookie and forwards it. */
export interface SignInResult {
  token: string;
  expiresAt: string | null;
}

// ---- Identity and organization (01)

/** VTEX org unit type. Buyer units are "Buyer Org"; rep territories are "Sales Team". */
export type UnitType = "Buyer Org" | "Sales Team";

/** What the unit is in Tidewalk's model, derived by the BFF from the tree (root = Organization). */
export type UnitKind = "Organization" | "HQ" | "Store" | "CostCenter" | "SalesTeam";

export interface UnitRef {
  id: string;
  name: string;
  parentId: string | null;
  type: UnitType | string;
  kind: UnitKind;
  /** Names from the root down, e.g. ["Coastline Supermarkets", "Headquarters", "CC-200 Seasonal - Summer"]. */
  path: string[];
}

export interface PersonRef {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

/**
 * The session. Real users are created in the seglobal4 admin: a buyer belongs to a
 * unit under a buyer organization; a sales rep belongs to a "Sales Team" unit.
 */
export interface Me {
  user: { id: string; login: string; name: string; email: string; title?: string; phone?: string };
  /** Storefront role names from VTEX, e.g. ["Buyer", "Order Approver", "Organizational Unit Admin"]. */
  roles: string[];
  /** Storefront resource keys granted, e.g. ["PlaceOrders", "ApproveOrders", "ViewQuotes"]. */
  resources: string[];
  /** "sales-rep" when the user's unit is a Sales Team unit, else "buyer". Roles alone don't tell (reps hold Buyer + Contract Manager). */
  kind: "buyer" | "sales-rep";
  /** The unit the user belongs to (store, HQ, cost center, or sales team). */
  orgUnit: UnitRef | null;
  /** The cost center the user buys for, when their unit is one. */
  costCenter: CostCenter | null;
  /** The buyer organization (root unit); null for sales reps until they act as a customer. */
  organization: { id: string; name: string } | null;
  contractId: string | null;
  /** Price table of the contract in effect (VTEX Pricing), e.g. "tw-supermarkets". */
  priceTable: string | null;
  tradePolicy: string | null;
  /** The buyer organization's assigned sales rep. */
  salesRep: PersonRef | null;
  /** For sales reps: their team (territory). */
  salesTeam: { id: string; name: string } | null;
  /** Set while a sales rep acts for a customer (X-Acting-As); organization/contract/priceTable then describe that customer. */
  actingAs: { organizationId: string; name: string } | null;
}

export interface UnitDetail extends UnitRef {
  address: Address | null;
  costCenters: CostCenter[];
  /** Orders above this total need manual approval (from buying policies); null when no rule. */
  approvalLimitCents: number | null;
  /** Orders whose negotiated discount exceeds this percent need approval; null when no rule. */
  discountLimitPct: number | null;
}

export interface Organization {
  id: string;
  name: string;
  contractId: string;
  customerClass: string;
  /** Which distribution center region serves the organization. */
  region: "East" | "West";
  distributionCenterId: string;
  salesRep: PersonRef | null;
  units: UnitDetail[];
}

export interface UnitUser {
  id: string;
  login: string;
  name: string;
  email: string;
  roles: string[];
  unitId: string;
}

export interface CostCenter {
  id: string;
  code: string;
  name: string;
}

export interface Address {
  id: string;
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface StorefrontRole {
  id: number;
  name: string;
  resources: string[];
}

// ---- Contract, catalog and prices (02, 03)

export interface Contract {
  id: string;
  corporateName: string;
  customerClass: string;
  priceTable: string;
  tradePolicy: string;
  paymentMethods: string[];
  paymentTerms: string[];
  collections: string[];
  creditLimitCents: number | null;
}

export interface ProductQuery extends PageQuery {
  q?: string;
  category?: string;
}

export interface ProductSummary {
  id: string;
  name: string;
  category: string;
  department?: string;
  imageUrl?: string;
  priceCents: number;
  listPriceCents: number;
  rating: number;
  reviewCount: number;
  isNew: boolean;
  available: boolean;
}

export interface PriceTier {
  minQuantity: number;
  unitPriceCents: number;
}

export interface ProductSku {
  id: string;
  name: string;
  color: string;
  size: string;
  refId: string;
  priceCents: number;
  listPriceCents: number;
  tiers: PriceTier[];
  /** Units on hand keyed by warehouse id (wh-us-east, wh-us-west). */
  stock: Record<string, number>;
}

export interface ProductDetail {
  id: string;
  name: string;
  description: string;
  category: string;
  department?: string;
  images: string[];
  rating: number;
  reviewCount: number;
  isNew: boolean;
  casePack: number;
  skus: ProductSku[];
}

export interface SkuQuantity {
  skuId: string;
  quantity: number;
}

export interface PriceSimulation {
  items: {
    skuId: string;
    quantity: number;
    unitPriceCents: number;
    listUnitPriceCents: number;
    totalCents: number;
    tierMinQuantity: number;
    available: boolean;
    warehouseId: string | null;
  }[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
}

export interface Review {
  id: string;
  author: string;
  location?: string;
  rating: number;
  title: string;
  text: string;
  createdAt: string;
}

export interface Reviews {
  average: number;
  total: number;
  items: Review[];
}

// ---- Lists, saved carts, cart, quick order (03, 04)

export interface ShoppingList {
  id: string;
  name: string;
  createdAt: string;
  items: SkuQuantity[];
}

export interface SavedCart {
  id: string;
  name: string;
  createdAt: string;
  ownerId: string;
  items: SkuQuantity[];
}

export interface CartLine {
  /** Line id for updates: the orderForm item's uniqueId. */
  itemId: string;
  skuId: string;
  productId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  listUnitPriceCents: number;
  totalCents: number;
}

export interface Cart {
  id: string;
  items: CartLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
}

export type QuickOrderInput = { text: string } | { rows: { code: string; quantity: number }[] };

export interface QuickOrderResult {
  lines: { code: string; skuId: string; name: string; quantity: number; unitPriceCents: number }[];
  errors: { line: number; code: string; reason: "NOT_FOUND" | "NOT_IN_CONTRACT" | "BAD_QUANTITY" | string }[];
}

// ---- Orders (04, 09)

export interface PlaceOrderInput {
  addressId: string;
  costCenterId?: string;
  paymentMethod: string;
  poNumber?: string;
  quoteId?: string | null;
}

export interface PlacedOrder {
  orderId: string;
  status: string;
}

export interface OrderQuery extends PageQuery {
  status?: string;
  unitId?: string;
}

/** OMS status names the UI groups: waiting-for-authorization = held for approval. */
export type OrderStatus =
  | "waiting-for-authorization"
  | "approved"
  | "denied"
  | "handling"
  | "invoiced"
  | "shipped"
  | "delivered"
  | "canceled"
  | string;

export interface OrderSummary {
  id: string;
  createdAt: string;
  status: OrderStatus;
  statusLabel: string;
  totalCents: number;
  organizationId: string;
  organizationName: string;
  unitId: string;
  unitName: string;
  placedBy: string;
  placedByRep: string | null;
  warehouseId: string | null;
  quoteId: string | null;
}

export interface OrderPackage {
  invoiceNumber: string;
  invoiceUrl: string | null;
  issuedAt: string;
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
}

export interface OrderLine {
  skuId: string;
  productId: string;
  name: string;
  size: string;
  quantity: number;
  listUnitPriceCents: number;
  unitPriceCents: number;
  /** Negotiated discount percent on top of the tier price (from a quote). */
  discountPct: number;
  tierMinQuantity: number;
  totalCents: number;
}

export interface OrderApproval {
  reason: string;
  rule: string;
  /** Approver units in order (sequential workflow), e.g. ["Coastline HQ", "Tidewalk Sales Admin"]. */
  steps: string[];
  /** Steps already approved. */
  approvedSteps: string[];
  decidedBy?: string;
  decidedAt?: string;
}

export interface OrderDetail extends OrderSummary {
  costCenter: CostCenter | null;
  items: OrderLine[];
  totals: { subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number };
  paymentMethod: string;
  paymentTerm: string | null;
  poNumber: string | null;
  history: { at: string; status: string; note: string; by?: string }[];
  /** Invoices and tracking (OMS packageAttachment). */
  packages: OrderPackage[];
  approval: OrderApproval | null;
}

export interface Invoice {
  orderId: string;
  number: string;
  issuedAt: string;
  amountCents: number;
  url: string | null;
}

// ---- Quotes (05). Status is the VTEX Quotes API enum (Quotes API OpenAPI spec):
// Draft -submit-> Requested -acknowledge-> InReview -review-> Reviewed -convert-> ConvertedToCart.
// From Reviewed the buyer can also decline or retract to Draft. Expired is set by VTEX.

export type QuoteStatus =
  | "Draft"
  | "Requested"
  | "InReview"
  | "Reviewed"
  | "Declined"
  | "Expired"
  | "ConvertedToCart";

export interface QuoteComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface QuoteSummary {
  id: string;
  name: string;
  status: QuoteStatus;
  createdAt: string;
  expiresAt: string | null;
  createdBy: string;
  organizationId: string;
  organizationName: string;
  unitId: string;
  itemCount: number;
  /** orderFormId once converted (VTEX cartId), and the order id once placed. */
  cartId: string | null;
  orderId: string | null;
  requestedDiscountPct: number;
  offeredDiscountPct: number;
  totalCents: number;
  version: number;
}

export interface Quote extends QuoteSummary {
  items: { skuId: string; productId: string; name: string; size: string; quantity: number; listUnitPriceCents: number; quotedUnitPriceCents: number }[];
  comments: QuoteComment[];
}

export interface QuoteQuery extends PageQuery {
  status?: QuoteStatus;
}

export interface CreateQuoteInput {
  name: string;
  fromCart: boolean;
  items?: SkuQuantity[];
  requestedDiscountPct?: number;
  comment?: string;
}

export interface ReviseQuoteInput {
  offeredDiscountPct?: number;
  items?: { skuId: string; quotedUnitPriceCents: number }[];
  comment?: string;
}

// ---- Assisted selling (06)

export interface RepCustomer {
  organizationId: string;
  name: string;
  contractId: string;
  customerClass: string;
  region: "East" | "West";
  territory: string;
  units: UnitRef[];
  openQuotes: number;
  pendingApprovals: number;
  lastOrderAt: string | null;
}

// ---- Approvals, buying policies, budgets (07)

export interface ApprovalQuery extends PageQuery {
  status?: "pending" | "decided";
}

export interface ApprovalItem {
  orderId: string;
  createdAt: string;
  organizationName: string;
  unitName: string;
  totalCents: number;
  discountPct: number;
  placedBy: string;
  placedByRep: string | null;
  reason: string;
  rule: string;
  /** 1-based step the order waits on, of `steps`. */
  step: number;
  steps: number;
  approval: OrderApproval;
  /** True when the caller can decide the current step. */
  canDecide: boolean;
}

export interface ApprovalDecisionInput {
  decision: "approve" | "deny";
  note?: string;
}

export interface ApprovalDecision {
  orderId: string;
  status: "approved" | "denied" | "pending-next-step";
}

export interface BuyingPolicy {
  id: string;
  name: string;
  expression: string;
  effect: "bypass" | "deny" | "sequential-workflow";
  approverUnits: string[];
  priority: number;
}

export interface Budget {
  id: string;
  name: string;
  amountCents: number;
  remainingCents: number;
  startDate: string;
  endDate: string;
  status: string;
}

// ---- Quotas (08)

export interface Quota {
  repId: string;
  repName: string;
  productId: string;
  productName: string;
  imageUrl?: string;
  allocated: number;
  used: number;
  remaining: number;
}

export interface QuotaCheckInput {
  repId: string;
  items: { productId: string; quantity: number }[];
}

export interface QuotaCheck {
  ok: boolean;
  violations: { productId: string; requested: number; remaining: number }[];
}

// ---- Distribution centers (10)

export interface DistributionCenter {
  id: string;
  name: string;
  city: string;
  state: string;
  dockId: string;
  serves: "East" | "West";
  zipRanges: [string, string][];
}

export interface SkuInventory {
  skuId: string;
  byWarehouse: Record<string, number>;
}

/**
 * One method per BFF endpoint. Methods marked "write" change state in the BFF
 * (and VTEX behind it); call them only from server actions after a user click.
 */
export interface BffContract {
  // auth
  /** No token needed. Returns the VTEX ID token to keep in an httpOnly cookie. */
  signIn(input: SignInInput): Promise<SignInResult>;
  /** write: ends the VTEX ID session. */
  signOut(): Promise<void>;
  // 01
  getMe(): Promise<Me>;
  getOrganization(orgId: string): Promise<Organization>;
  /** Users of the unit and its descendants (an org admin sees the whole organization). */
  listUnitUsers(unitId: string): Promise<UnitUser[]>;
  listCostCenters(unitId: string): Promise<CostCenter[]>;
  listAddresses(unitId: string): Promise<Address[]>;
  /** Storefront roles and their resources (VTEX Storefront Roles API). */
  listRoles(): Promise<StorefrontRole[]>;
  // 02, 03
  getContract(contractId: string): Promise<Contract>;
  /** Optional: the front reads products from seglobal4's public Intelligent Search; use these only if the BFF scopes search by contract. */
  searchProducts(query?: ProductQuery): Promise<Page<ProductSummary>>;
  /** Optional, see searchProducts. */
  getProduct(productId: string): Promise<ProductDetail>;
  getPriceForSkus(items: SkuQuantity[], postalCode?: string): Promise<PriceSimulation>;
  listReviews(productId: string): Promise<Reviews>;
  // 03, 04
  listShoppingLists(): Promise<ShoppingList[]>;
  /** write */
  createShoppingList(input: { name: string; items: SkuQuantity[] }): Promise<ShoppingList>;
  /** write */
  setShoppingListItems(listId: string, items: SkuQuantity[]): Promise<ShoppingList>;
  listSavedCarts(): Promise<SavedCart[]>;
  /** write */
  saveCart(name: string): Promise<SavedCart>;
  getCart(): Promise<Cart>;
  /** write */
  addToCart(items: SkuQuantity[]): Promise<Cart>;
  /** write: sets a line's quantity; quantity 0 removes the line. */
  updateCartItem(input: { itemId: string; quantity: number }): Promise<Cart>;
  /** write: same as updateCartItem with quantity 0. */
  removeCartItem(itemId: string): Promise<Cart>;
  /** write: empties the cart. */
  clearCart(): Promise<Cart>;
  resolveQuickOrder(input: QuickOrderInput): Promise<QuickOrderResult>;
  // 04, 09
  /** write */
  placeOrder(input: PlaceOrderInput): Promise<PlacedOrder>;
  /** write */
  reorder(orderId: string): Promise<Cart>;
  listOrders(query?: OrderQuery): Promise<Page<OrderSummary>>;
  getOrder(orderId: string): Promise<OrderDetail>;
  getInvoice(orderId: string): Promise<Invoice>;
  // 05
  listQuotes(query?: QuoteQuery): Promise<Page<QuoteSummary>>;
  getQuote(quoteId: string): Promise<Quote>;
  /** write */
  createQuote(input: CreateQuoteInput): Promise<Quote>;
  /** write */
  submitQuote(quoteId: string): Promise<Quote>;
  /** write (sales rep): takes the quote for review, Requested -> InReview */
  acknowledgeQuote(quoteId: string): Promise<Quote>;
  /** write (sales rep): BFF applies the new prices (PATCH) and completes the review, InReview -> Reviewed */
  reviseQuote(quoteId: string, input: ReviseQuoteInput): Promise<Quote>;
  /** write */
  declineQuote(quoteId: string, reason: string): Promise<Quote>;
  /** write (buyer): Reviewed -> Draft, to ask for another round */
  retractQuoteToDraft(quoteId: string): Promise<Quote>;
  /** write (buyer): accepting a quote = converting it into a locked cart */
  convertQuoteToCart(quoteId: string): Promise<Cart>;
  /** write */
  addQuoteComment(quoteId: string, text: string): Promise<Quote>;
  // 06
  listRepCustomers(): Promise<RepCustomer[]>;
  /** write (session only) */
  startActingAs(organizationId: string, userId?: string | null): Promise<Me>;
  /** write (session only) */
  stopActingAs(): Promise<Me>;
  // 07
  listApprovals(query?: ApprovalQuery): Promise<Page<ApprovalItem>>;
  /** write */
  decideApproval(orderId: string, input: ApprovalDecisionInput): Promise<ApprovalDecision>;
  listBuyingPolicies(unitId: string): Promise<BuyingPolicy[]>;
  /** Budgets of the unit (VTEX Budgets API). */
  listBudgets(unitId: string): Promise<Budget[]>;
  // 08
  listQuotas(repId?: string): Promise<Quota[]>;
  checkQuota(input: QuotaCheckInput): Promise<QuotaCheck>;
  // 10
  listDistributionCenters(): Promise<DistributionCenter[]>;
  getInventory(skuIds: string[]): Promise<SkuInventory[]>;
}
