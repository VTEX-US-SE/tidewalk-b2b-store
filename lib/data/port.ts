import type { Order, Product } from "../domain/types";

/** vtex-public: the account's public Intelligent Search; mock: no catalog configured. ("vtex" kept for type compatibility.) */
export type DataSource = "mock" | "vtex-public" | "vtex";

export interface CatalogQuery {
  /** Collections granted by the buyer's contract. */
  collections: string[];
  /** Trade policy (sales channel) of the buyer's contract. */
  tradePolicy: string;
  /** Price list (price table) of the buyer's contract. */
  priceListId: string;
  query?: string;
  category?: string;
}

export interface LiveOrgUnit {
  id: string;
  name: string;
  parentId: string | null;
}

/**
 * The read port. The mock adapter answers from local seed data; the VTEX
 * adapter answers from VTEX APIs and falls back to mock per call on error,
 * reporting which source answered.
 */
export interface DataPort {
  source: DataSource;
  searchProducts(q: CatalogQuery): Promise<{ products: Product[]; source: DataSource; error?: string }>;
  getProduct(id: string, q: CatalogQuery): Promise<{ product: Product | null; source: DataSource; error?: string }>;
  /** Orders that exist in the platform (OMS). Demo orders placed in this app are in the demo store. */
  listPlatformOrders(): Promise<{ orders: Order[]; source: DataSource; error?: string }>;
  /** Organization units as the platform knows them, or null when only mock data exists. */
  listPlatformOrgUnits(): Promise<{ units: LiveOrgUnit[] | null; source: DataSource; error?: string }>;
}
