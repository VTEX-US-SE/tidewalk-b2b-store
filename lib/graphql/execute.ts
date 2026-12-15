import "server-only";

import { execute, parse, type DocumentNode } from "graphql";
import { cookies, headers } from "next/headers";

import { createContext } from "./context";
import { getSchema } from "./schema";

const documents = new Map<string, DocumentNode>();

/**
 * Runs a GraphQL operation in-process from Server Components / Server Actions,
 * as the current shopper (forwards the request cookies). Server Components
 * cannot set cookies: run cart mutations through /api/graphql or a Server Action.
 */
export async function executeGraphQL<T = Record<string, unknown>>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const cookieStore = await cookies();
  const h = await headers();
  const ctx = await createContext({
    cookie: cookieStore.toString(),
    "user-agent": h.get("user-agent") ?? "",
    "accept-language": h.get("accept-language") ?? "",
  });
  let document = documents.get(query);
  if (!document) {
    document = parse(query);
    documents.set(query, document);
  }
  const result = await execute({ schema: getSchema(), document, variableValues: variables, contextValue: ctx });
  if (result.errors?.length) {
    const err = result.errors[0];
    const status = (err.originalError as { extensions?: { status?: number } } | undefined)?.extensions?.status;
    throw Object.assign(new Error(err.message), { status: status ?? 500 });
  }
  // graphql-js builds null-prototype objects; RSC only serializes plain ones to Client Components.
  return JSON.parse(JSON.stringify(result.data)) as T;
}
