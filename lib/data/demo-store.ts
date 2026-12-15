import type { CartLine, Order, Quote, SavedCart } from "../domain/types";
import { quotaBaseline, seedOrders, seedQuotes } from "../mock/seed";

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
}

const g = globalThis as unknown as { __tidewalkDemo?: DemoState };

function fresh(): DemoState {
  return {
    carts: new Map([
      ["u-emma", [
        { productId: "harbor-classic", skuId: "TW-HAR-BLK-W9M8", quantity: 12 },
        { productId: "harbor-classic", skuId: "TW-HAR-BLK-W10M9", quantity: 18 },
      ]],
    ]),
    savedCarts: [
      { id: "SC-101", name: "Weekly flip flop replenishment", ownerId: "u-emma", createdAt: "2026-12-01T15:00:00.000Z",
        lines: [
          { productId: "harbor-classic", skuId: "TW-HAR-BLK-W9M8", quantity: 24 },
          { productId: "harbor-classic", skuId: "TW-HAR-BLK-W10M9", quantity: 24 },
          { productId: "harbor-slim", skuId: "TW-HAS-SND-W8M7", quantity: 12 },
        ] },
    ],
    wishlists: new Map([["u-emma", new Set(["breakwater-sport", "dune-slide"])]]),
    quotes: structuredClone(seedQuotes),
    orders: structuredClone(seedOrders),
    quotaBaseline: new Map(Object.entries(quotaBaseline)),
    seq: 1049500,
  };
}

export function demo(): DemoState {
  if (!g.__tidewalkDemo) g.__tidewalkDemo = fresh();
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
