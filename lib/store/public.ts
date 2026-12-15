import "server-only";

import { execute, parse } from "graphql";
import { cacheLife } from "next/cache";

import { createContext } from "@/lib/graphql/context";
import { getSchema } from "@/lib/graphql/schema";

/**
 * Public catalog reads (category tree, listings, product pages) through the
 * GraphQL API without shopper cookies, cached across requests. Shopper-specific
 * data (cart, quotes, contract tiers...) never goes through here.
 */
export async function gqlPublic<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  "use cache";
  cacheLife("minutes");
  const contextValue = await createContext({});
  const result = await execute({ schema: getSchema(), document: parse(query), variableValues: variables, contextValue });
  if (result.errors?.length) throw new Error(result.errors[0].message);
  return JSON.parse(JSON.stringify(result.data)) as T;
}

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  children: CategoryNode[];
}

/** Category tree without the account's placeholder "Category" node. */
export async function getCategories(): Promise<CategoryNode[]> {
  const data = await gqlPublic<{ categoryTree: CategoryNode[] }>(
    `query { categoryTree(levels: 3) { id name slug children { id name slug children { id name slug children { id } } } } }`,
  );
  return data.categoryTree.filter((c) => c.name.toLowerCase() !== "category" && c.slug !== "/category");
}
