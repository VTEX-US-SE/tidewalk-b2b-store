import "server-only";

/**
 * Minimal VTEX REST client. Server-only: the app key/token are read from the
 * environment at call time and never leave the server.
 *
 * This client exposes GET only. The demo never writes to a VTEX account; all
 * mutations (carts, quotes, approvals, quotas) stay in the local demo store.
 * See docs/VTEX_APIS.md for the endpoints that would carry writes.
 */
export interface VtexConfig {
  account: string;
  environment: string;
  appKey: string;
  appToken: string;
  salesChannel: string;
  locale: string;
}

export function vtexConfig(): VtexConfig | null {
  const account = process.env.VTEX_ACCOUNT?.trim();
  const appKey = process.env.VTEX_APP_KEY?.trim();
  const appToken = process.env.VTEX_APP_TOKEN?.trim();
  if (!account || !appKey || !appToken) return null;
  return {
    account,
    environment: process.env.VTEX_ENVIRONMENT?.trim() || "vtexcommercestable",
    appKey,
    appToken,
    salesChannel: process.env.VTEX_SALES_CHANNEL?.trim() || "1",
    locale: process.env.VTEX_LOCALE?.trim() || "en-US",
  };
}

export class VtexError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly path: string,
  ) {
    super(message);
  }
}

/** Base URL of the account's commerce host, e.g. https://acme.vtexcommercestable.com.br */
export function accountHost(cfg: VtexConfig): string {
  return `https://${cfg.account}.${cfg.environment}.com.br`;
}

/** Base URL used by APIs served from api.vtex.com (e.g. Pricing). */
export function apiVtexHost(cfg: VtexConfig): string {
  return `https://api.vtex.com/${cfg.account}`;
}

export async function vtexGet<T>(
  cfg: VtexConfig,
  url: string,
  init: { headers?: Record<string, string>; timeoutMs?: number } = {},
): Promise<T> {
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "X-VTEX-API-AppKey": cfg.appKey,
      "X-VTEX-API-AppToken": cfg.appToken,
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(init.timeoutMs ?? 8000),
  });
  if (!res.ok) {
    // Never echo headers or credentials in the error.
    throw new VtexError(`VTEX GET ${new URL(url).pathname} failed with ${res.status}`, res.status, new URL(url).pathname);
  }
  if (res.status === 204) return null as T;
  return (await res.json()) as T;
}
