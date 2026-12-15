import { errorResponse, flowCookie, noStore, readJson, sameOrigin, str } from "@/lib/vtex/auth-http";
import { sendAccessCode } from "@/lib/vtex/clients/identity";

// POST { login } -> VTEX emails a single-use code to create or reset the password
// ("Forgot password?" and "Resend code"). Continue with POST /api/auth/reset-password.

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse("FORBIDDEN");
  const login = str((await readJson(request))?.login, 254);
  if (!login) return errorResponse("BAD_REQUEST", "Enter your username or email.");

  const result = await sendAccessCode(login);
  if (!result.ok) return errorResponse(result.reason);
  const res = Response.json({ ok: true, maskedEmail: result.maskedEmail });
  res.headers.append("Set-Cookie", flowCookie(request, result.flow));
  return noStore(res);
}
