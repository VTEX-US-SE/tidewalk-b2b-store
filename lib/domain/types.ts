// Domain types shared by both data adapters (mock and VTEX).
// Money is always in USD cents to avoid float drift.

export type RoleKey = "buyer" | "approver" | "org-admin" | "sales-rep" | "ops";

export interface PriceTier {
  /** Minimum quantity (pairs/units) for this unit price to apply. */
  minQuantity: number;
  /** Unit price in cents. */
  unitPrice: number;
}

export interface Sku {
  id: string;
  color: string;
  /** US size label, e.g. "US W 6.5-7 / M 5.5-6", "US 10C-10.5C" or "M". */
  size: string;
  /** Units on hand per distribution center. */
  stock: { east: number; west: number };
  /** Image URLs for this SKU's color, main image first. */
  images?: string[];
}

export interface Review {
  author: string;
  location: string;
  rating: number;
  title: string;
  text: string;
  date: string;
}

export type CustomerProfile = "Supermarket" | "Grocery Chain" | "Neighborhood Store" | "Franchise Store";

/** Category name, e.g. "Flip Flops", "Sandals", "Swimwear". */
export type Category = string;

export interface Product {
  id: string;
  name: string;
  category: Category;
  /** Top-level department: "Women", "Men" or "Kids". */
  department?: string;
  /** e.g. "Board Shorts" under Swimwear, "Beach Towels" under Accessories. */
  subcategory?: string;
  description: string;
  colors: string[];
  /** Suggested retail price per unit, in cents. */
  msrp: number;
  reviews?: Review[];
  /** Collections the product belongs to; contracts grant access by collection. */
  collections: string[];
  isNew: boolean;
  rating: number;
  reviewCount: number;
  /** Case pack: quantities must be ordered in multiples of this. */
  casePack: number;
  skus: Sku[];
  /** Price tiers keyed by price list id. */
  prices: Record<string, PriceTier[]>;
}

export interface PriceList {
  id: string;
  name: string;
}

export interface Contract {
  id: string;
  organizationId: string;
  name: string;
  priceListId: string;
  collections: string[];
  paymentTerms: string[];
  tradePolicy: string;
  /** Credit limit for invoice/net-terms buying, in cents. */
  creditLimit: number;
}

export interface Organization {
  id: string;
  name: string;
  contractId: string;
  profile: CustomerProfile;
  region: "East" | "West";
  /** Sales rep (user id) that owns the account. */
  salesRepId: string;
}

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
}

export interface OrgUnit {
  id: string;
  organizationId: string;
  parentId: string | null;
  name: string;
  kind: "HQ" | "Store";
  address: Address;
  costCenters: CostCenter[];
  /** Orders above this total (cents) need manual approval. */
  approvalLimit: number;
  /** Orders whose negotiated discount exceeds this percent need manual approval. */
  discountLimitPct: number;
}

export interface CostCenter {
  id: string;
  code: string;
  name: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  phone?: string;
  roles: RoleKey[];
  /** Null for internal Tidewalk staff (sales reps, ops). */
  organizationId: string | null;
  orgUnitId: string | null;
  /** For sales reps: organizations they serve. */
  accountIds?: string[];
}

export interface CartLine {
  skuId: string;
  productId: string;
  quantity: number;
}

export interface PricedLine extends CartLine {
  productName: string;
  size: string;
  listUnitPrice: number;
  unitPrice: number;
  /** Negotiated discount percent applied on top of tier price (quotes). */
  discountPct: number;
  total: number;
  tierMinQuantity: number;
}

export type OrderStatus =
  | "pending-approval"
  | "approved"
  | "rejected"
  | "handling"
  | "invoiced"
  | "shipped"
  | "delivered";

export interface OrderEvent {
  at: string;
  status: OrderStatus;
  note: string;
  by?: string;
}

export interface Invoice {
  number: string;
  issuedAt: string;
  amount: number;
  url: string;
}

export interface Order {
  id: string;
  organizationId: string;
  orgUnitId: string;
  costCenterId: string;
  placedBy: string;
  /** Set when a sales rep placed the order on behalf of the buyer. */
  placedByRepId?: string;
  createdAt: string;
  lines: PricedLine[];
  subtotal: number;
  discountTotal: number;
  total: number;
  paymentTerm: string;
  status: OrderStatus;
  distributionCenterId: string;
  approval?: {
    reason: string;
    decidedBy?: string;
    decidedAt?: string;
    /** Approval steps in order (sequential workflow); default ["org-approver"]. */
    approverRoles?: ApproverRole[];
    /** Steps already approved. */
    approvedRoles?: ApproverRole[];
  };
  tracking?: { carrier: string; number: string; url: string };
  invoice?: Invoice;
  history: OrderEvent[];
  quoteId?: string;
  source: "mock" | "vtex";
}

export type QuoteStatus = "draft" | "submitted" | "countered" | "accepted" | "declined" | "ordered";

export interface QuoteNote {
  at: string;
  by: string;
  text: string;
}

export interface Quote {
  id: string;
  name: string;
  organizationId: string;
  orgUnitId: string;
  createdBy: string;
  createdAt: string;
  status: QuoteStatus;
  lines: CartLine[];
  /** Percent discount proposed by the sales rep (counter-offer). */
  discountPct: number;
  /** Percent discount the buyer asked for. */
  requestedDiscountPct: number;
  notes: QuoteNote[];
  orderId?: string;
}

export interface SavedCart {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
  lines: CartLine[];
}

export interface DistributionCenter {
  id: string;
  name: string;
  city: string;
  state: string;
  serves: "East" | "West";
  /** Inclusive 5-digit ZIP range this DC serves (VTEX shipping policy by ZIP range). */
  zipRange?: [string, string];
}

export interface QuotaAllocation {
  repId: string;
  productId: string;
  /** Pairs allocated to the rep for the season. */
  allocated: number;
}

/** Who works a held order: the buyer organization's approver, or Tidewalk's internal sales admin. */
export type ApproverRole = "org-approver" | "sales-admin";
