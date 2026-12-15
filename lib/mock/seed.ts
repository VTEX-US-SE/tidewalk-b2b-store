// Local demo data for Tidewalk Footwear (fictional brand). Used when no VTEX
// account is configured, and for the parts that have no public VTEX API.
import type {
  Contract, DistributionCenter, Order, Organization, OrgUnit, PriceList, PriceTier, Product,
  QuotaAllocation, Quote, Sku, User,
} from "../domain/types";

const MENS = ["M 6", "M 7", "M 8", "M 9", "M 10", "M 11", "M 12", "M 13"];
const WOMENS = ["W 5", "W 6", "W 7", "W 8", "W 9", "W 10", "W 11"];
const KIDS = ["K 11", "K 12", "K 13", "Y 1", "Y 2", "Y 3"];
const APPAREL = ["S", "M", "L", "XL"];
const ONE = ["One size"];

export const priceLists: PriceList[] = [
  { id: "pl-east-a", name: "Wholesale East - Tier A" },
  { id: "pl-west-b", name: "Wholesale West - Tier B" },
];

/** Tier ladder: base, 48+ pairs -5%, 144+ pairs -10%, 288+ pairs -14%. */
function ladder(base: number): PriceTier[] {
  return [
    { minQuantity: 1, unitPrice: base },
    { minQuantity: 48, unitPrice: Math.round(base * 0.95) },
    { minQuantity: 144, unitPrice: Math.round(base * 0.9) },
    { minQuantity: 288, unitPrice: Math.round(base * 0.86) },
  ];
}

function skus(code: string, sizes: string[]): Sku[] {
  return sizes.map((size, i) => ({
    id: `TW-${code}-${size.replace(/\s|\//g, "").toUpperCase()}`,
    size,
    stock: 40 + ((i * 37 + code.length * 11) % 260),
  }));
}

function product(
  p: Omit<Product, "skus" | "prices"> & { code: string; sizes: string[]; base: number },
): Product {
  const { code, sizes, base, ...rest } = p;
  return {
    ...rest,
    skus: skus(code, sizes),
    prices: { "pl-east-a": ladder(base), "pl-west-b": ladder(Math.round(base * 1.04)) },
  };
}

export const products: Product[] = [
  product({ id: "harbor-classic", code: "HAR-BLK", name: "Harbor Classic Flip-Flop", category: "Flip-flops", color: "Black",
    description: "Rubber footbed with textured grip and a soft strap. The core style every store reorders.",
    collections: ["core"], isNew: false, rating: 4.7, reviewCount: 412, casePack: 6, sizes: MENS, base: 950 }),
  product({ id: "harbor-classic-w", code: "HAW-SND", name: "Harbor Classic Flip-Flop - Women", category: "Flip-flops", color: "Sand",
    description: "Women's fit of the Harbor Classic with a slimmer strap.",
    collections: ["core"], isNew: false, rating: 4.6, reviewCount: 298, casePack: 6, sizes: WOMENS, base: 950 }),
  product({ id: "harbor-kids", code: "HAK-NVY", name: "Harbor Kids Flip-Flop", category: "Flip-flops", color: "Navy",
    description: "Back strap and softer rubber for small feet.",
    collections: ["core"], isNew: false, rating: 4.5, reviewCount: 120, casePack: 6, sizes: KIDS, base: 700 }),
  product({ id: "dune-slide", code: "DUN-SND", name: "Dune Slide", category: "Slides", color: "Sand",
    description: "Molded EVA slide with a contoured footbed. Pool, beach and after-sport.",
    collections: ["core"], isNew: false, rating: 4.4, reviewCount: 187, casePack: 6, sizes: MENS, base: 1450 }),
  product({ id: "reef-runner", code: "REE-OLV", name: "Reef Runner Sandal", category: "Sandals", color: "Olive",
    description: "Adjustable webbing straps and a quick-dry sole.",
    collections: ["core"], isNew: false, rating: 4.3, reviewCount: 96, casePack: 6, sizes: MENS, base: 2400 }),
  product({ id: "boardwalk-leather", code: "BOA-TAN", name: "Boardwalk Leather Sandal", category: "Sandals", color: "Tan",
    description: "Full-grain leather straps on a cork footbed.",
    collections: ["resort"], isNew: false, rating: 4.8, reviewCount: 64, casePack: 4, sizes: WOMENS, base: 3900 }),
  product({ id: "saltmarsh-espadrille", code: "SAL-NAT", name: "Saltmarsh Espadrille", category: "Espadrilles", color: "Natural",
    description: "Jute-wrapped sole with a cotton canvas upper.",
    collections: ["resort"], isNew: false, rating: 4.2, reviewCount: 51, casePack: 4, sizes: WOMENS, base: 3200 }),
  product({ id: "breakwater-sport", code: "BRK-GRY", name: "Breakwater Sport Sandal", category: "Sandals", color: "Graphite",
    description: "New for the season: three-point strap and a lug outsole for trail-to-beach.",
    collections: ["core", "new-season"], isNew: true, rating: 4.9, reviewCount: 18, casePack: 6, sizes: MENS, base: 2900 }),
  product({ id: "lagoon-platform", code: "LAG-CRL", name: "Lagoon Platform Flip-Flop", category: "Flip-flops", color: "Coral",
    description: "New for the season: 1.5 inch platform flip-flop with a printed footbed.",
    collections: ["resort", "new-season"], isNew: true, rating: 4.6, reviewCount: 9, casePack: 6, sizes: WOMENS, base: 1800 }),
  product({ id: "coral-towel", code: "TOW-CRL", name: "Coral Stripe Beach Towel", category: "Beachwear", color: "Coral stripe",
    description: "Oversized cotton terry beach towel, 70 x 35 in.",
    collections: ["core"], isNew: false, rating: 4.5, reviewCount: 77, casePack: 6, sizes: ONE, base: 1600 }),
  product({ id: "tide-boardshort", code: "BSH-NVY", name: "Tide Boardshort", category: "Beachwear", color: "Navy",
    description: "Quick-dry recycled polyester boardshort with a 17 in. outseam.",
    collections: ["resort"], isNew: false, rating: 4.1, reviewCount: 33, casePack: 4, sizes: APPAREL, base: 2200 }),
  product({ id: "driftwood-tote", code: "TOT-NAT", name: "Driftwood Canvas Tote", category: "Accessories", color: "Natural",
    description: "Heavy canvas tote with a waterproof liner.",
    collections: ["core"], isNew: false, rating: 4.4, reviewCount: 45, casePack: 6, sizes: ONE, base: 1300 }),
];

export const contracts: Contract[] = [
  { id: "ct-coastline", organizationId: "org-coastline", name: "Coastline Surf Supply - 2027 Wholesale",
    priceListId: "pl-east-a", collections: ["core", "resort", "new-season"],
    paymentTerms: ["Net 30", "Credit card"], tradePolicy: "2" },
  { id: "ct-pacific", organizationId: "org-pacific", name: "Pacific Sole Outfitters - 2027 Wholesale",
    priceListId: "pl-west-b", collections: ["core", "new-season"],
    paymentTerms: ["Net 45", "Credit card"], tradePolicy: "3" },
];

export const organizations: Organization[] = [
  { id: "org-coastline", name: "Coastline Surf Supply", contractId: "ct-coastline", region: "East", salesRepId: "u-rep-east" },
  { id: "org-pacific", name: "Pacific Sole Outfitters", contractId: "ct-pacific", region: "West", salesRepId: "u-rep-west" },
];

export const orgUnits: OrgUnit[] = [
  { id: "ou-coast-hq", organizationId: "org-coastline", parentId: null, name: "Coastline HQ", kind: "HQ",
    address: { street: "100 Atlantic Ave", city: "Boston", state: "MA", zip: "02110" },
    costCenters: [{ id: "cc-coast-buy", code: "CC-1000", name: "Central Buying" }, { id: "cc-coast-mkt", code: "CC-1100", name: "Marketing & Events" }],
    approvalLimit: 2_500_000, discountLimitPct: 12 },
  { id: "ou-coast-miami", organizationId: "org-coastline", parentId: "ou-coast-hq", name: "Miami Beach Store", kind: "Store",
    address: { street: "1200 Collins Ave", city: "Miami Beach", state: "FL", zip: "33139" },
    costCenters: [{ id: "cc-coast-mia", code: "CC-2010", name: "Miami Store Ops" }],
    approvalLimit: 500_000, discountLimitPct: 8 },
  { id: "ou-coast-myrtle", organizationId: "org-coastline", parentId: "ou-coast-hq", name: "Myrtle Beach Store", kind: "Store",
    address: { street: "900 N Ocean Blvd", city: "Myrtle Beach", state: "SC", zip: "29577" },
    costCenters: [{ id: "cc-coast-myr", code: "CC-2020", name: "Myrtle Store Ops" }],
    approvalLimit: 500_000, discountLimitPct: 8 },
  { id: "ou-pac-hq", organizationId: "org-pacific", parentId: null, name: "Pacific Sole HQ", kind: "HQ",
    address: { street: "500 Harbor Dr", city: "San Diego", state: "CA", zip: "92101" },
    costCenters: [{ id: "cc-pac-buy", code: "PS-100", name: "Merchandising" }],
    approvalLimit: 3_000_000, discountLimitPct: 12 },
  { id: "ou-pac-smonica", organizationId: "org-pacific", parentId: "ou-pac-hq", name: "Santa Monica Store", kind: "Store",
    address: { street: "1400 Ocean Front Walk", city: "Santa Monica", state: "CA", zip: "90401" },
    costCenters: [{ id: "cc-pac-sm", code: "PS-210", name: "Santa Monica Ops" }],
    approvalLimit: 600_000, discountLimitPct: 8 },
  { id: "ou-pac-boulder", organizationId: "org-pacific", parentId: "ou-pac-hq", name: "Boulder Store", kind: "Store",
    address: { street: "1600 Pearl St", city: "Boulder", state: "CO", zip: "80302" },
    costCenters: [{ id: "cc-pac-bo", code: "PS-220", name: "Boulder Ops" }],
    approvalLimit: 400_000, discountLimitPct: 8 },
];

export const users: User[] = [
  { id: "u-emma", name: "Emma Clarke", email: "emma.clarke@coastline.example", title: "Store Buyer",
    roles: ["buyer"], organizationId: "org-coastline", orgUnitId: "ou-coast-miami" },
  { id: "u-marcus", name: "Marcus Reed", email: "marcus.reed@coastline.example", title: "Purchasing Manager",
    roles: ["org-admin", "approver", "buyer"], organizationId: "org-coastline", orgUnitId: "ou-coast-hq" },
  { id: "u-kai", name: "Kai Nakamura", email: "kai.nakamura@pacificsole.example", title: "Store Buyer",
    roles: ["buyer"], organizationId: "org-pacific", orgUnitId: "ou-pac-smonica" },
  { id: "u-priya", name: "Priya Shah", email: "priya.shah@pacificsole.example", title: "Head of Merchandising",
    roles: ["org-admin", "approver", "buyer"], organizationId: "org-pacific", orgUnitId: "ou-pac-hq" },
  { id: "u-rep-east", name: "Diego Alvarez", email: "diego.alvarez@tidewalk.example", title: "Sales Rep - East",
    roles: ["sales-rep"], organizationId: null, orgUnitId: null, accountIds: ["org-coastline"] },
  { id: "u-rep-west", name: "Lauren Pike", email: "lauren.pike@tidewalk.example", title: "Sales Rep - West",
    roles: ["sales-rep"], organizationId: null, orgUnitId: null, accountIds: ["org-pacific"] },
  { id: "u-ops", name: "Sam Ortiz", email: "sam.ortiz@tidewalk.example", title: "Customer Operations",
    roles: ["ops"], organizationId: null, orgUnitId: null, accountIds: ["org-coastline", "org-pacific"] },
];

export const distributionCenters: DistributionCenter[] = [
  { id: "dc-east", name: "Tidewalk East DC", city: "Newburgh", state: "NY", serves: "East" },
  { id: "dc-west", name: "Tidewalk West DC", city: "Denver", state: "CO", serves: "West" },
];

export const quotaAllocations: QuotaAllocation[] = [
  { repId: "u-rep-east", productId: "breakwater-sport", allocated: 480 },
  { repId: "u-rep-east", productId: "lagoon-platform", allocated: 360 },
  { repId: "u-rep-west", productId: "breakwater-sport", allocated: 300 },
  { repId: "u-rep-west", productId: "lagoon-platform", allocated: 0 },
];

function daysAgo(n: number, hour = 10) {
  const d = new Date(Date.UTC(2026, 11, 15, hour));
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString();
}

function line(productId: string, skuId: string, quantity: number, unitPrice: number, listUnitPrice: number, size: string, name: string) {
  return { productId, skuId, quantity, unitPrice, listUnitPrice, discountPct: 0, total: unitPrice * quantity,
    tierMinQuantity: 1, size, productName: name };
}

export const seedOrders: Order[] = [
  {
    id: "TW-1048211", organizationId: "org-coastline", orgUnitId: "ou-coast-miami", costCenterId: "cc-coast-mia",
    placedBy: "u-emma", createdAt: daysAgo(21), paymentTerm: "Net 30", status: "delivered", distributionCenterId: "dc-east",
    lines: [
      line("harbor-classic", "TW-HAR-BLK-M9", 36, 903, 950, "M 9", "Harbor Classic Flip-Flop"),
      line("harbor-classic", "TW-HAR-BLK-M10", 36, 903, 950, "M 10", "Harbor Classic Flip-Flop"),
      line("dune-slide", "TW-DUN-SND-M10", 24, 1450, 1450, "M 10", "Dune Slide"),
    ],
    subtotal: 72 * 950 + 24 * 1450, discountTotal: 72 * 47, total: 72 * 903 + 24 * 1450,
    tracking: { carrier: "UPS Freight", number: "1Z999AA10123456784", url: "https://www.ups.com/track?tracknum=1Z999AA10123456784" },
    invoice: { number: "INV-77120", issuedAt: daysAgo(19), amount: 72 * 903 + 24 * 1450, url: "/orders/TW-1048211/invoice" },
    history: [
      { at: daysAgo(21), status: "approved", note: "Auto-approved by buying policy" },
      { at: daysAgo(20), status: "handling", note: "Picking at Tidewalk East DC" },
      { at: daysAgo(19), status: "invoiced", note: "Invoice INV-77120 issued" },
      { at: daysAgo(18), status: "shipped", note: "Handed to UPS Freight" },
      { at: daysAgo(15), status: "delivered", note: "Delivered to Miami Beach Store" },
    ],
    source: "mock",
  },
  {
    id: "TW-1049377", organizationId: "org-coastline", orgUnitId: "ou-coast-myrtle", costCenterId: "cc-coast-myr",
    placedBy: "u-marcus", createdAt: daysAgo(4), paymentTerm: "Net 30", status: "shipped", distributionCenterId: "dc-east",
    lines: [line("reef-runner", "TW-REE-OLV-M11", 48, 2280, 2400, "M 11", "Reef Runner Sandal")],
    subtotal: 48 * 2400, discountTotal: 48 * 120, total: 48 * 2280,
    tracking: { carrier: "FedEx Ground", number: "781234567890", url: "https://www.fedex.com/fedextrack/?trknbr=781234567890" },
    invoice: { number: "INV-77391", issuedAt: daysAgo(3), amount: 48 * 2280, url: "/orders/TW-1049377/invoice" },
    history: [
      { at: daysAgo(4), status: "approved", note: "Auto-approved by buying policy" },
      { at: daysAgo(3), status: "invoiced", note: "Invoice INV-77391 issued" },
      { at: daysAgo(2), status: "shipped", note: "Handed to FedEx Ground" },
    ],
    source: "mock",
  },
  {
    id: "TW-1049402", organizationId: "org-pacific", orgUnitId: "ou-pac-boulder", costCenterId: "cc-pac-bo",
    placedBy: "u-kai", createdAt: daysAgo(2), paymentTerm: "Net 45", status: "handling", distributionCenterId: "dc-west",
    lines: [line("dune-slide", "TW-DUN-SND-M9", 60, 1433, 1508, "M 9", "Dune Slide")],
    subtotal: 60 * 1508, discountTotal: 60 * 75, total: 60 * 1433,
    history: [
      { at: daysAgo(2), status: "approved", note: "Auto-approved by buying policy" },
      { at: daysAgo(1), status: "handling", note: "Picking at Tidewalk West DC" },
    ],
    source: "mock",
  },
  {
    id: "TW-1049455", organizationId: "org-pacific", orgUnitId: "ou-pac-smonica", costCenterId: "cc-pac-sm",
    placedBy: "u-kai", createdAt: daysAgo(1), paymentTerm: "Net 45", status: "pending-approval", distributionCenterId: "dc-west",
    lines: [
      line("reef-runner", "TW-REE-OLV-M10", 144, 2246, 2496, "M 10", "Reef Runner Sandal"),
      line("reef-runner", "TW-REE-OLV-M11", 144, 2246, 2496, "M 11", "Reef Runner Sandal"),
    ],
    subtotal: 288 * 2496, discountTotal: 288 * 250, total: 288 * 2246,
    approval: { reason: "Order total $6,468.48 exceeds the unit limit of $6,000.00" },
    history: [{ at: daysAgo(1), status: "pending-approval", note: "Held by buying policy: amount over unit limit" }],
    source: "mock",
  },
];

export const seedQuotes: Quote[] = [
  {
    id: "Q-2041", name: "Spring floor set - Miami", organizationId: "org-coastline", orgUnitId: "ou-coast-miami",
    createdBy: "u-emma", createdAt: daysAgo(3), status: "countered",
    lines: [
      { productId: "boardwalk-leather", skuId: "TW-BOA-TAN-W7", quantity: 48 },
      { productId: "boardwalk-leather", skuId: "TW-BOA-TAN-W8", quantity: 48 },
      { productId: "saltmarsh-espadrille", skuId: "TW-SAL-NAT-W8", quantity: 48 },
    ],
    requestedDiscountPct: 15, discountPct: 7,
    notes: [
      { at: daysAgo(3), by: "u-emma", text: "Opening the new resort wall in March. Can we get 15% on this set?" },
      { at: daysAgo(2), by: "u-rep-east", text: "Tier pricing already applies at 48+. I can add 7% on top if you confirm by Friday." },
    ],
  },
];
