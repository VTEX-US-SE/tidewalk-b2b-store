"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { approvalQueue, approverRoleOf, placeOrder, priceCart, quotaViolations, resolveSku } from "@/lib/commerce";
import { pendingStep } from "@/lib/domain/approval";
import { parseQuickOrder } from "@/lib/domain/quick-order";
import type { CartLine } from "@/lib/domain/types";
import { demo, nextId, resetDemo as resetDemoState } from "@/lib/data/demo-store";
import { clearSession, getSession, personaByEmail, readSessionCookie, unitsFor, userById, writeSession } from "@/lib/session";

// All mutations below change the in-memory demo store only. Nothing is written to VTEX.

async function requireSession() {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

function cartOwner(s: Awaited<ReturnType<typeof requireSession>>) {
  return s.buyer?.id ?? s.user.id;
}

function mergeLines(base: CartLine[], add: CartLine[]): CartLine[] {
  const out = base.map((l) => ({ ...l }));
  for (const a of add) {
    const hit = out.find((l) => l.skuId === a.skuId);
    if (hit) hit.quantity += a.quantity;
    else out.push({ ...a });
  }
  return out.filter((l) => l.quantity > 0);
}

/* ---------- session ---------- */

/** Where a persona lands: reps choose a customer to act for, the sales admin sees approvals, buyers the home page. */
function landingFor(roles: string[]) {
  return roles.includes("sales-rep") ? "/assisted" : roles.includes("ops") ? "/approvals" : "/";
}

/**
 * Switches the demo persona ("Viewing as" switcher). Accepts a user id or a form
 * with `userId` (and optional `redirectTo`, a same-site path).
 */
export async function switchPersona(input: string | FormData) {
  const userId = typeof input === "string" ? input : String(input.get("userId") ?? "");
  const wanted = typeof input === "string" ? "" : String(input.get("redirectTo") ?? "");
  const user = userById(userId);
  if (!user) redirect("/login?error=unknown");
  await writeSession({ userId: user.id });
  revalidatePath("/", "layout");
  redirect(user.roles.includes("sales-rep") || !wanted.startsWith("/") || wanted.startsWith("//") ? landingFor(user.roles) : wanted);
}

export type SignInState = { error?: string; email?: string };

/**
 * Sign-in form. Demo mode: the email picks the persona and any password is
 * accepted (nothing is checked against VTEX). With BFF_URL set, this will call
 * the BFF's auth endpoint (lib/bff/contract.ts) and keep only its session token
 * in an httpOnly cookie; the front end never talks to VTEX ID directly.
 */
export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter your email address.", email };
  const user = personaByEmail(email);
  if (!user) return { error: "We couldn't find an account with that email. Use one of the demo accounts below.", email };
  await writeSession({ userId: user.id });
  revalidatePath("/", "layout");
  redirect(landingFor(user.roles));
}

/** @deprecated kept for old forms: same as switchPersona. */
export async function login(formData: FormData) {
  await switchPersona(formData);
}

export async function logout() {
  await clearSession();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function switchUnit(formData: FormData) {
  const c = await readSessionCookie();
  const s = await requireSession();
  const unitId = String(formData.get("unitId"));
  if (s.buyer && unitsFor(s.buyer).some((u) => u.id === unitId) && c) {
    await writeSession({ ...c, unitId });
  }
  revalidatePath("/", "layout");
}

export async function startImpersonation(formData: FormData) {
  const s = await requireSession();
  const target = userById(String(formData.get("buyerId")));
  if (!s.can.sell || !target?.organizationId || !s.user.accountIds?.includes(target.organizationId)) {
    redirect("/assisted?error=not-your-account");
  }
  await writeSession({ userId: s.user.id, actingAs: target.id });
  redirect("/catalog");
}

export async function stopImpersonation() {
  const s = await requireSession();
  await writeSession({ userId: s.user.id });
  redirect("/assisted");
}

/**
 * "Reset demo": clears everything created during the demo (carts, wishlists,
 * saved carts, quotes, new orders, approvals, quota use) back to the clean start.
 * Keeps the persona. Usable as a form action; an optional `redirectTo` form
 * field (same-site path) picks where to land, default: stay on the page.
 */
export async function resetDemo(formData?: FormData) {
  resetDemoState();
  revalidatePath("/", "layout");
  const to = formData ? String(formData.get("redirectTo") ?? "") : "";
  if (to.startsWith("/") && !to.startsWith("//")) redirect(to);
}

/** @deprecated use resetDemo. */
export async function resetDemoData() {
  await resetDemo();
}

/* ---------- cart ---------- */

function linesFromMatrix(formData: FormData): CartLine[] {
  const productId = String(formData.get("productId"));
  const out: CartLine[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty:")) continue;
    const quantity = Number(value);
    if (Number.isInteger(quantity) && quantity > 0) out.push({ productId, skuId: key.slice(4), quantity });
  }
  return out;
}

async function addToCartChecked(s: Awaited<ReturnType<typeof requireSession>>, add: CartLine[]) {
  if (!s.context || !s.can.buy) return { error: "Choose a buyer before adding to the cart" };
  const owner = cartOwner(s);
  const state = demo();
  const next = mergeLines(state.carts.get(owner) ?? [], add);
  const priced = await priceCart(s.context, next);
  const problems = quotaViolations(s.context.organization.id, next, priced.products);
  if (problems.length) return { error: `${problems[0].productName}: ${problems[0].message}` };
  state.carts.set(owner, next);
  return { error: null };
}

/** PDP size-run matrix: add to cart. */
export async function addSizeRun(formData: FormData) {
  const s = await requireSession();
  const productId = String(formData.get("productId"));
  const add = linesFromMatrix(formData);
  if (add.length === 0) redirect(`/products/${productId}?error=${encodeURIComponent("Enter a quantity for at least one size")}`);
  const r = await addToCartChecked(s, add);
  if (r.error) redirect(`/products/${productId}?error=${encodeURIComponent(r.error)}`);
  revalidatePath("/", "layout");
  redirect(`/products/${productId}?added=${add.reduce((n, l) => n + l.quantity, 0)}`);
}

/** PDP size-run matrix: add to the buyer's draft quote. */
export async function addSizeRunToQuote(formData: FormData) {
  const s = await requireSession();
  const productId = String(formData.get("productId"));
  const add = linesFromMatrix(formData);
  if (!s.context || !s.buyer) redirect("/login");
  if (add.length === 0) redirect(`/products/${productId}?error=${encodeURIComponent("Enter a quantity for at least one size")}`);
  const state = demo();
  let q = state.quotes.find((x) => x.status === "draft" && x.organizationId === s.context!.organization.id && x.orgUnitId === s.context!.unit.id);
  if (!q) {
    q = {
      id: nextId("Q"), name: `Draft quote ${new Date().toLocaleDateString("en-US")}`,
      organizationId: s.context.organization.id, orgUnitId: s.context.unit.id,
      createdBy: s.isImpersonating ? s.user.id : s.buyer.id, createdAt: new Date().toISOString(),
      status: "draft", lines: [], discountPct: 0, requestedDiscountPct: 0, notes: [],
    };
    state.quotes.unshift(q);
  }
  q.lines = mergeLines(q.lines, add);
  revalidatePath("/", "layout");
  redirect(`/quotes/${q.id}`);
}

/** PDP size-run matrix: add to a saved list (saved cart). */
export async function addSizeRunToList(formData: FormData) {
  const s = await requireSession();
  const productId = String(formData.get("productId"));
  const add = linesFromMatrix(formData);
  if (add.length === 0) redirect(`/products/${productId}?error=${encodeURIComponent("Enter a quantity for at least one size")}`);
  const owner = cartOwner(s);
  const name = String(formData.get("listName") || "").trim() || "My order guide";
  const state = demo();
  let list = state.savedCarts.find((c) => c.ownerId === owner && c.name === name);
  if (!list) {
    list = { id: nextId("SC"), name, ownerId: owner, createdAt: new Date().toISOString(), lines: [] };
    state.savedCarts.unshift(list);
  }
  list.lines = mergeLines(list.lines, add);
  redirect(`/products/${productId}?listed=${encodeURIComponent(name)}`);
}

/** PLP: add whole cases of one size straight from the list. */
export async function addCases(formData: FormData) {
  const s = await requireSession();
  const productId = String(formData.get("productId"));
  const skuId = String(formData.get("skuId"));
  const cases = Math.floor(Number(formData.get("cases")) || 0);
  const casePack = Math.max(1, Math.floor(Number(formData.get("casePack")) || 1));
  const back = String(formData.get("back") || "/catalog");
  const safeBack = back.startsWith("/catalog") ? back : "/catalog";
  const sep = safeBack.includes("?") ? "&" : "?";
  if (cases <= 0 || !skuId) redirect(`${safeBack}${sep}error=${encodeURIComponent("Pick a size and at least one case")}`);
  const r = await addToCartChecked(s, [{ productId, skuId, quantity: cases * casePack }]);
  if (r.error) redirect(`${safeBack}${sep}error=${encodeURIComponent(r.error)}`);
  revalidatePath("/", "layout");
  redirect(`${safeBack}${sep}added=${cases * casePack}`);
}

export async function submitQuote(formData: FormData) {
  const s = await requireSession();
  const a = quoteAccess(s, String(formData.get("quoteId")));
  if (!a || a.isRep || a.q.status !== "draft" || a.q.lines.length === 0) return;
  a.q.name = String(formData.get("name") || "").trim() || a.q.name;
  a.q.requestedDiscountPct = Math.min(50, Math.max(0, Number(formData.get("requestedDiscountPct")) || 0));
  a.q.status = "submitted";
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  a.q.notes.push({ at: new Date().toISOString(), by: s.user.id, text: note || `Submitted to the sales rep asking for ${a.q.requestedDiscountPct}%.` });
  revalidatePath("/", "layout");
}

export async function updateCartLine(formData: FormData) {
  const s = await requireSession();
  const owner = cartOwner(s);
  const skuId = String(formData.get("skuId"));
  const quantity = Math.max(0, Math.floor(Number(formData.get("quantity")) || 0));
  const state = demo();
  const lines = (state.carts.get(owner) ?? []).map((l) => (l.skuId === skuId ? { ...l, quantity } : l)).filter((l) => l.quantity > 0);
  if (s.context) {
    const priced = await priceCart(s.context, lines);
    const problems = quotaViolations(s.context.organization.id, lines, priced.products);
    if (problems.length) redirect(`/cart?error=${encodeURIComponent(problems[0].productName + ": " + problems[0].message)}`);
  }
  state.carts.set(owner, lines);
  revalidatePath("/", "layout");
}

export async function clearCart() {
  const s = await requireSession();
  demo().carts.set(cartOwner(s), []);
  revalidatePath("/", "layout");
}

export async function saveCart(formData: FormData) {
  const s = await requireSession();
  const owner = cartOwner(s);
  const lines = demo().carts.get(owner) ?? [];
  if (lines.length === 0) redirect("/cart?error=Cart%20is%20empty");
  const name = String(formData.get("name") || "").trim() || `Saved cart ${new Date().toLocaleDateString("en-US")}`;
  demo().savedCarts.unshift({ id: nextId("SC"), name, ownerId: owner, createdAt: new Date().toISOString(), lines: structuredClone(lines) });
  redirect("/lists?saved=1");
}

export async function loadSavedCart(formData: FormData) {
  const s = await requireSession();
  const owner = cartOwner(s);
  const saved = demo().savedCarts.find((c) => c.id === formData.get("id") && c.ownerId === owner);
  if (saved) demo().carts.set(owner, mergeLines(demo().carts.get(owner) ?? [], saved.lines));
  redirect("/cart");
}

export async function deleteSavedCart(formData: FormData) {
  const s = await requireSession();
  const owner = cartOwner(s);
  const state = demo();
  state.savedCarts = state.savedCarts.filter((c) => !(c.id === formData.get("id") && c.ownerId === owner));
  revalidatePath("/lists");
}

export async function toggleWishlist(formData: FormData) {
  const s = await requireSession();
  const owner = cartOwner(s);
  const id = String(formData.get("productId"));
  const state = demo();
  const set = state.wishlists.get(owner) ?? new Set<string>();
  if (set.has(id)) set.delete(id);
  else set.add(id);
  state.wishlists.set(owner, set);
  revalidatePath("/", "layout");
}

/* ---------- quick order and reorder ---------- */

export interface QuickOrderState {
  added: { sku: string; quantity: number; name: string }[];
  errors: { line: number; text: string; message: string }[];
}

export async function quickOrder(_prev: QuickOrderState | null, formData: FormData): Promise<QuickOrderState> {
  const s = await requireSession();
  if (!s.context || !s.can.buy) return { added: [], errors: [{ line: 0, text: "", message: "Pick a buyer first" }] };
  let text = String(formData.get("text") ?? "");
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 512_000) return { added: [], errors: [{ line: 0, text: file.name, message: "File is larger than 500 KB" }] };
    text = await file.text();
  }
  const single = String(formData.get("sku") ?? "").trim();
  if (single) text = `${single},${formData.get("qty") ?? "1"}`;

  const parsed = parseQuickOrder(text);
  const errors: QuickOrderState["errors"] = parsed.errors.map((e) => ({ line: e.line, text: e.raw, message: e.message }));
  const lines: CartLine[] = [];
  const added: QuickOrderState["added"] = [];
  for (const row of parsed.rows) {
    const r = await resolveSku(s.context, row.sku);
    if ("error" in r) {
      errors.push({ line: row.line, text: row.sku, message: r.error ?? "Unknown SKU" });
      continue;
    }
    lines.push({ productId: r.product.id, skuId: r.skuId, quantity: row.quantity });
    added.push({ sku: r.skuId, quantity: row.quantity, name: r.product.name });
  }
  if (lines.length) {
    const owner = cartOwner(s);
    const next = mergeLines(demo().carts.get(owner) ?? [], lines);
    const priced = await priceCart(s.context, next);
    const problems = quotaViolations(s.context.organization.id, next, priced.products);
    if (problems.length) {
      return { added: [], errors: [...errors, ...problems.map((p) => ({ line: 0, text: p.productName, message: p.message }))] };
    }
    demo().carts.set(owner, next);
    revalidatePath("/", "layout");
  }
  return { added, errors };
}

export async function reorder(formData: FormData) {
  const s = await requireSession();
  const order = demo().orders.find((o) => o.id === formData.get("orderId"));
  if (!order || !s.context || order.organizationId !== s.context.organization.id) redirect("/orders?error=reorder");
  const owner = cartOwner(s);
  const lines = order.lines.map((l) => ({ productId: l.productId, skuId: l.skuId, quantity: l.quantity }));
  demo().carts.set(owner, mergeLines(demo().carts.get(owner) ?? [], lines));
  redirect("/cart?reordered=" + order.id);
}

/* ---------- checkout ---------- */

export async function checkout(formData: FormData) {
  const s = await requireSession();
  const owner = cartOwner(s);
  const lines = demo().carts.get(owner) ?? [];
  const result = await placeOrder(s, {
    lines,
    costCenterId: String(formData.get("costCenterId")),
    paymentTerm: String(formData.get("paymentTerm")),
  });
  if (!result.ok) redirect(`/cart?error=${encodeURIComponent(result.errors.join(" | "))}`);
  demo().carts.set(owner, []);
  revalidatePath("/", "layout");
  redirect(`/orders/${result.order.id}?placed=1`);
}

/* ---------- quotes ---------- */

export async function createQuote(formData: FormData) {
  const s = await requireSession();
  if (!s.context || !s.buyer) redirect("/login");
  const owner = cartOwner(s);
  const lines = demo().carts.get(owner) ?? [];
  if (lines.length === 0) redirect("/cart?error=Cart%20is%20empty");
  const requested = Math.min(50, Math.max(0, Number(formData.get("requestedDiscountPct")) || 0));
  const note = String(formData.get("note") ?? "").trim();
  const now = new Date().toISOString();
  const id = nextId("Q");
  demo().quotes.unshift({
    id,
    name: String(formData.get("name") || "").trim() || `Quote ${new Date().toLocaleDateString("en-US")}`,
    organizationId: s.context.organization.id,
    orgUnitId: s.context.unit.id,
    createdBy: s.isImpersonating ? s.user.id : s.buyer.id,
    createdAt: now,
    status: "submitted",
    lines: structuredClone(lines),
    requestedDiscountPct: requested,
    discountPct: 0,
    notes: note ? [{ at: now, by: s.user.id, text: note }] : [],
  });
  demo().carts.set(owner, []);
  revalidatePath("/", "layout");
  redirect(`/quotes/${id}`);
}

function quoteAccess(s: Awaited<ReturnType<typeof requireSession>>, quoteId: string) {
  const q = demo().quotes.find((x) => x.id === quoteId);
  if (!q) return null;
  const isRep = s.can.sell && s.user.accountIds?.includes(q.organizationId);
  const isBuyerSide = s.user.organizationId === q.organizationId || (s.isImpersonating && s.buyer?.organizationId === q.organizationId);
  return isRep || isBuyerSide ? { q, isRep: Boolean(isRep) } : null;
}

export async function addQuoteNote(formData: FormData) {
  const s = await requireSession();
  const a = quoteAccess(s, String(formData.get("quoteId")));
  const text = String(formData.get("text") ?? "").trim().slice(0, 1000);
  if (!a || !text) return;
  a.q.notes.push({ at: new Date().toISOString(), by: s.user.id, text });
  revalidatePath(`/quotes/${a.q.id}`);
}

export async function counterQuote(formData: FormData) {
  const s = await requireSession();
  const a = quoteAccess(s, String(formData.get("quoteId")));
  if (!a?.isRep || !["submitted", "countered"].includes(a.q.status)) return;
  const pct = Math.min(50, Math.max(0, Number(formData.get("discountPct")) || 0));
  a.q.discountPct = pct;
  a.q.status = "countered";
  a.q.notes.push({ at: new Date().toISOString(), by: s.user.id, text: `Counter-offer: ${pct}% off tier prices.` });
  revalidatePath(`/quotes/${a.q.id}`);
}

export async function requestChanges(formData: FormData) {
  const s = await requireSession();
  const a = quoteAccess(s, String(formData.get("quoteId")));
  if (!a || a.isRep || a.q.status !== "countered") return;
  const pct = Math.min(50, Math.max(0, Number(formData.get("requestedDiscountPct")) || 0));
  a.q.requestedDiscountPct = pct;
  a.q.status = "submitted";
  a.q.notes.push({ at: new Date().toISOString(), by: s.user.id, text: `Asked for ${pct}% instead.` });
  revalidatePath(`/quotes/${a.q.id}`);
}

export async function declineQuote(formData: FormData) {
  const s = await requireSession();
  const a = quoteAccess(s, String(formData.get("quoteId")));
  if (!a || ["ordered", "declined"].includes(a.q.status)) return;
  a.q.status = "declined";
  a.q.notes.push({ at: new Date().toISOString(), by: s.user.id, text: "Quote declined." });
  revalidatePath(`/quotes/${a.q.id}`);
}

export async function acceptQuote(formData: FormData) {
  const s = await requireSession();
  const a = quoteAccess(s, String(formData.get("quoteId")));
  if (!a || a.q.status !== "countered") redirect(`/quotes/${formData.get("quoteId")}?error=state`);
  if (!s.context || s.context.organization.id !== a.q.organizationId) redirect(`/quotes/${a.q.id}?error=context`);
  const result = await placeOrder(s, {
    lines: a.q.lines,
    discountPct: a.q.discountPct,
    costCenterId: String(formData.get("costCenterId")),
    paymentTerm: String(formData.get("paymentTerm")),
    quoteId: a.q.id,
  });
  if (!result.ok) redirect(`/quotes/${a.q.id}?error=${encodeURIComponent(result.errors.join(" | "))}`);
  a.q.status = "ordered";
  a.q.orderId = result.order.id;
  a.q.notes.push({ at: new Date().toISOString(), by: s.user.id, text: `Accepted and ordered as ${result.order.id}.` });
  revalidatePath("/", "layout");
  redirect(`/orders/${result.order.id}?placed=1`);
}

/* ---------- approvals ---------- */

export async function decideOrder(formData: FormData) {
  const s = await requireSession();
  const role = approverRoleOf(s);
  const order = approvalQueue(s).find((o) => o.id === formData.get("orderId"));
  if (!role || !order) redirect("/approvals?error=state");
  const approve = formData.get("decision") === "approve";
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  const now = new Date().toISOString();
  const approval = order.approval ?? { reason: "" };
  approval.approvedRoles = approve ? [...(approval.approvedRoles ?? []), role] : approval.approvedRoles;
  const next = approve ? pendingStep(approval) : null;
  order.status = !approve ? "rejected" : next ? "pending-approval" : "approved";
  order.approval = { ...approval, decidedBy: s.user.id, decidedAt: now };
  const step = role === "sales-admin" ? "Tidewalk sales admin" : "organization approver";
  order.history.push({
    at: now,
    status: order.status,
    note: `${approve ? "Approved" : "Rejected"} by ${s.user.name} (${step})${note ? `: ${note}` : ""}${next ? "; now waiting on Tidewalk sales admin" : ""}`,
    by: s.user.id,
  });
  revalidatePath("/", "layout");
  redirect("/approvals");
}
