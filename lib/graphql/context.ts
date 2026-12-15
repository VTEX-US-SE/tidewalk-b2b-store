import "server-only";

import { GraphqlVtexContextFactory } from "@faststore/api";

import { getVtexConfig } from "@/lib/vtex/config";

// apiOptions for @faststore/api, as in the reference store's `server/options.ts`
// (built from discovery.config.js), read from env instead.

export function apiOptions() {
  const c = getVtexConfig();
  return {
    platform: "vtex" as const,
    account: c.account,
    environment: c.environment as "vtexcommercestable",
    subDomainPrefix: ["www"],
    hideUnavailableItems: false,
    incrementAddress: false,
    channel: JSON.stringify({ salesChannel: Number(c.salesChannel), regionId: "" }),
    locale: c.locale,
    flags: { enableOrderFormSync: true, enableUnavailableItemsOnCart: false },
    OTEL_ENABLED: false,
  };
}

type ContextFactory = Awaited<ReturnType<typeof GraphqlVtexContextFactory>>;
let factory: Promise<ContextFactory> | null = null;

/** FastStore GraphQL context for one request (clients, loaders, storage.cookies). */
export async function createContext(headers: Record<string, string>) {
  factory ??= GraphqlVtexContextFactory(apiOptions() as never);
  return (await factory)({ headers });
}
