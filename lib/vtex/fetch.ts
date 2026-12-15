import "server-only";

import {
  BadRequestError,
  FastStoreError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@faststore/api";

import { getAppKeyHeaders, getVtexConfig } from "./config";
import { authCookieName, forwardableCookieHeader } from "./cookies";

/**
 * How a request authenticates against VTEX:
 * - `shopper`: forwards the shopper's VTEX cookies (auth token, segment, orderForm),
 *   so VTEX applies the buyer's own permissions, contract and prices. This is what
 *   the Buyer Portal plugin does for every call.
 * - `appKey`: server credentials. Only for APIs that reject shopper tokens, and the
 *   caller MUST scope results to the identity resolved from the shopper's session.
 * - `none`: public endpoints.
 */
export type VtexAuth =
  | { kind: "shopper"; cookieHeader: string; token: string | null }
  | { kind: "appKey" }
  | { kind: "none" };

/** `pricing` is https://api.vtex.com/{account} (Pricing API v2). */
export type VtexBase = "myvtex" | "commerce" | "buyerPortal" | "pricing";

export interface VtexRequest {
  base: VtexBase;
  path: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  /** Send `body` as application/x-www-form-urlencoded instead of JSON. */
  form?: boolean;
  auth: VtexAuth;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Receives raw Set-Cookie headers, e.g. to forward checkout cookies. */
  onSetCookie?: (setCookies: string[]) => void;
}

/** Error raised for non-2xx VTEX responses; carries status and the parsed body. */
export class VtexHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly url: string,
    readonly body: unknown,
  ) {
    super(message);
    this.name = "VtexHttpError";
  }
}

function baseUrl(base: VtexBase): string {
  const cfg = getVtexConfig();
  switch (base) {
    case "myvtex":
      return cfg.myvtexUrl;
    case "commerce":
      return cfg.commerceUrl;
    case "buyerPortal":
      return cfg.buyerPortalUrl;
    case "pricing":
      return `https://api.vtex.com/${cfg.account}`;
  }
}

export function buildUrl(base: VtexBase, path: string, query?: VtexRequest["query"]): string {
  const url = new URL(baseUrl(base) + (path.startsWith("/") ? path : `/${path}`));
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  return url.toString();
}

function authHeaders(auth: VtexAuth): Record<string, string> {
  if (auth.kind === "appKey") return getAppKeyHeaders();
  if (auth.kind === "shopper") {
    const headers: Record<string, string> = {};
    const cookie = forwardableCookieHeader(auth.cookieHeader);
    // Make sure the store auth cookie travels even if the incoming header was filtered.
    const name = authCookieName(getVtexConfig().account);
    const withAuth =
      auth.token && !cookie.includes(`${name}=`)
        ? [cookie, `${name}=${auth.token}`].filter(Boolean).join("; ")
        : cookie;
    if (withAuth) headers.Cookie = withAuth;
    // Do NOT also send the `VtexIdclientAutCookie` header: VTEX validates it separately and answers 401
    // for storefront tokens (checked on seglobal4: orderForm is 200 with the cookie, 401 with cookie+header).
    return headers;
  }
  return {};
}

/** Performs a VTEX request and returns the parsed body (JSON or text). */
export async function vtexFetch<T = unknown>(req: VtexRequest): Promise<T> {
  const url = buildUrl(req.base, req.path, req.query);
  const method = req.method ?? "GET";
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "tidewalk-b2b-store",
    ...authHeaders(req.auth),
    ...req.headers,
  };

  let body: BodyInit | undefined;
  if (req.body !== undefined) {
    if (req.form) {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      body = new URLSearchParams(req.body as Record<string, string>).toString();
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(req.body);
    }
  }

  const res = await fetch(url, {
    method,
    headers,
    body,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(req.timeoutMs ?? 15_000),
  });

  if (req.onSetCookie) {
    const setCookies = res.headers.getSetCookie?.() ?? [];
    if (setCookies.length) req.onSetCookie(setCookies);
  }

  const text = res.status === 204 ? "" : await res.text();
  let parsed: unknown = text;
  if (text && (res.headers.get("content-type") ?? "").includes("json")) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  } else if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    // Path only: never log query strings (may carry emails) or bodies (may carry PII).
    console.error(`[vtex] ${method} ${new URL(url).pathname} -> ${res.status}`);
    throw new VtexHttpError(`VTEX request failed with ${res.status}`, res.status, url, parsed);
  }
  return (parsed === "" ? undefined : parsed) as T;
}

/**
 * Converts any error into a FastStore error that is safe to send to the client:
 * keeps 400/401/403/404 semantics, masks everything else (no VTEX bodies leak).
 */
export function toClientError(error: unknown, label = "VTEX"): FastStoreError {
  if ((error as { name?: string })?.name === "FastStoreError") return error as FastStoreError;
  if (error instanceof VtexHttpError) {
    switch (error.status) {
      case 400:
      case 409:
      case 422:
        return new BadRequestError(vtexErrorMessage(error.body) ?? "The request was rejected");
      case 401:
        return new UnauthorizedError("Authentication required");
      case 403:
        return new ForbiddenError("You are not allowed to perform this action");
      case 404:
        return new NotFoundError("Not found");
    }
  }
  console.error(`[${label}]`, (error as Error)?.message ?? error);
  return new FastStoreError({ status: 500, type: "UnknownError" }, "Unable to complete the request");
}

/** Best-effort extraction of a user-facing message from VTEX error payloads (Quotes API `message`). */
function vtexErrorMessage(body: unknown): string | null {
  if (body && typeof body === "object") {
    const b = body as { message?: unknown; code?: unknown };
    if (typeof b.message === "string" && b.message.length < 300) {
      return typeof b.code === "string" ? `${b.code}: ${b.message}` : b.message;
    }
  }
  return null;
}
