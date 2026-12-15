import "server-only";

import { isFastStoreError } from "@faststore/api";
import { GraphQLError } from "graphql";
import { createYoga } from "graphql-yoga";

import { rewriteSetCookie } from "@/lib/vtex/cookies";

import { createContext } from "./context";
import { getSchema } from "./schema";

type RequestCtx = { storage?: { cookies?: Map<string, { value: string; setCookie: string }> } };
// Yoga shallow-copies the server context into the GraphQL context, so the per-request
// context is handed back through a nested box (its reference survives the copy).
type Holder = { box: { ctx?: RequestCtx } };

const isDev = process.env.NODE_ENV !== "production";

export const yoga = createYoga<Holder>({
  schema: getSchema(),
  graphqlEndpoint: "/api/graphql",
  fetchAPI: { Response },
  graphiql: isDev,
  landingPage: false,
  // Only FastStore typed errors (400/401/403/404) reach the client; the rest is masked.
  maskedErrors: {
    maskError(error, message) {
      const original = error instanceof GraphQLError ? error.originalError : error;
      if (error instanceof GraphQLError && isFastStoreError(original)) return error;
      if (error instanceof GraphQLError && !original) return error; // validation/parse errors
      console.error("[graphql]", original instanceof Error ? original.message : error);
      return new GraphQLError(message);
    },
  },
  context: async ({ request, ...server }) => {
    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => (headers[k] = v));
    const ctx = await createContext(headers);
    (server as Partial<Holder>).box!.ctx = ctx as unknown as RequestCtx;
    return ctx;
  },
});

/** Same-origin check for cookie-authenticated requests (CSRF defense). */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients, same-origin GETs
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** Runs a GraphQL HTTP request and forwards VTEX cookies (cart, session) to the browser. */
export async function handleGraphQL(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  const holder: Holder = { box: {} };
  const res = await yoga.handleRequest(request, holder);
  const secure = new URL(request.url).protocol === "https:";
  const headers = new Headers(res.headers);
  for (const { setCookie } of holder.box.ctx?.storage?.cookies?.values() ?? []) {
    const rewritten = rewriteSetCookie(setCookie, secure);
    if (rewritten) headers.append("Set-Cookie", rewritten);
  }
  // Responses may carry personal data: never share-cache them.
  headers.set("Cache-Control", "private, no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
