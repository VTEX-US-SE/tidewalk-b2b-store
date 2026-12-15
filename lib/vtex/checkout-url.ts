// Pure helper (no env access) so it can be unit-tested and used by mappers.

const ORDER_FORM_ID = /^[a-f0-9]{32}$/i;
const ACCOUNT = /^[a-z0-9-]+$/i;

/**
 * Standard VTEX hosted checkout on {account}.myvtex.com, opening the given cart.
 * `orderFormId` as a query param makes checkout load that cart instead of the
 * one in the browser's `checkout.vtex.com` cookie.
 */
export function buildHostedCheckoutUrl(account: string, orderFormId: string, workspace = "master"): string {
  if (!ACCOUNT.test(account)) throw new Error("Invalid VTEX account");
  if (!ORDER_FORM_ID.test(orderFormId)) throw new Error("Invalid orderFormId");
  const host = workspace && workspace !== "master" ? `${workspace}--${account}.myvtex.com` : `${account}.myvtex.com`;
  return `https://${host}/checkout/?orderFormId=${orderFormId}#/cart`;
}

/** Same as buildHostedCheckoutUrl but returns null for invalid input. */
export function hostedCheckoutUrlSafe(account: string, orderFormId: string, workspace = "master"): string | null {
  try {
    return buildHostedCheckoutUrl(account, orderFormId, workspace);
  } catch {
    return null;
  }
}
