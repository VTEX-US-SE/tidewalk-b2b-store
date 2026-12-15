import { errorResponse, noStore, readJson, sameOrigin, signedInResponse, str } from "@/lib/vtex/auth-http";
import { contractsOfUnit, unitIdOfUser } from "@/lib/vtex/clients/contracts";
import { authenticatedUser, switchContract, tokenClaims } from "@/lib/vtex/clients/identity";
import { getVtexConfig } from "@/lib/vtex/config";
import { getShopperToken } from "@/lib/vtex/cookies";

// GET  -> { current, contracts: [{ id, name }] } for the signed-in buyer's organization unit.
// POST { customerId } -> re-issues the token for that contract (Authenticator switch-properties).

async function context(request: Request) {
  const token = getShopperToken(request.headers.get("cookie"), getVtexConfig().account);
  if (!token) return null;
  const user = await authenticatedUser(token);
  if (!user) return null;
  const claims = tokenClaims(token);
  const unitId = claims.unitId ?? (await unitIdOfUser(user.userId));
  const contracts = unitId ? await contractsOfUnit(unitId).catch(() => []) : [];
  return { token, current: claims.customerId, contracts };
}

export async function GET(request: Request) {
  const ctx = await context(request);
  if (!ctx) return errorResponse("INVALID_CREDENTIALS", "Sign in first.");
  return noStore(Response.json({ current: ctx.current, contracts: ctx.contracts }));
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return errorResponse("FORBIDDEN");
  const customerId = str((await readJson(request))?.customerId, 64);
  if (!customerId) return errorResponse("BAD_REQUEST", "Choose an organization.");
  const ctx = await context(request);
  if (!ctx) return errorResponse("INVALID_CREDENTIALS", "Sign in first.");
  if (!ctx.contracts.some((c) => c.id === customerId)) return errorResponse("NOT_LINKED", "You can't buy for that organization.");
  if (ctx.current === customerId) return noStore(Response.json({ ok: true }));

  const result = await switchContract(ctx.token, customerId);
  if (!result.ok) return errorResponse(result.reason);
  return signedInResponse(request, result);
}
