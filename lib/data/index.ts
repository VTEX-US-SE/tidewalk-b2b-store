import "server-only";
import { vtexConfig } from "../vtex/http";
import { mockAdapter } from "./mock-adapter";
import { createPublicSearchAdapter } from "./public-search-adapter";
import type { DataPort } from "./port";
import { createVtexAdapter } from "./vtex-adapter";

/**
 * Picks the adapter from the environment. DATA_SOURCE=mock forces mock;
 * account + app key + app token use the VTEX APIs (to be retired for the BFF);
 * DATA_SOURCE=vtex-public opts in to the account's public Intelligent Search
 * ranking over the local catalog. Default: mock (dump + b2b-seed.json).
 * Slot for a BFF adapter: when BFF_URL is set, a `bff` adapter implementing
 * DataPort (lib/bff/client.ts) takes precedence over these three.
 * Read per call (not at module load) so builds never need env vars.
 */
export function getData(): DataPort {
  if (process.env.DATA_SOURCE?.trim() === "mock") return mockAdapter;
  const cfg = vtexConfig();
  if (cfg) return createVtexAdapter(cfg);
  const account = process.env.VTEX_ACCOUNT?.trim();
  if (account && process.env.DATA_SOURCE?.trim() === "vtex-public") {
    return createPublicSearchAdapter({
      account,
      environment: process.env.VTEX_ENVIRONMENT?.trim() || "vtexcommercestable",
      locale: process.env.VTEX_LOCALE?.trim() || "en-US",
    });
  }
  return mockAdapter;
}

export function vtexAccountName(): string | null {
  return process.env.VTEX_ACCOUNT?.trim() || null;
}
