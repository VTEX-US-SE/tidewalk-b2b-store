import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { flowCookie, readFlow, signedInResponse } from "./auth-http";
import { identify, login, setPassword, switchContract } from "./clients/identity";

const COOKIE = "VtexIdclientAutCookie_seglobal4";
beforeAll(() => {
  process.env.VTEX_ACCOUNT = "seglobal4";
});
afterEach(() => vi.unstubAllGlobals());

function mockVtex(handler: (url: URL) => { status?: number; body?: unknown; setCookie?: string[] }) {
  const calls: { url: URL; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init: RequestInit = {}) => {
      const url = new URL(String(input));
      calls.push({ url, init });
      const r = handler(url);
      const headers = new Headers({ "content-type": "application/json" });
      for (const c of r.setCookie ?? []) headers.append("set-cookie", c);
      return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status ?? 200, headers });
    }),
  );
  return calls;
}
const success = (t: string) => ({ authStatus: "Success", expiresIn: 3600, authCookie: { Name: COOKIE, Value: t } });
const start = (url: URL) => url.pathname.endsWith("/pub/authentication/start");

describe("Authenticator login", () => {
  it("password login reads the token from the body (regression)", async () => {
    const calls = mockVtex((u) => (start(u) ? { status: 204, setCookie: ["_vss=V1"] } : { body: success("T") }));
    await expect(login("buyer1", "pw")).resolves.toMatchObject({ ok: true, token: "T", expiresInSeconds: 3600 });
    expect(calls[1].url.pathname).toBe("/api/authenticator/v1/pub/authentication/classic/validate");
    expect((calls[1].init.headers as Record<string, string>).Cookie).toBe("_vss=V1");
  });

  it("maps authStatus errors", async () => {
    let r: { status?: number; body?: unknown } = { body: { authStatus: "WrongCredentials" } };
    mockVtex((u) => (start(u) ? { status: 204, setCookie: ["_vss=V"] } : r));
    await expect(login("b", "x")).resolves.toEqual({ ok: false, reason: "INVALID_CREDENTIALS" });
    r = { status: 403, body: { authStatus: "InvalidB2BClaims" } };
    await expect(login("b", "x")).resolves.toEqual({ ok: false, reason: "NOT_LINKED" });
    r = { status: 429, body: {} };
    await expect(login("b", "x")).resolves.toEqual({ ok: false, reason: "THROTTLED" });
  });

  it("identify returns nextStep and the flow", async () => {
    mockVtex((u) => (start(u) ? { status: 204, setCookie: ["_vss=V2"] } : { body: { nextStep: "CreatePassword", maskedEmail: "b***@x.com" } }));
    await expect(identify("buyer1")).resolves.toMatchObject({ ok: true, nextStep: "CreatePassword", flow: { vss: "V2", login: "buyer1" } });
  });

  it("setpassword sends lowercase accesskey and maps a wrong code", async () => {
    const calls = mockVtex(() => ({ status: 400, body: { authStatus: "WrongCredentials" } }));
    await expect(setPassword({ vss: "V", login: "buyer1" }, "123456", "Newpass12")).resolves.toEqual({ ok: false, reason: "INVALID_CODE" });
    expect(calls[0].url.searchParams.get("expireSessions")).toBe("true");
    expect(Object.fromEntries(new URLSearchParams(String(calls[0].init.body)))).toEqual({ login: "buyer1", newPassword: "Newpass12", accesskey: "123456" });
  });

  it("switch-properties posts JSON with the token cookie", async () => {
    const calls = mockVtex(() => ({ body: success("T2") }));
    await expect(switchContract("T1", "C1")).resolves.toMatchObject({ ok: true, token: "T2" });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ properties: { customerId: "C1" } });
    expect((calls[0].init.headers as Record<string, string>).Cookie).toBe(`${COOKIE}=T1`);
  });
});

describe("auth route helpers", () => {
  it("round-trips the flow cookie", () => {
    const pair = flowCookie(new Request("https://s.test/"), { vss: "V", login: "b" }).split(";")[0];
    expect(readFlow(new Request("https://s.test/", { headers: { cookie: pair } }))).toEqual({ vss: "V", login: "b" });
    expect(readFlow(new Request("https://s.test/", { headers: { cookie: "tw_auth_flow=x" } }))).toBeNull();
  });

  it("never sets the auth cookie with Max-Age=0 (regression)", () => {
    const res = signedInResponse(new Request("https://s.test/"), { ok: true, token: "not-a-jwt", expiresInSeconds: null });
    expect(res.headers.getSetCookie().find((c) => c.startsWith(COOKIE))).toMatch(/Max-Age=86400.*HttpOnly.*Secure|Max-Age=86400/);
  });
});
