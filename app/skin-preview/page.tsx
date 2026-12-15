import type { Metadata } from "next";
import "../site.css";
import {
  Accordion,
  AccountBar,
  Badge,
  Button,
  Carousel,
  CategoryTile,
  EditorialSplit,
  HeroBanner,
  PriceBlock,
  ProductTile,
  PromoBar,
  SectionTitle,
  SiteFooter,
  SiteHeader,
  SignInForm,
  EmptyState,
  TileGridSkeleton,
  PdpSkeleton,
  TableSkeleton,
  SizeSelector,
  Swatches,
  sampleCategories,
} from "@/components/site";
import { manrope } from "@/components/site/fonts";

export const metadata: Metadata = { title: "Skin preview" };

async function noopAction() {
  "use server";
}

const colors = [
  { name: "Black", hex: "#1a1a1e" },
  { name: "Coral", hex: "#fb6f5c" },
  { name: "Sand", hex: "#e8dcc4" },
  { name: "Navy", hex: "#22305a" },
  { name: "Mint", hex: "#9fd8c4" },
  { name: "Gold", hex: "#c9a64b" },
  { name: "White", hex: "#ffffff" },
];

const pack = (bg: string, fg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${bg}"/><g fill="${fg}"><ellipse cx="150" cy="205" rx="62" ry="150"/><ellipse cx="255" cy="205" rx="62" ry="150"/></g><g stroke="#f4f4f4" stroke-width="7" fill="none"><path d="M150 120 L110 190 M150 120 L190 190"/><path d="M255 120 L215 190 M255 120 L295 190"/></g></svg>`,
  )}`;
const life = (a: string, b: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>`,
  )}`;

const products = [
  { name: "Tidewalk Slim Classic", color: "#1a1a1e", price: 8.4, msrp: 24, badge: { label: "Bestseller", tone: "info" as const } },
  { name: "Tidewalk Square Flip-Flop", color: "#3b2a22", price: 9.1, msrp: 26 },
  { name: "Tidewalk Kids Shoreline", color: "#fb6f5c", price: 6.25, msrp: 18, badge: { label: "New", tone: "new" as const } },
  { name: "Tidewalk Men Top Max", color: "#22305a", price: 10.5, msrp: 30 },
  { name: "Tidewalk Platform Sandal", color: "#c9a64b", price: 12.8, msrp: 38, badge: { label: "-15% case deal", tone: "sale" as const } },
  { name: "Tidewalk Slide Comfort", color: "#9fd8c4", price: 11.0 },
];

export default function SkinPreview() {
  return (
    <div className={`tw-site ${manrope.variable}`} style={{ margin: "-24px -16px" }}>
      <div>
      <PromoBar
        messages={[
          { text: "Free freight on orders over $2,500.", link: { label: "Details", href: "/" } },
          "Spring 2027 sell-in is open: book by 01/31/2027.",
          "New: reorder in seconds with Quick order.",
        ]}
      />
      <SiteHeader
        categories={sampleCategories}
        cartCount={6}
        cart={{
          items: [
            { id: "l1", name: "Tidewalk Slim Classic", variant: "Black · assorted US 5–10", quantity: 4, unitLabel: "cases", total: 806.4, msrpTotal: 2304, image: pack("#f4f4f4", "#1a1a1e") },
            { id: "l2", name: "Tidewalk Kids Shoreline", variant: "Coral · US 11–3", quantity: 2, unitLabel: "cases", total: 300, image: pack("#f4f4f4", "#fb6f5c") },
          ],
          subtotal: 1106.4,
          removeAction: noopAction,
        }} accountLabel="Dana" wishlistHref="/lists" drawerLinks={[{ label: "Quick order", href: "/quick-order" }, { label: "Orders", href: "/orders" }]} />
      <AccountBar
        organization="FreshWay Markets"
        unit="Store #112 · Columbus, OH"
        profile="Grocery chain · Net 30"
        priceList="FreshWay 2027 contract"
        salesRep={{ name: "Marcus Lee", email: "marcus.lee@tidewalk.example" }}
        distributionCenter="Columbus, OH DC"
        personaGroups={[
          { label: "Buyers", personas: [{ id: "u1", name: "Dana Ruiz", title: "Buyer", organizationName: "FreshWay Markets", unitName: "Store #112" }] },
          { label: "Sales reps", personas: [{ id: "u9", name: "Marcus Lee", title: "Sales rep" }] },
        ]}
        currentPersonaId="u1"
        switchAction={noopAction}
        impersonating={{ customerName: "Corner Mart #7", stopAction: noopAction }}
      />
      </div>

      <HeroBanner
        priority
        eyebrow="Spring / Summer 2027"
        headline="Made for the walk to the water"
        sub="Book the new season for your stores. Case packs ship from four US distribution centers."
        ctas={[
          { label: "Shop women", href: "/catalog?category=women" },
          { label: "Shop men", href: "/catalog?category=men", variant: "light" },
        ]}
        image={{ src: life("#0e6e7e", "#e0674f"), alt: "" }}
      />

      <div className="tw-container tw-preview-section">
        <div className="tw-grid-tiles" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 0 }}>
          {[
            ["Women", "#b0563c"],
            ["Men", "#4a5b3c"],
            ["Kids", "#6c4a3a"],
            ["Slides", "#8d2f2a"],
          ].map(([l, c]) => (
            <CategoryTile key={l} label={l} href="/catalog" fallbackColor={c} />
          ))}
        </div>
      </div>

      <div className="tw-container tw-preview-section">
        <SectionTitle title="Bestsellers this week" action={{ label: "See all", href: "/catalog" }} />
        <Carousel label="Bestsellers" peek>
          {products.map((p) => (
            <ProductTile
              key={p.name}
              href="/catalog"
              name={p.name}
              image={{ src: pack("#f4f4f4", p.color) }}
              hoverImage={{ src: life(p.color, "#f4f4f4") }}
              swatches={colors}
              price={p.price}
              msrp={p.msrp}
              priceUnit="/ pair"
              badges={p.badge ? [p.badge] : undefined}
              meta="Case of 24 · sizes 5–10"
              wishlist={{ action: noopAction, productId: p.name, saved: p.name.includes("Kids") }}
            >
              <Button size="sm" block>
                Add case
              </Button>
            </ProductTile>
          ))}
        </Carousel>
      </div>

      <div className="tw-container tw-preview-section">
        <SectionTitle title="Grid" sub="Product tiles in a PLP grid (2 / 3 / 4 columns)." />
        <div className="tw-grid-tiles">
          {products.slice(0, 4).map((p) => (
            <ProductTile key={p.name} href="/catalog" name={p.name} image={{ src: pack("#f4f4f4", p.color) }} swatches={colors.slice(0, 3)} price={p.price} msrp={p.msrp} />
          ))}
        </div>
      </div>

      <div className="tw-container tw-preview-section">
        <EditorialSplit eyebrow="Wherever they're going" title="Stock the summer feeling" image={{ src: life("#e8dcc4", "#0e6e7e"), alt: "" }} cta={{ label: "See the seasonal assortment", href: "/catalog" }}>
          Pre-packed displays and size runs built for grocery aisles and neighborhood stores. Order by the case, restock by the pair.
        </EditorialSplit>
      </div>

      <div className="tw-container tw-preview-section" style={{ display: "grid", gap: 24 }}>
        <SectionTitle title="Atoms" />
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <Button>Add to bag</Button>
          <Button variant="secondary">Request quote</Button>
          <Button variant="dark">Checkout</Button>
          <Button variant="link" href="/">
            Size guide
          </Button>
          <Button size="sm">Small</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div style={{ maxWidth: 410, display: "grid", gap: 24 }}>
          <SizeSelector
            name="size"
            defaultValue="7"
            aside={<a href="#">Size chart</a>}
            note="Runs large: order one size down."
            sizes={["5", "6", "7", "8", "9", "10", "11", "12"].map((v) => ({ value: v, label: `US ${v}`, available: v !== "11" }))}
          />
          <Button variant="square" block>
            Add to bag
          </Button>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Badge>New</Badge>
          <Badge tone="sale">Sale</Badge>
          <Badge tone="info">Bestseller</Badge>
          <Badge tone="success">In stock</Badge>
          <Badge tone="neutral">Case of 24</Badge>
        </div>
        <div style={{ display: "flex", gap: 40, flexWrap: "wrap" }}>
          <PriceBlock net={8.4} msrp={24} label="Your price" unit="/ pair" showSavings size="lg" />
          <PriceBlock net={201.6} msrp={576} label="Case of 24" />
          <PriceBlock net={12} />
        </div>
        <Swatches swatches={colors.map((c, i) => ({ ...c, selected: i === 0, available: i !== 4 }))} size="lg" />
        <div style={{ maxWidth: 520 }}>
          <Accordion
            items={[
              { id: "desc", title: "Description", content: <p>Soft rubber footbed, textured sole, US sizes 5–12.</p>, defaultOpen: true },
              { id: "size", title: "Size guide", content: <p>Fits true to size. Half sizes round up.</p> },
              { id: "ship", title: "Shipping & case packs", content: <p>Ships in 3–5 business days from your serving DC.</p> },
            ]}
          />
        </div>
      </div>

      <div className="tw-container tw-preview-section" style={{ display: "grid", gap: 24 }}>
        <SectionTitle title="States" />
        <EmptyState kind="bff" resource="your orders" />
        <EmptyState kind="empty" resource="saved lists" action={{ label: "Browse the catalog", href: "/catalog" }} compact />
        <EmptyState kind="error" resource="quotes" retryHref="/skin-preview" action={{ label: "Contact your rep", href: "/organization" }} compact />
        <TileGridSkeleton count={4} />
        <PdpSkeleton />
        <TableSkeleton rows={4} columns={5} />
      </div>

      <div className="tw-container tw-preview-section">
        <SignInForm action={noopAction} error="That email and password don't match. Try again." defaultEmail="buyer@freshway.example" />
      </div>

      <SiteFooter />
    </div>
  );
}
