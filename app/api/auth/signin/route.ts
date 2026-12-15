import { errorResponse, flowCookie, noStore, readJson, sameOrigin, str } from "@/lib/vtex/auth-http";
import { identify } from "@/lib/vtex/clients/identity";

// POST { login } -> { nextStep: "PasswordLogIn" | "CreatePassword", maskedEmail }.
// CreatePassword = first access: VTEX has emailed a code; continue with POST /api/auth/reset-password.

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse("FORBIDDEN");
  const login = str((await readJson(request))?.login, 254);
  if (!login) return errorResponse("BAD_REQUEST", "Enter your username or email.");

  const result = await identify(login);
  if (!result.ok) return errorResponse(result.reason);
  const res = Response.json({ ok: true, nextStep: result.nextStep, maskedEmail: result.maskedEmail });
  res.headers.append("Set-Cookie", flowCookie(request, result.flow));
  return noStore(res);
}
