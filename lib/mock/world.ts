import "server-only";
import type {
  CartLine, Contract, DistributionCenter, Order, Organization, OrgUnit, PriceList, QuotaAllocation, Quote, SavedCart, User,
} from "../domain/types";

/**
 * @deprecated The demo world is gone: organizations, users, contracts, orders
 * and everything B2B come from VTEX through the BFF. This empty stub only keeps
 * older components compiling until they move to the BFF; delete it with them.
 */
export interface World {
  source: "none";
  organizations: Organization[];
  contracts: Contract[];
  orgUnits: OrgUnit[];
  users: User[];
  priceLists: PriceList[];
  distributionCenters: DistributionCenter[];
  quotaAllocations: QuotaAllocation[];
  quotaBaseline: Record<string, number>;
  orders: Order[];
  quotes: Quote[];
  savedCarts: SavedCart[];
  carts: Record<string, CartLine[]>;
  wishlists: Record<string, string[]>;
  volumeTierLabels: { minQuantity: number; label: string }[];
}

const EMPTY: World = {
  source: "none",
  organizations: [], contracts: [], orgUnits: [], users: [], priceLists: [], distributionCenters: [],
  quotaAllocations: [], quotaBaseline: {}, orders: [], quotes: [], savedCarts: [], carts: {}, wishlists: {}, volumeTierLabels: [],
};

/** @deprecated Always empty. */
export function world(): World {
  return EMPTY;
}
