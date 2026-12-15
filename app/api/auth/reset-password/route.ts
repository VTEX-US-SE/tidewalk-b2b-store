import { errorResponse, readFlow, readJson, sameOrigin, signedInResponse, str } from "@/lib/vtex/auth-http";
import { setPassword } from "@/lib/vtex/clients/identity";

// POST { code, newPassword } -> sets a new password with the code emailed by
// POST /api/auth/code, then signs the user in.

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,256}$/;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse("FORBIDDEN");
  const flow = readFlow(request);
  if (!flow) return errorResponse("NO_FLOW");
  const body = await readJson(request);
  const code = str(body?.code, 32)?.replace(/\s/g, "");
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (!code) return errorResponse("INVALID_CODE");
  if (!STRONG.test(newPassword)) return errorResponse("WEAK_PASSWORD");

  const result = await setPassword(flow, code, newPassword);
  if (!result.ok) return errorResponse(result.reason);
  return signedInResponse(request, result);
}
