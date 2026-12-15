"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BffError, bffBaseUrl, createBffClient } from "@/lib/bff/client";
import type { SkuQuantity } from "@/lib/bff/contract";
import { bffForRequest, clearSession, readSessionCookie, writeSession } from "@/lib/session";

/**
 * Server actions. Every read and write goes to the BFF (lib/bff), which calls
 * VTEX as the signed-in user; the front end holds no VTEX keys and no local
 * business data. Writes run only from a user's click.
 */

async function client() {
  const c = await bffForRequest();
  if (!c) redirect("/login?reason=no-bff");
  return c;
}

function messageOf(e: unknown) {
  if (e instanceof BffError) return e.code === "UNAUTHENTICATED" ? "Your session ended. Sign in again." : e.message;
  return (e as Error).message || "Something went wrong";
}

/** Safe same-site path or the fallback. */
function back(formData: FormData, fallback: string) {
  const to = String(formData.get("back") ?? "");
  return to.startsWith("/") && !to.startsWith("//") ? to : fallback;
}

function withParam(path: string, key: string, value: string) {
  return `${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
}

/** Size-run matrix fields `qty:<skuId>` to SKU quantities. */
function skuQuantities(formData: FormData): SkuQuantity[] {
  const out: SkuQuantity[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty:")) continue;
    const quantity = Number(value);
    if (Number.isInteger(quantity) && quantity > 0) out.push({ skuId: key.slice(4), quantity });
  }
  return out;
}

/* ---------- session ---------- */

export type SignInState = { error?: string; login?: string };

/** Sign-in form: the BFF authenticates the VTEX user (POST /v1/auth/login) and returns the VTEX ID token. */
export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const login = String(formData.get("login") ?? formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!bffBaseUrl()) return { error: "Sign-in needs the BFF. Set BFF_URL to connect it.", login };
  if (!login || !password) return { error: "Enter your username or email and your password.", login };
  let token = "";
  try {
    token = (await createBffClient().signIn({ login, password })).token;
  } catch (e) {
    const code = e instanceof BffError ? e.code : "";
    return { error: code === "UNAUTHENTICATED" || code === "FORBIDDEN" ? "Username or password is incorrect." : messageOf(e), login };
  }
  if (!token) return { error: "The BFF answered without a session token.", login };
  await writeSession({ token });
  revalidatePath("/", "layout");
  const to = String(formData.get("redirectTo") ?? "");
  redirect(to.startsWith("/") && !to.startsWith("//") ? to : "/");
}

export async function logout() {
  const c = await bffForRequest();
  await c?.signOut().catch(() => null);
  await clearSession();
  revalidatePath("/", "layout");
  redirect("/login");
}

/** Sales rep: act for a customer organization (assisted selling). */
export async function startImpersonation(formData: FormData) {
  const organizationId = String(formData.get("organizationId") ?? formData.get("buyerId") ?? "");
  const cookie = await readSessionCookie();
  if (!cookie || !organizationId) redirect("/login");
  try {
    await (await client()).startActingAs(organizationId, String(formData.get("userId") ?? "") || null);
  } catch (e) {
    redirect(withParam("/assisted", "error", messageOf(e)));
  }
  await writeSession({ ...cookie, actingAs: organizationId });
  revalidatePath("/", "layout");
  redirect("/");
}

export async function stopImpersonation() {
  const cookie = await readSessionCookie();
  if (cookie) {
    await (await client()).stopActingAs().catch(() => null);
    await writeSession({ token: cookie.token });
  }
  revalidatePath("/", "layout");
  redirect("/assisted");
}

/** @deprecated Units come from VTEX; switching unit is a BFF concern. No-op. */
export async function switchUnit(formData: FormData) {
  void formData;
  revalidatePath("/", "layout");
}

/** @deprecated There are no demo personas; users sign in with their VTEX account. Sends to /login. */
export async function switchPersona(input: string | FormData) {
  void input;
  redirect("/login");
}

/** @deprecated There is no local demo state to reset. No-op. */
export async function resetDemo(formData?: FormData) {
  void formData;
  revalidatePath("/", "layout");
}

/* ---------- cart, lists, quick order (03, 04) ---------- */

async function addAndReturn(items: SkuQuantity[], to: string) {
  if (!items.length) redirect(withParam(to, "error", "Enter a quantity for at least one size"));
  try {
    await (await client()).addToCart(items);
  } catch (e) {
    redirect(withParam(to, "error", messageOf(e)));
  }
  revalidatePath("/", "layout");
  redirect(withParam(to, "added", String(items.reduce((n, i) => n + i.quantity, 0))));
}

/** PDP size-run matrix: add to cart. */
export async function addSizeRun(formData: FormData) {
  await addAndReturn(skuQuantities(formData), `/products/${String(formData.get("productId") ?? "")}`);
}

/** PLP: add whole cases of one SKU. */
export async function addCases(formData: FormData) {
  const cases = Math.floor(Number(formData.get("cases")) || 0);
  const casePack = Math.max(1, Math.floor(Number(formData.get("casePack")) || 1));
  const skuId = String(formData.get("skuId") ?? "");
  await addAndReturn(cases > 0 && skuId ? [{ skuId, quantity: cases * casePack }] : [], back(formData, "/catalog"));
}

/** PDP size-run matrix: start a quote with these SKUs. */
export async function addSizeRunToQuote(formData: FormData) {
  const items = skuQuantities(formData);
  const productPath = `/products/${String(formData.get("productId") ?? "")}`;
  if (!items.length) redirect(withParam(productPath, "error", "Enter a quantity for at least one size"));
  let quoteId = "";
  try {
    const q = await (await client()).createQuote({ name: `Quote ${new Date().toLocaleDateString("en-US")}`, fromCart: false, items });
    quoteId = q.id;
  } catch (e) {
    redirect(withParam(productPath, "error", messageOf(e)));
  }
  revalidatePath("/quotes");
  redirect(`/quotes/${encodeURIComponent(quoteId)}`);
}

/** PDP size-run matrix: save to a shopping list (created when the name is new). */
export async function addSizeRunToList(formData: FormData) {
  const items = skuQuantities(formData);
  const productPath = `/products/${String(formData.get("productId") ?? "")}`;
  const name = String(formData.get("listName") || "").trim() || "My order guide";
  if (!items.length) redirect(withParam(productPath, "error", "Enter a quantity for at least one size"));
  try {
    const c = await client();
    const existing = (await c.listShoppingLists()).find((l) => l.name === name);
    if (existing) {
      const merged = new Map(existing.items.map((i) => [i.skuId, i.quantity]));
      for (const i of items) merged.set(i.skuId, (merged.get(i.skuId) ?? 0) + i.quantity);
      await c.setShoppingListItems(existing.id, [...merged].map(([skuId, quantity]) => ({ skuId, quantity })));
    } else {
      await c.createShoppingList({ name, items });
    }
  } catch (e) {
    redirect(withParam(productPath, "error", messageOf(e)));
  }
  redirect(withParam(productPath, "listed", name));
}

/** Wishlist heart: kept as a shopping list named "Favorites". */
export async function toggleWishlist(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const skuId = String(formData.get("skuId") ?? productId);
  const to = back(formData, `/products/${productId}`);
  try {
    const c = await client();
    const fav = (await c.listShoppingLists()).find((l) => l.name === "Favorites");
    if (!fav) await c.createShoppingList({ name: "Favorites", items: [{ skuId, quantity: 1 }] });
    else {
      const has = fav.items.some((i) => i.skuId === skuId);
      await c.setShoppingListItems(fav.id, has ? fav.items.filter((i) => i.skuId !== skuId) : [...fav.items, { skuId, quantity: 1 }]);
    }
  } catch (e) {
    redirect(withParam(to, "error", messageOf(e)));
  }
  revalidatePath("/", "layout");
  redirect(to);
}

/** Lists page: put a list or saved cart's items into the cart. */
export async function loadSavedCart(formData: FormData) {
  const raw = String(formData.get("items") ?? "[]");
  let items: SkuQuantity[] = [];
  try {
    items = (JSON.parse(raw) as SkuQuantity[]).filter((i) => typeof i.skuId === "string" && Number.isInteger(i.quantity) && i.quantity > 0);
  } catch {
    items = [];
  }
  await addAndReturn(items, "/cart");
}

/** Lists page: remove a shopping list's items (the contract has no delete). */
export async function deleteSavedCart(formData: FormData) {
  try {
    await (await client()).setShoppingListItems(String(formData.get("listId") ?? ""), []);
  } catch (e) {
    redirect(withParam("/lists", "error", messageOf(e)));
  }
  revalidatePath("/lists");
}

/** Cart: save the current cart under a name. */
export async function saveCart(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim() || `Cart ${new Date().toLocaleDateString("en-US")}`;
  try {
    await (await client()).saveCart(name);
  } catch (e) {
    redirect(withParam("/cart", "error", messageOf(e)));
  }
  redirect(withParam("/lists", "saved", name));
}

/** @deprecated The contract has no cart-line update or clear; kept so older forms compile. */
export async function updateCartLine(formData: FormData) {
  void formData;
  redirect(withParam("/cart", "error", "Changing a line is not in the BFF contract yet"));
}

/** @deprecated See updateCartLine. */
export async function clearCart() {
  redirect(withParam("/cart", "error", "Emptying the cart is not in the BFF contract yet"));
}

export interface QuickOrderState {
  added: { sku: string; quantity: number; name: string }[];
  errors: { line: number; text: string; message: string }[];
}

const REASONS: Record<string, string> = {
  NOT_FOUND: "Unknown SKU",
  NOT_IN_CONTRACT: "Not in your contract's assortment",
  BAD_QUANTITY: "Quantity must be a whole number above zero",
};

/** Quick order: CSV/TSV upload, pasted lines or one SKU. The BFF resolves codes against the contract. */
export async function quickOrder(_prev: QuickOrderState | null, formData: FormData): Promise<QuickOrderState> {
  let text = String(formData.get("text") ?? "");
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 512_000) return { added: [], errors: [{ line: 0, text: file.name, message: "File is larger than 500 KB" }] };
    text = await file.text();
  }
  const single = String(formData.get("sku") ?? "").trim();
  if (single) text = `${single},${formData.get("qty") ?? "1"}`;
  if (!text.trim()) return { added: [], errors: [{ line: 0, text: "", message: "Add at least one SKU and quantity" }] };
  try {
    const c = await bffForRequest();
    if (!c) return { added: [], errors: [{ line: 0, text: "", message: "Quick order needs the BFF. Set BFF_URL to connect it." }] };
    const r = await c.resolveQuickOrder({ text });
    const errors = r.errors.map((e) => ({ line: e.line, text: e.code, message: REASONS[e.reason] ?? e.reason }));
    if (r.lines.length) {
      await c.addToCart(r.lines.map((l) => ({ skuId: l.skuId, quantity: l.quantity })));
      revalidatePath("/", "layout");
    }
    return { added: r.lines.map((l) => ({ sku: l.code, quantity: l.quantity, name: l.name })), errors };
  } catch (e) {
    return { added: [], errors: [{ line: 0, text: "", message: messageOf(e) }] };
  }
}

/* ---------- orders (04, 09) ---------- */

export async function reorder(formData: FormData) {
  try {
    await (await client()).reorder(String(formData.get("orderId") ?? ""));
  } catch (e) {
    redirect(withParam("/orders", "error", messageOf(e)));
  }
  revalidatePath("/", "layout");
  redirect("/cart");
}

export async function checkout(formData: FormData) {
  const addressId = String(formData.get("addressId") ?? "");
  const paymentMethod = String(formData.get("paymentMethod") ?? formData.get("paymentTerm") ?? "");
  if (!addressId || !paymentMethod) redirect(withParam("/cart", "error", "Pick a ship-to address and a payment method"));
  let orderId = "";
  try {
    const r = await (await client()).placeOrder({
      addressId,
      paymentMethod,
      costCenterId: String(formData.get("costCenterId") ?? "") || undefined,
      poNumber: String(formData.get("poNumber") ?? "") || undefined,
      quoteId: String(formData.get("quoteId") ?? "") || null,
    });
    orderId = r.orderId;
  } catch (e) {
    redirect(withParam("/cart", "error", messageOf(e)));
  }
  revalidatePath("/", "layout");
  redirect(withParam(`/orders/${encodeURIComponent(orderId)}`, "placed", "1"));
}

/* ---------- quotes (05) ---------- */

async function quoteStep(formData: FormData, run: (id: string) => Promise<unknown>, after?: (id: string) => string) {
  const id = String(formData.get("quoteId") ?? "");
  const path = `/quotes/${encodeURIComponent(id)}`;
  try {
    await run(id);
  } catch (e) {
    redirect(withParam(path, "error", messageOf(e)));
  }
  revalidatePath("/quotes");
  revalidatePath(path);
  redirect(after ? after(id) : path);
}

/** Cart: save the cart as a quote request. */
export async function createQuote(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim() || `Quote ${new Date().toLocaleDateString("en-US")}`;
  const pct = Number(formData.get("requestedDiscountPct") ?? 0);
  const comment = String(formData.get("note") ?? "").trim() || undefined;
  let id = "";
  try {
    const q = await (await client()).createQuote({ name, fromCart: true, requestedDiscountPct: Number.isFinite(pct) ? pct : 0, comment });
    id = q.id;
  } catch (e) {
    redirect(withParam("/cart", "error", messageOf(e)));
  }
  revalidatePath("/quotes");
  redirect(`/quotes/${encodeURIComponent(id)}`);
}

export async function submitQuote(formData: FormData) {
  const c = await client();
  await quoteStep(formData, (id) => c.submitQuote(id));
}

export async function addQuoteNote(formData: FormData) {
  const text = String(formData.get("text") ?? "").trim().slice(0, 1000);
  const c = await client();
  await quoteStep(formData, (id) => (text ? c.addQuoteComment(id, text) : Promise.resolve()));
}

/** Sales rep: take the quote for review (Requested -> InReview). */
export async function acknowledgeQuote(formData: FormData) {
  const c = await client();
  await quoteStep(formData, (id) => c.acknowledgeQuote(id));
}

/** Sales rep: send the counter-offer (InReview -> Reviewed). */
export async function counterQuote(formData: FormData) {
  const pct = Number(formData.get("discountPct") ?? 0);
  const comment = String(formData.get("note") ?? "").trim() || undefined;
  const c = await client();
  await quoteStep(formData, (id) => c.reviseQuote(id, { offeredDiscountPct: Number.isFinite(pct) ? pct : 0, comment }));
}

/** Buyer: ask for another round (Reviewed -> Draft). */
export async function requestChanges(formData: FormData) {
  const c = await client();
  await quoteStep(formData, (id) => c.retractQuoteToDraft(id));
}

export async function declineQuote(formData: FormData) {
  const reason = String(formData.get("note") ?? "").trim() || "Declined by the buyer";
  const c = await client();
  await quoteStep(formData, (id) => c.declineQuote(id, reason));
}

/** Buyer: accept = convert the quote into a locked cart, then check out from the cart. */
export async function acceptQuote(formData: FormData) {
  const c = await client();
  await quoteStep(formData, (id) => c.convertQuoteToCart(id), (id) => `/cart?quoteId=${encodeURIComponent(id)}`);
}

/* ---------- approvals (07) ---------- */

export async function decideOrder(formData: FormData) {
  const decision = formData.get("decision") === "approve" ? "approve" : "deny";
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || undefined;
  try {
    await (await client()).decideApproval(String(formData.get("orderId") ?? ""), { decision, note });
  } catch (e) {
    redirect(withParam("/approvals", "error", messageOf(e)));
  }
  revalidatePath("/", "layout");
  redirect("/approvals");
}
