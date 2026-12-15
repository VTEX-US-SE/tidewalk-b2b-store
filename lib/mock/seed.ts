// Local demo data for Tidewalk Footwear (fictional brand). Used when no VTEX
// account is configured, and for the parts that have no public VTEX API.
// US conventions: USD cents, US paired shoe sizes, state + ZIP addresses.
import type {
  Contract, DistributionCenter, Order, Organization, OrgUnit, PriceList, PriceTier, Product,
  QuotaAllocation, Quote, Review, Sku, User,
} from "../domain/types";

// [label, SKU suffix]. Adult footwear uses paired US sizes, as printed on the box.
export type Size = [string, string];
const adult = (w: number): Size => [`US W ${w - 0.5}-${w} / M ${w - 1.5}-${w - 1}`, `W${w}M${w - 1}`];
const ADULT: Size[] = [6, 7, 8, 9, 10, 11, 12, 13].map(adult);
const ADULT_NARROW: Size[] = [6, 7, 8, 9, 10, 11].map(adult);
const KIDS: Size[] = [
  ["US 10C-10.5C", "10C"], ["US 11C-11.5C", "11C"], ["US 12C-12.5C", "12C"], ["US 13C-13.5C", "13C"],
  ["US 1Y-1.5Y", "1Y"], ["US 2Y-2.5Y", "2Y"], ["US 3Y-3.5Y", "3Y"],
];
const APPAREL: Size[] = [["S", "S"], ["M", "M"], ["L", "L"], ["XL", "XL"]];
const ONE: Size[] = [["One Size", "OS"]];

/** Price lists, one per customer profile (channel). Multiplier applies to the base wholesale price. */
export const priceLists: (PriceList & { multiplier: number })[] = [
  { id: "pl-supermarket", name: "Supermarket Net", multiplier: 1.0 },
  { id: "pl-grocery", name: "Grocery Chain Net", multiplier: 0.97 },
  { id: "pl-neighborhood", name: "Neighborhood Store Net", multiplier: 1.12 },
  { id: "pl-franchise", name: "Franchise Net", multiplier: 0.9 },
];

/** Tier ladder: base, 48+ pairs -5%, 144+ pairs -10%, 288+ pairs -14%. */
export function ladder(base: number): PriceTier[] {
  return [
    { minQuantity: 1, unitPrice: base },
    { minQuantity: 48, unitPrice: Math.round(base * 0.95) },
    { minQuantity: 144, unitPrice: Math.round(base * 0.9) },
    { minQuantity: 288, unitPrice: Math.round(base * 0.86) },
  ];
}

export function pricesFor(base: number): Record<string, PriceTier[]> {
  return Object.fromEntries(priceLists.map((pl) => [pl.id, ladder(Math.round(base * pl.multiplier))]));
}

/** MSRP as a retail .99 price, about 2.2x the base wholesale price. */
export function msrpFor(base: number) {
  return Math.max(99, Math.round((base * 2.2) / 100) * 100 - 1);
}

const REVIEW_POOL: Omit<Review, "date">[] = [
  { author: "Store buyer", location: "Miami Beach, FL", rating: 5, title: "Sells through every weekend", text: "We reorder this weekly from Memorial Day to Labor Day. Case packs fit our end caps." },
  { author: "Category manager", location: "Phoenix, AZ", rating: 4, title: "Solid margin at the register", text: "Shoppers grab it at checkout. Sizes run true; the paired size labels make restocking easy." },
  { author: "Owner", location: "Ocean City, NJ", rating: 5, title: "Customers ask for it by name", text: "Holds up all season. Fewer returns than the brand we carried before." },
  { author: "Franchise manager", location: "Santa Monica, CA", rating: 4, title: "Good fit, popular colors", text: "Black and navy move fastest. Would like more stock in the middle sizes in July." },
  { author: "Merchandiser", location: "Denver, CO", rating: 5, title: "Ships fast from the West DC", text: "Two-day delivery from Denver keeps our shelves full." },
];

function reviewsFor(seed: number, count: number): Review[] {
  if (count === 0) return [];
  return [0, 1, 2].map((i) => ({
    ...REVIEW_POOL[(seed + i) % REVIEW_POOL.length],
    date: new Date(Date.UTC(2026, 10 - i, 3 + ((seed * 7 + i * 5) % 24))).toISOString(),
  }));
}

function skus(code: string, colors: [string, string][], sizes: Size[]): Sku[] {
  return colors.flatMap(([color, colorCode], c) =>
    sizes.map(([size, suffix], i) => {
      // Deterministic stock that is thin in the extremes of the size run.
      const middle = 1 - Math.abs(i - (sizes.length - 1) / 2) / sizes.length;
      const east = Math.round((60 + ((i * 37 + c * 53 + code.length * 11) % 240)) * middle);
      const west = Math.round((40 + ((i * 29 + c * 41 + code.length * 7) % 200)) * middle);
      return { id: `TW-${code}-${colorCode}-${suffix}`, color, size, stock: { east, west } };
    }),
  );
}

let reviewSeed = 0;
function product(
  p: Omit<Product, "skus" | "prices" | "msrp" | "colors" | "reviews"> & {
    code: string; colors: [string, string][]; sizes: Size[]; base: number;
  },
): Product {
  const { code, colors, sizes, base, ...rest } = p;
  return {
    ...rest,
    colors: colors.map(([c]) => c),
    msrp: msrpFor(base),
    reviews: reviewsFor(reviewSeed++, p.reviewCount),
    skus: skus(code, colors, sizes),
    prices: pricesFor(base),
  };
}

export const products: Product[] = [
  product({ id: "harbor-classic", code: "HAR", name: "Harbor Classic Flip Flop", category: "Flip Flops",
    colors: [["Black", "BLK"], ["Navy", "NVY"], ["White", "WHT"]],
    description: "Rubber footbed with textured grip and a soft strap. The core style every store reorders.",
    collections: ["core"], isNew: false, rating: 4.7, reviewCount: 412, casePack: 12, sizes: ADULT, base: 950 }),
  product({ id: "harbor-slim", code: "HAS", name: "Harbor Slim Flip Flop", category: "Flip Flops",
    colors: [["Sand", "SND"], ["Rose", "ROS"]],
    description: "Slimmer strap and a lighter footbed on the Harbor last.",
    collections: ["core"], isNew: false, rating: 4.6, reviewCount: 298, casePack: 12, sizes: ADULT_NARROW, base: 950 }),
  product({ id: "harbor-kids", code: "HAK", name: "Harbor Kids Flip Flop", category: "Flip Flops",
    colors: [["Navy", "NVY"], ["Aqua", "AQA"]],
    description: "Back strap and softer rubber for small feet.",
    collections: ["core"], isNew: false, rating: 4.5, reviewCount: 120, casePack: 12, sizes: KIDS, base: 700 }),
  product({ id: "dune-slide", code: "DUN", name: "Dune Slide", category: "Slides",
    colors: [["Sand", "SND"], ["Gray", "GRY"]],
    description: "Molded EVA slide with a contoured footbed. Pool, beach and after-sport.",
    collections: ["core"], isNew: false, rating: 4.4, reviewCount: 187, casePack: 6, sizes: ADULT, base: 1450 }),
  product({ id: "reef-runner", code: "REE", name: "Reef Runner Sandal", category: "Sandals",
    colors: [["Olive", "OLV"], ["Black", "BLK"]],
    description: "Adjustable webbing straps and a quick-dry sole.",
    collections: ["core"], isNew: false, rating: 4.3, reviewCount: 96, casePack: 6, sizes: ADULT, base: 2400 }),
  product({ id: "boardwalk-leather", code: "BOA", name: "Boardwalk Leather Sandal", category: "Sandals",
    colors: [["Tan", "TAN"]],
    description: "Full-grain leather straps on a cork footbed.",
    collections: ["resort"], isNew: false, rating: 4.8, reviewCount: 64, casePack: 4, sizes: ADULT_NARROW, base: 3900 }),
  product({ id: "saltmarsh-espadrille", code: "SAL", name: "Saltmarsh Espadrille", category: "Espadrilles",
    colors: [["Natural", "NAT"], ["Navy Stripe", "NST"]],
    description: "Jute-wrapped sole with a cotton canvas upper.",
    collections: ["resort"], isNew: false, rating: 4.2, reviewCount: 51, casePack: 4, sizes: ADULT_NARROW, base: 3200 }),
  product({ id: "cabin-slipper", code: "CAB", name: "Cabin Fleece Slipper", category: "Slippers",
    colors: [["Heather Gray", "HGR"]],
    description: "Fleece-lined slipper with a rubber flip flop outsole for the off-season floor.",
    collections: ["core"], isNew: false, rating: 4.5, reviewCount: 58, casePack: 6, sizes: ADULT, base: 2100 }),
  product({ id: "breakwater-sport", code: "BRK", name: "Breakwater Sport Sandal", category: "Sandals",
    colors: [["Gray", "GRY"], ["Black", "BLK"]],
    description: "New for the season: three-point strap and a lug outsole for trail-to-beach.",
    collections: ["new-season"], isNew: true, rating: 4.9, reviewCount: 18, casePack: 6, sizes: ADULT, base: 2900 }),
  product({ id: "lagoon-platform", code: "LAG", name: "Lagoon Platform Flip Flop", category: "Flip Flops",
    colors: [["Coral", "CRL"], ["White", "WHT"]],
    description: "New for the season: 1.5 in. platform flip flop with a printed footbed.",
    collections: ["new-season"], isNew: true, rating: 4.6, reviewCount: 9, casePack: 6, sizes: ADULT_NARROW, base: 1800 }),
  product({ id: "tide-boardshort", code: "BSH", name: "Tide Board Shorts", category: "Swimwear", subcategory: "Board Shorts",
    colors: [["Navy", "NVY"]],
    description: "Quick-dry recycled polyester board shorts with a 17 in. outseam.",
    collections: ["resort"], isNew: false, rating: 4.1, reviewCount: 33, casePack: 4, sizes: APPAREL, base: 2200 }),
  product({ id: "coral-towel", code: "TOW", name: "Coral Stripe Beach Towel", category: "Accessories", subcategory: "Beach Towels",
    colors: [["Coral Stripe", "CRL"]],
    description: "Oversized cotton terry beach towel, 70 x 35 in., 1.4 lb.",
    collections: ["core"], isNew: false, rating: 4.5, reviewCount: 77, casePack: 6, sizes: ONE, base: 1600 }),
  product({ id: "driftwood-tote", code: "TOT", name: "Driftwood Canvas Tote", category: "Accessories", subcategory: "Bags",
    colors: [["Natural", "NAT"]],
    description: "Heavy canvas tote with a waterproof liner, 18 x 14 x 6 in.",
    collections: ["core"], isNew: false, rating: 4.4, reviewCount: 45, casePack: 6, sizes: ONE, base: 1300 }),
];

export const contracts: Contract[] = [
  { id: "ct-harborview", organizationId: "org-harborview", name: "Harborview Supermarkets - 2027 Supply Agreement",
    priceListId: "pl-supermarket", collections: ["core", "new-season"],
    paymentTerms: ["Net 30 (invoice)", "Promissory note, 60 days"], tradePolicy: "2", creditLimit: 25_000_000 },
  { id: "ct-sunbelt", organizationId: "org-sunbelt", name: "Sunbelt Grocery Co. - 2027 Supply Agreement",
    priceListId: "pl-grocery", collections: ["core"],
    paymentTerms: ["Net 45 (invoice)", "Promissory note, 60 days"], tradePolicy: "3", creditLimit: 40_000_000 },
  { id: "ct-corner", organizationId: "org-corner", name: "Corner Surf & Sundries - Open Account",
    priceListId: "pl-neighborhood", collections: ["core", "resort"],
    paymentTerms: ["Net 15 (invoice)"], tradePolicy: "4", creditLimit: 1_500_000 },
  { id: "ct-franchise-214", organizationId: "org-franchise-214", name: "Franchise Agreement - Store #214",
    priceListId: "pl-franchise", collections: ["core", "resort", "new-season"],
    paymentTerms: ["Net 30 (invoice)", "Promissory note, 90 days"], tradePolicy: "5", creditLimit: 6_000_000 },
];

export const organizations: Organization[] = [
  { id: "org-harborview", name: "Harborview Supermarkets", contractId: "ct-harborview", profile: "Supermarket", region: "East", salesRepId: "u-rep-east" },
  { id: "org-sunbelt", name: "Sunbelt Grocery Co.", contractId: "ct-sunbelt", profile: "Grocery Chain", region: "West", salesRepId: "u-rep-west" },
  { id: "org-corner", name: "Corner Surf & Sundries", contractId: "ct-corner", profile: "Neighborhood Store", region: "East", salesRepId: "u-rep-east" },
  { id: "org-franchise-214", name: "Tidewalk Store #214 (Coastal Steps LLC)", contractId: "ct-franchise-214", profile: "Franchise Store", region: "West", salesRepId: "u-rep-west" },
];

export const orgUnits: OrgUnit[] = [
  { id: "ou-hv-hq", organizationId: "org-harborview", parentId: null, name: "Harborview HQ", kind: "HQ",
    address: { street: "100 Atlantic Ave", city: "Boston", state: "MA", zip: "02110" },
    costCenters: [{ id: "cc-hv-buy", code: "CC-1000", name: "Central Buying" }, { id: "cc-hv-seas", code: "CC-1100", name: "Seasonal Aisle" }],
    approvalLimit: 2_500_000, discountLimitPct: 12 },
  { id: "ou-hv-miami", organizationId: "org-harborview", parentId: "ou-hv-hq", name: "Store 018 - Miami Beach", kind: "Store",
    address: { street: "1200 Collins Ave", city: "Miami Beach", state: "FL", zip: "33139" },
    costCenters: [{ id: "cc-hv-mia", code: "CC-2018", name: "Store 018 Seasonal" }],
    approvalLimit: 500_000, discountLimitPct: 8 },
  { id: "ou-hv-myrtle", organizationId: "org-harborview", parentId: "ou-hv-hq", name: "Store 027 - Myrtle Beach", kind: "Store",
    address: { street: "900 N Ocean Blvd", city: "Myrtle Beach", state: "SC", zip: "29577" },
    costCenters: [{ id: "cc-hv-myr", code: "CC-2027", name: "Store 027 Seasonal" }],
    approvalLimit: 500_000, discountLimitPct: 8 },
  { id: "ou-sb-hq", organizationId: "org-sunbelt", parentId: null, name: "Sunbelt HQ", kind: "HQ",
    address: { street: "2 N Central Ave", city: "Phoenix", state: "AZ", zip: "85004" },
    costCenters: [{ id: "cc-sb-buy", code: "SB-100", name: "General Merchandise" }],
    approvalLimit: 3_000_000, discountLimitPct: 12 },
  { id: "ou-sb-denver", organizationId: "org-sunbelt", parentId: "ou-sb-hq", name: "Store 112 - Denver", kind: "Store",
    address: { street: "1600 Wewatta St", city: "Denver", state: "CO", zip: "80202" },
    costCenters: [{ id: "cc-sb-den", code: "SB-112", name: "Store 112 GM" }],
    approvalLimit: 600_000, discountLimitPct: 8 },
  { id: "ou-sb-abq", organizationId: "org-sunbelt", parentId: "ou-sb-hq", name: "Store 131 - Albuquerque", kind: "Store",
    address: { street: "400 Central Ave SW", city: "Albuquerque", state: "NM", zip: "87102" },
    costCenters: [{ id: "cc-sb-abq", code: "SB-131", name: "Store 131 GM" }],
    approvalLimit: 400_000, discountLimitPct: 8 },
  { id: "ou-corner", organizationId: "org-corner", parentId: null, name: "Corner Surf & Sundries - Ocean City", kind: "HQ",
    address: { street: "812 Boardwalk", city: "Ocean City", state: "NJ", zip: "08226" },
    costCenters: [{ id: "cc-corner", code: "MAIN", name: "Store" }],
    approvalLimit: 300_000, discountLimitPct: 5 },
  { id: "ou-fr-214", organizationId: "org-franchise-214", parentId: null, name: "Store #214 - Santa Monica", kind: "HQ",
    address: { street: "1400 Ocean Front Walk", city: "Santa Monica", state: "CA", zip: "90401" },
    costCenters: [{ id: "cc-fr-214", code: "F214", name: "Store #214" }],
    approvalLimit: 1_000_000, discountLimitPct: 10 },
];

export const users: User[] = [
  { id: "u-emma", name: "Emma Clarke", email: "emma.clarke@harborview.example", title: "Store Buyer, Store 018",
    roles: ["buyer"], organizationId: "org-harborview", orgUnitId: "ou-hv-miami" },
  { id: "u-marcus", name: "Marcus Reed", email: "marcus.reed@harborview.example", title: "Purchasing Manager",
    roles: ["org-admin", "approver", "buyer"], organizationId: "org-harborview", orgUnitId: "ou-hv-hq" },
  { id: "u-kai", name: "Kai Nakamura", email: "kai.nakamura@sunbeltgrocery.example", title: "Store Buyer, Store 112",
    roles: ["buyer"], organizationId: "org-sunbelt", orgUnitId: "ou-sb-denver" },
  { id: "u-priya", name: "Priya Shah", email: "priya.shah@sunbeltgrocery.example", title: "Head of General Merchandise",
    roles: ["org-admin", "approver", "buyer"], organizationId: "org-sunbelt", orgUnitId: "ou-sb-hq" },
  { id: "u-rosa", name: "Rosa Delgado", email: "rosa@cornersurf.example", title: "Owner",
    roles: ["org-admin", "approver", "buyer"], organizationId: "org-corner", orgUnitId: "ou-corner" },
  { id: "u-jamal", name: "Jamal Brooks", email: "jamal.brooks@coastalsteps.example", title: "Franchisee, Store #214",
    roles: ["org-admin", "approver", "buyer"], organizationId: "org-franchise-214", orgUnitId: "ou-fr-214" },
  { id: "u-rep-east", name: "Diego Alvarez", email: "diego.alvarez@tidewalk.example", phone: "(555) 010-2231", title: "Sales Rep, Northeast & Southeast",
    roles: ["sales-rep"], organizationId: null, orgUnitId: null, accountIds: ["org-harborview", "org-corner"] },
  { id: "u-rep-west", name: "Lauren Pike", email: "lauren.pike@tidewalk.example", phone: "(555) 010-4410", title: "Sales Rep, Mountain & Pacific",
    roles: ["sales-rep"], organizationId: null, orgUnitId: null, accountIds: ["org-sunbelt", "org-franchise-214"] },
  { id: "u-ops", name: "Sam Ortiz", email: "sam.ortiz@tidewalk.example", phone: "(555) 010-9000", title: "Customer Operations",
    roles: ["ops"], organizationId: null, orgUnitId: null, accountIds: organizationsIds() },
];

function organizationsIds() {
  return ["org-harborview", "org-sunbelt", "org-corner", "org-franchise-214"];
}

export const distributionCenters: DistributionCenter[] = [
  { id: "dc-east", name: "Tidewalk East DC", city: "Newburgh", state: "NY", serves: "East" },
  { id: "dc-west", name: "Tidewalk West DC", city: "Denver", state: "CO", serves: "West" },
];

export const quotaAllocations: QuotaAllocation[] = [
  { repId: "u-rep-east", productId: "breakwater-sport", allocated: 480 },
  { repId: "u-rep-east", productId: "lagoon-platform", allocated: 360 },
  { repId: "u-rep-west", productId: "breakwater-sport", allocated: 300 },
  { repId: "u-rep-west", productId: "lagoon-platform", allocated: 240 },
];

/** Pairs consumed season-to-date before this demo session (rep|product). */
export const quotaBaseline: Record<string, number> = {
  "u-rep-east|breakwater-sport": 330,
  "u-rep-east|lagoon-platform": 120,
  "u-rep-west|breakwater-sport": 60,
  "u-rep-west|lagoon-platform": 240,
};

function daysAgo(n: number, hour = 14) {
  const d = new Date(Date.UTC(2026, 11, 15, hour));
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString();
}

function line(productId: string, skuId: string, quantity: number, unitPrice: number, listUnitPrice: number, size: string, name: string) {
  return { productId, skuId, quantity, unitPrice, listUnitPrice, discountPct: 0, total: unitPrice * quantity,
    tierMinQuantity: 1, size, productName: name };
}

const W10 = "US W 9.5-10 / M 8.5-9";
const W11 = "US W 10.5-11 / M 9.5-10";
const W12 = "US W 11.5-12 / M 10.5-11";

export const seedOrders: Order[] = [
  {
    id: "TW-1048211", organizationId: "org-harborview", orgUnitId: "ou-hv-miami", costCenterId: "cc-hv-mia",
    placedBy: "u-emma", createdAt: daysAgo(21), paymentTerm: "Net 30 (invoice)", status: "delivered", distributionCenterId: "dc-east",
    lines: [
      line("harbor-classic", "TW-HAR-BLK-W10M9", 36, 903, 950, `Black, ${W10}`, "Harbor Classic Flip Flop"),
      line("harbor-classic", "TW-HAR-BLK-W11M10", 36, 903, 950, `Black, ${W11}`, "Harbor Classic Flip Flop"),
      line("dune-slide", "TW-DUN-SND-W11M10", 24, 1450, 1450, `Sand, ${W11}`, "Dune Slide"),
    ],
    subtotal: 72 * 950 + 24 * 1450, discountTotal: 72 * 47, total: 72 * 903 + 24 * 1450,
    tracking: { carrier: "UPS Freight", number: "1Z999AA10123456784", url: "https://www.ups.com/track?tracknum=1Z999AA10123456784" },
    invoice: { number: "INV-77120", issuedAt: daysAgo(19), amount: 72 * 903 + 24 * 1450, url: "/orders/TW-1048211/invoice" },
    history: [
      { at: daysAgo(21), status: "approved", note: "Auto-approved by buying policy" },
      { at: daysAgo(20), status: "handling", note: "Picking at Tidewalk East DC, Newburgh, NY" },
      { at: daysAgo(19), status: "invoiced", note: "Invoice INV-77120 issued" },
      { at: daysAgo(18), status: "shipped", note: "Handed to UPS Freight" },
      { at: daysAgo(15), status: "delivered", note: "Delivered to Store 018 - Miami Beach" },
    ],
    source: "mock",
  },
  {
    id: "TW-1049377", organizationId: "org-harborview", orgUnitId: "ou-hv-myrtle", costCenterId: "cc-hv-myr",
    placedBy: "u-marcus", createdAt: daysAgo(4), paymentTerm: "Net 30 (invoice)", status: "shipped", distributionCenterId: "dc-east",
    lines: [line("reef-runner", "TW-REE-OLV-W12M11", 48, 2280, 2400, `Olive, ${W12}`, "Reef Runner Sandal")],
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
    id: "TW-1049402", organizationId: "org-sunbelt", orgUnitId: "ou-sb-abq", costCenterId: "cc-sb-abq",
    placedBy: "u-priya", createdAt: daysAgo(2), paymentTerm: "Net 45 (invoice)", status: "handling", distributionCenterId: "dc-west",
    lines: [line("dune-slide", "TW-DUN-GRY-W10M9", 60, 1337, 1407, `Gray, ${W10}`, "Dune Slide")],
    subtotal: 60 * 1407, discountTotal: 60 * 70, total: 60 * 1337,
    history: [
      { at: daysAgo(2), status: "approved", note: "Auto-approved by buying policy" },
      { at: daysAgo(1), status: "handling", note: "Picking at Tidewalk West DC, Denver, CO" },
    ],
    source: "mock",
  },
  {
    id: "TW-1049455", organizationId: "org-sunbelt", orgUnitId: "ou-sb-denver", costCenterId: "cc-sb-den",
    placedBy: "u-kai", createdAt: daysAgo(1), paymentTerm: "Net 45 (invoice)", status: "pending-approval", distributionCenterId: "dc-west",
    lines: [
      line("reef-runner", "TW-REE-OLV-W11M10", 168, 2002, 2328, `Olive, ${W11}`, "Reef Runner Sandal"),
      line("reef-runner", "TW-REE-OLV-W12M11", 168, 2002, 2328, `Olive, ${W12}`, "Reef Runner Sandal"),
    ],
    subtotal: 336 * 2328, discountTotal: 336 * 326, total: 336 * 2002,
    approval: { reason: "Order total $6,726.72 exceeds the unit limit of $6,000.00" },
    history: [{ at: daysAgo(1), status: "pending-approval", note: "Held by buying policy: amount over unit limit" }],
    source: "mock",
  },
  {
    id: "TW-1047980", organizationId: "org-franchise-214", orgUnitId: "ou-fr-214", costCenterId: "cc-fr-214",
    placedBy: "u-jamal", createdAt: daysAgo(30), paymentTerm: "Net 30 (invoice)", status: "delivered", distributionCenterId: "dc-west",
    lines: [
      line("harbor-classic", "TW-HAR-NVY-W10M9", 60, 812, 855, `Navy, ${W10}`, "Harbor Classic Flip Flop"),
      line("harbor-classic", "TW-HAR-NVY-W11M10", 60, 812, 855, `Navy, ${W11}`, "Harbor Classic Flip Flop"),
    ],
    subtotal: 120 * 855, discountTotal: 120 * 43, total: 120 * 812,
    tracking: { carrier: "UPS Ground", number: "1Z999AA10123450001", url: "https://www.ups.com/track?tracknum=1Z999AA10123450001" },
    invoice: { number: "INV-76802", issuedAt: daysAgo(29), amount: 120 * 812, url: "/orders/TW-1047980/invoice" },
    history: [
      { at: daysAgo(30), status: "approved", note: "Auto-approved by buying policy" },
      { at: daysAgo(29), status: "invoiced", note: "Invoice INV-76802 issued" },
      { at: daysAgo(29), status: "shipped", note: "Handed to UPS Ground" },
      { at: daysAgo(27), status: "delivered", note: "Delivered to Store #214 - Santa Monica" },
    ],
    source: "mock",
  },
];

export const seedQuotes: Quote[] = [
  {
    id: "Q-2041", name: "Summer resort wall - Ocean City", organizationId: "org-corner", orgUnitId: "ou-corner",
    createdBy: "u-rosa", createdAt: daysAgo(3), status: "countered",
    lines: [
      { productId: "boardwalk-leather", skuId: "TW-BOA-TAN-W8M7", quantity: 24 },
      { productId: "boardwalk-leather", skuId: "TW-BOA-TAN-W9M8", quantity: 24 },
      { productId: "saltmarsh-espadrille", skuId: "TW-SAL-NAT-W9M8", quantity: 24 },
    ],
    requestedDiscountPct: 15, discountPct: 7,
    notes: [
      { at: daysAgo(3), by: "u-rosa", text: "Opening a resort wall for Memorial Day. Can we get 15% on this set?" },
      { at: daysAgo(2), by: "u-rep-east", text: "Tier pricing already applies at 48+ pairs per style. I can add 7% on top if you confirm by Friday." },
    ],
  },
];
