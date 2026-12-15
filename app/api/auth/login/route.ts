import { errorResponse, readFlow, readJson, sameOrigin, signedInResponse, str } from "@/lib/vtex/auth-http";
import { login } from "@/lib/vtex/clients/identity";

// POST { login, password } -> Authenticator password login; sets VtexIdclientAutCookie_{account} (httpOnly).
// Reuses the flow opened by POST /api/auth/signin when it is for the same login.

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse("FORBIDDEN");
  const body = await readJson(request);
  const user = str(body?.login, 254);
  const password = typeof body?.password === "string" && body.password.length <= 256 ? body.password : "";
  if (!user || !password) return errorResponse("INVALID_CREDENTIALS");

  const result = await login(user, password, readFlow(request));
  if (!result.ok) return errorResponse(result.reason);
  return signedInResponse(request, result);
}
