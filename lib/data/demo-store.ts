import type { CartLine, Order, Quote, SavedCart } from "../domain/types";

/**
 * @deprecated There is no local demo state any more: carts, lists, quotes,
 * orders and approvals live in VTEX behind the BFF. This read-only empty stub
 * keeps older components compiling until they move to the BFF.
 */
interface DemoState {
  carts: Map<string, CartLine[]>;
  savedCarts: SavedCart[];
  wishlists: Map<string, Set<string>>;
  quotes: Quote[];
  orders: Order[];
  quotaBaseline: Map<string, number>;
}

/** @deprecated Always empty; a fresh object per call so nothing accumulates. */
export function demo(): DemoState {
  return { carts: new Map(), savedCarts: [], wishlists: new Map(), quotes: [], orders: [], quotaBaseline: new Map() };
}
