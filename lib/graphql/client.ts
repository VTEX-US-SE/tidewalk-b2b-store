// Browser-side helpers for Client Components. No secrets, no server imports.
//
//   const { cart } = await gql<{ cart: B2BCart }>(CART_QUERY);
//   await gql(CART_ADD_MUTATION, { items: [{ skuId: "31", quantity: 6 }] });
//   window.location.href = "/api/checkout";          // hosted checkout hand-off

export class GraphQLRequestError extends Error {
  constructor(
    message: string,
    /** 401 = logged out, 403 = not allowed, 404 = not found, 400 = invalid input, 500 = other. */
    public status: number,
    public errors: { message: string; extensions?: { status?: number; type?: string } }[] = [],
  ) {
    super(message);
    this.name = "GraphQLRequestError";
  }
}

export async function gql<T = Record<string, unknown>>(
  query: string,
  variables?: Record<string, unknown>,
  init?: { signal?: AbortSignal },
): Promise<T> {
  const res = await fetch("/api/graphql", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: init?.signal,
  });
  let body: { data?: T; errors?: GraphQLRequestError["errors"] };
  try {
    body = await res.json();
  } catch {
    throw new GraphQLRequestError(`GraphQL request failed (${res.status})`, res.status || 500);
  }
  if (body.errors?.length) {
    const first = body.errors[0];
    throw new GraphQLRequestError(first.message, first.extensions?.status ?? 500, body.errors);
  }
  if (!res.ok || !body.data) throw new GraphQLRequestError(`GraphQL request failed (${res.status})`, res.status || 500);
  return body.data;
}

export type LoginResult = { ok: true } | { ok: false; error: string; code?: "INVALID_CREDENTIALS" | "BLOCKED" | "UNAVAILABLE" };

/** Username (Buyer Portal) or email + password. Sets the httpOnly auth cookie. */
export async function login(loginOrEmail: string, password: string): Promise<LoginResult> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: loginOrEmail, password }),
  });
  if (res.ok) return { ok: true };
  const body = await res.json().catch(() => ({}));
  return { ok: false, error: body.error ?? "Login failed", code: body.code };
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
}

/** Formats integer cents (B2B fields) for display. */
export function formatCents(cents: number, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}
