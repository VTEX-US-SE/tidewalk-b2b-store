// Port of the reference store's StoreProduct extension
// (faststore-usb2bstore: src/graphql/vtex/resolvers/product.ts). Exposes the raw
// Intelligent Search item data B2B pages need: SKU matrix, case pack
// (unitMultiplier), sellers' offers and reference ids.

interface IsItem {
  name: string;
  itemId: string;
  images: unknown[];
  referenceId?: { Key: string; Value: string }[];
  ean?: string;
  variations?: unknown[];
  unitMultiplier?: number;
  sellers: {
    sellerId: string;
    sellerName: string;
    sellerDefault: boolean;
    commertialOffer: {
      AvailableQuantity: number;
      Price: number;
      ListPrice: number;
      spotPrice: number;
      PriceWithoutDiscount?: number;
    };
  }[];
}

interface StoreProductRoot {
  referenceId?: unknown;
  videos?: string[];
  isVariantOf: { properties?: unknown[]; description?: string; items: IsItem[] };
}

export const productResolvers = {
  StoreProduct: {
    properties: (root: StoreProductRoot) => root?.isVariantOf?.properties ?? [],
    description: (root: StoreProductRoot) => root?.isVariantOf?.description ?? "",
    items: (root: StoreProductRoot) =>
      (root?.isVariantOf?.items ?? []).map((item) => ({
        name: item.name,
        itemId: item.itemId,
        images: item.images ?? [],
        sellers: (item.sellers ?? []).map((seller) => ({
          commertialOffer: {
            AvailableQuantity: seller.commertialOffer.AvailableQuantity,
            Price: seller.commertialOffer.Price,
            ListPrice: seller.commertialOffer.ListPrice,
            spotPrice: seller.commertialOffer.spotPrice,
            PriceWithoutDiscount: seller.commertialOffer.PriceWithoutDiscount ?? null,
          },
          sellerId: seller.sellerId,
          sellerName: seller.sellerName,
          sellerDefault: seller.sellerDefault,
        })),
        referenceId: item.referenceId ?? [],
        ean: item.ean ?? null,
        variations: item.variations ?? [],
        unitMultiplier: item.unitMultiplier ?? 1,
      })),
    referenceId: (root: StoreProductRoot) => (Array.isArray(root?.referenceId) ? root.referenceId : []),
    videos: (root: StoreProductRoot) => root?.videos ?? [],
  },
};
