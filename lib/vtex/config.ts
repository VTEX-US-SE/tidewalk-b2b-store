import "server-only";

import { buildHostedCheckoutUrl } from "./checkout-url";

// VTEX account configuration, read from server-side env vars only.
// Mirrors `vtexEnv.ts` / `discovery.config.js` from the FastStore reference
// (faststore-usb2bstore), without the FastStore build tooling.

export interface VtexConfig {
  account: string;
  environment: string;
  workspace: string;
  salesChannel: string;
  locale: string;
  currency: { code: string; symbol: string };
  country: string;
  /** https://{account}.myvtex.com — IO apps, Buyer Portal BFF, VTEX ID, hosted checkout */
  myvtexUrl: string;
  /** https://{account}.{environment}.com.br — core commerce APIs */
  commerceUrl: string;
  /** Buyer Portal storefront BFF used by @vtex/faststore-plugin-buyer-portal */
  buyerPortalUrl: string;
}

let cached: VtexConfig | null = null;

export function getVtexConfig(): VtexConfig {
  if (cached) return cached;
  const account = process.env.VTEX_ACCOUNT?.trim();
  if (!account) throw new Error("VTEX_ACCOUNT is not set");
  if (!/^[a-z0-9-]+$/i.test(account)) throw new Error("VTEX_ACCOUNT has an invalid format");

  const environment = process.env.VTEX_ENVIRONMENT?.trim() || "vtexcommercestable";
  const workspace = process.env.VTEX_WORKSPACE?.trim() || "master";
  const myvtexHost = workspace === "master" ? `${account}.myvtex.com` : `${workspace}--${account}.myvtex.com`;
  const myvtexUrl = `https://${myvtexHost}`;

  cached = {
    account,
    environment,
    workspace,
    salesChannel: process.env.VTEX_SALES_CHANNEL?.trim() || "1",
    locale: process.env.VTEX_LOCALE?.trim() || "en-US",
    currency: { code: "USD", symbol: "$" },
    country: "USA",
    myvtexUrl,
    commerceUrl: `https://${account}.${environment}.com.br`,
    buyerPortalUrl: `${myvtexUrl}/_v/store-front`,
  };
  return cached;
}

/** True when the app is configured to talk to VTEX (account set). */
export function isVtexConfigured(): boolean {
  if (process.env.DATA_SOURCE === "mock") return false;
  return Boolean(process.env.VTEX_ACCOUNT?.trim());
}

/** App key headers for calls that must not run as the shopper. Never send these to the browser. */
export function getAppKeyHeaders(): Record<string, string> {
  const appKey = process.env.VTEX_APP_KEY;
  const appToken = process.env.VTEX_APP_TOKEN;
  if (!appKey || !appToken) throw new Error("VTEX_APP_KEY and VTEX_APP_TOKEN must be set");
  return { "X-VTEX-API-AppKey": appKey, "X-VTEX-API-AppToken": appToken };
}

/** Hosted checkout URL for an orderForm (standard VTEX checkout on myvtex.com). */
export function hostedCheckoutUrl(orderFormId: string): string {
  const { account, workspace } = getVtexConfig();
  return buildHostedCheckoutUrl(account, orderFormId, workspace);
}

/** Test-only: reset memoized config after changing env vars. */
export function __resetVtexConfig() {
  cached = null;
}
