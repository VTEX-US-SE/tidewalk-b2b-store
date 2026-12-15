import type { CartLine, Order, Quote, SavedCart } from "../domain/types";
import { world } from "../mock/world";

/**
 * Mutable demo state: carts, saved carts, wishlists, quotes, demo orders and
 * approvals. Kept in server memory (one copy per server process) in BOTH
 * modes, so the demo never writes to a VTEX account.
 *
 * Limitation: on Vercel each serverless instance has its own memory and
 * instances are recycled, so this state is not shared or durable there.
 * For a multi-day demo, back it with Master Data v2 or a KV store.
 */
interface DemoState {
  carts: Map<string, CartLine[]>;
  savedCarts: SavedCart[];
  wishlists: Map<string, Set<string>>;
  quotes: Quote[];
  orders: Order[];
  /** Pairs already consumed per rep+product before this demo session (season to date). */
  quotaBaseline: Map<string, number>;
  seq: number;
  /** The world this state was seeded from; a reloaded world (new seed, dev reload) reseeds. */
  world: unknown;
}

const g = globalThis as unknown as { __tidewalkDemo?: DemoState };

function fresh(): DemoState {
  const w = world();
  return {
    carts: new Map(Object.entries(structuredClone(w.carts))),
    savedCarts: structuredClone(w.savedCarts),
    wishlists: new Map(Object.entries(w.wishlists).map(([k, v]) => [k, new Set(v)])),
    quotes: structuredClone(w.quotes),
    orders: structuredClone(w.orders),
    quotaBaseline: new Map(Object.entries(w.quotaBaseline)),
    seq: 1049500,
    world: w,
  };
}

export function demo(): DemoState {
  if (!g.__tidewalkDemo || g.__tidewalkDemo.world !== world()) g.__tidewalkDemo = fresh();
  return g.__tidewalkDemo;
}

export function resetDemo() {
  g.__tidewalkDemo = fresh();
}

export function nextId(prefix: string): string {
  const s = demo();
  s.seq += 1;
  return `${prefix}-${s.seq}`;
}
