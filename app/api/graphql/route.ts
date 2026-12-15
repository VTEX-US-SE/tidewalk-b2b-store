import { handleGraphQL } from "@/lib/graphql/server";

// GraphQL entry point (FastStore VTEX schema + B2B extensions).
// Runs on the Node.js runtime; responses are per-shopper and never cached.

export async function GET(request: Request) {
  return handleGraphQL(request);
}

export async function POST(request: Request) {
  return handleGraphQL(request);
}
