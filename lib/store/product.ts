// Pure view mappers for FastStore product payloads (client + server safe).

export interface RawProductCard {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: { name: string };
  unitMultiplier?: number | null;
  image: { url: string; alternateName: string }[];
  offers: {
    lowPrice: number;
    highPrice: number;
    offers: { price: number; listPrice: number; availability: string; quantity: number; seller: { identifier: string } }[];
  };
  isVariantOf: { productGroupID: string; name: string };
}

export interface ProductCardView {
  productId: string;
  skuId: string;
  slug: string;
  href: string;
  name: string;
  brand: string;
  image: string | null;
  imageAlt: string;
  /** Decimal currency units. */
  price: number | null;
  listPrice: number | null;
  inStock: boolean;
  casePack: number;
  seller: string;
}

export const productHref = (slug: string) => `/${slug}/p`;

export function toProductCard(p: RawProductCard): ProductCardView {
  const offer = p.offers?.offers?.[0];
  const inStock = Boolean(offer && /InStock/i.test(offer.availability));
  return {
    productId: p.isVariantOf?.productGroupID ?? p.id,
    skuId: p.sku,
    slug: p.slug,
    href: productHref(p.slug),
    name: p.isVariantOf?.name || p.name,
    brand: p.brand?.name ?? "",
    image: p.image?.[0]?.url ?? null,
    imageAlt: p.image?.[0]?.alternateName || p.name,
    price: offer && offer.price > 0 ? offer.price : null,
    listPrice: offer && offer.listPrice > offer.price ? offer.listPrice : null,
    inStock,
    casePack: p.unitMultiplier && p.unitMultiplier > 0 ? p.unitMultiplier : 1,
    seller: offer?.seller?.identifier ?? "1",
  };
}

/** One card per product group (Intelligent Search returns one node per SKU). */
export function uniqueByProduct(cards: ProductCardView[]): ProductCardView[] {
  const seen = new Set<string>();
  return cards.filter((c) => (seen.has(c.productId) ? false : (seen.add(c.productId), true)));
}

export const formatMoney = (units: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(units);
export const formatCents = (cents: number, currency = "USD") => formatMoney(cents / 100, currency);
export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric", timeZone: "UTC" }) : "—";

/** English labels for Intelligent Search facet keys (the account returns pt-BR labels). */
export const FACET_LABELS: Record<string, string> = {
  "category-1": "Department",
  "category-2": "Category",
  "category-3": "Subcategory",
  "category-4": "Type",
  brand: "Brand",
  price: "Price",
  color: "Color",
  size: "Size",
  tamanho: "Size",
  cor: "Color",
};
