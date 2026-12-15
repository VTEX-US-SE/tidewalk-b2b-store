import "server-only";

import { GraphqlVtexSchema } from "@faststore/api";
import { mergeResolvers, mergeTypeDefs } from "@graphql-tools/merge";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { GraphQLScalarType, type GraphQLSchema } from "graphql";

import { commerceResolvers } from "./resolvers/commerce";
import { organizationResolvers } from "./resolvers/organization";
import { productResolvers } from "./resolvers/product";
import { prospectResolvers } from "./resolvers/prospects";
import { quoteResolvers } from "./resolvers/quotes";
import { savedCartResolvers } from "./resolvers/saved-carts";
import { searchResolvers } from "./resolvers/search";
import { thirdPartyTypeDefs, vtexTypeDefs } from "./typeDefs";

// Same composition as FastStore core (`getFinalAPISchema`):
//   native VTEX schema + our extensions → executable schema → merged back into
//   the native one. In the merge our resolvers win, which is how the native
//   `listUserQuotes` is replaced by the organization-scoped version.

const JSONScalar = new GraphQLScalarType({ name: "JSON", serialize: (v) => v, parseValue: (v) => v });

let schema: GraphQLSchema | null = null;

export function getSchema(): GraphQLSchema {
  if (schema) return schema;
  const typeDefs = mergeTypeDefs([GraphqlVtexSchema(), vtexTypeDefs, thirdPartyTypeDefs]);
  const extensions = makeExecutableSchema({
    typeDefs,
    resolvers: mergeResolvers([
      { JSON: JSONScalar },
      productResolvers,
      organizationResolvers,
      commerceResolvers,
      quoteResolvers,
      savedCartResolvers,
      searchResolvers,
      prospectResolvers,
    ]) as never,
  });
  schema = GraphqlVtexSchema(extensions);
  return schema;
}
