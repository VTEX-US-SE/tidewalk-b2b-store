import "server-only";
import { vtexConfig } from "../vtex/http";
import { mockAdapter } from "./mock-adapter";
import type { DataPort } from "./port";
import { createVtexAdapter } from "./vtex-adapter";

/**
 * Picks the adapter from the environment. DATA_SOURCE=mock forces mock;
 * otherwise VTEX is used when account, app key and app token are all set.
 * Read per call (not at module load) so builds never need env vars.
 */
export function getData(): DataPort {
  if (process.env.DATA_SOURCE?.trim() === "mock") return mockAdapter;
  const cfg = vtexConfig();
  return cfg ? createVtexAdapter(cfg) : mockAdapter;
}

export function vtexAccountName(): string | null {
  return vtexConfig()?.account ?? null;
}
