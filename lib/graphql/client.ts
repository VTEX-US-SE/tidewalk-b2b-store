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

export type AuthCode =
  | "INVALID_CREDENTIALS"
  | "INVALID_CODE"
  | "PASSWORD_REUSED"
  | "WEAK_PASSWORD"
  | "BLOCKED"
  | "NO_CONTACT"
  | "NOT_LINKED"
  | "THROTTLED"
  | "EXPIRED"
  | "UNAVAILABLE"
  | "NO_FLOW"
  | "BAD_REQUEST";
export type AuthResponse = {
  ok: boolean;
  error?: string;
  code?: AuthCode;
  maskedEmail?: string | null;
  nextStep?: "PasswordLogIn" | "CreatePassword";
};
export type LoginResult = AuthResponse;

async function authPost(path: string, body: Record<string, string>): Promise<AuthResponse> {
  try {
    const res = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, maskedEmail: json.maskedEmail ?? null, nextStep: json.nextStep };
    return { ok: false, error: json.error ?? "Something went wrong. Try again.", code: json.code };
  } catch {
    return { ok: false, error: "Network error. Check your connection and try again.", code: "UNAVAILABLE" };
  }
}

/** Step 1: who is signing in? Returns nextStep (PasswordLogIn, or CreatePassword after emailing a code). */
export const identify = (loginOrEmail: string) => authPost("/api/auth/signin", { login: loginOrEmail });

/** Username/email + password. */
export const login = (loginOrEmail: string, password: string) => authPost("/api/auth/login", { login: loginOrEmail, password });

/** Emails a single-use code to create or reset the password. */
export const sendAccessCode = (loginOrEmail: string) => authPost("/api/auth/code", { login: loginOrEmail });

/** Sets a new password with the emailed code and signs in. */
export const resetPassword = (code: string, newPassword: string) => authPost("/api/auth/reset-password", { code, newPassword });

/** Switches the session to another contract (organization) of the buyer's unit. */
export const switchContract = (customerId: string) => authPost("/api/auth/contract", { customerId });

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
}

/** Formats integer cents (B2B fields) for display. */
export function formatCents(cents: number, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}
