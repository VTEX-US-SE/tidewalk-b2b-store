import "server-only";

import { ForbiddenError, NotFoundError, BadRequestError } from "@faststore/api";

import { escapeWhere, type Shopper } from "./auth";
import { createdId, masterData } from "./clients/master-data";

// Saved carts ("save for later", reorder templates). VTEX Buyer Portal has no
// native saved-cart API (quotes cover negotiation; see clients/quotes.ts), so,
// like the reference store's Purchase Lists, carts are stored in a Master Data
// v2 entity. The schema is in `saved-cart.schema.json` and is installed with
// `npm run setup:masterdata`.
//
// Access rules (enforced here, the entity itself is app-key only):
//  - every query is scoped to the shopper's contract (organization);
//  - a cart is readable by its owner, or by anyone in the contract when shared;
//  - only the owner can change or delete it.
//
// Master Data search is eventually consistent (~5-20 s on seglobal4): a cart
// just created/renamed may not show in `savedCarts` immediately. Mutations
// return the saved cart, so the UI should update its list from that result.

export const SAVED_CART_ENTITY = "tidewalk_savedCart";
export const SAVED_CART_SCHEMA = "v1";

export type SavedCartVisibility = "private" | "organization";

export interface SavedCartItem {
  skuId: string;
  seller: string;
  quantity: number;
  productId?: string | null;
  name?: string | null;
}

export interface SavedCartDocument {
  id: string;
  name: string;
  ownerUserId: string;
  ownerEmail: string;
  contractId: string;
  visibility: SavedCartVisibility;
  items: SavedCartItem[];
  createdAt: string;
  updatedAt: string;
}

const FIELDS = ["id", "name", "ownerUserId", "ownerEmail", "contractId", "visibility", "items", "createdAt", "updatedAt"];
const MAX_ITEMS = 500;
const MAX_NAME = 120;

type Owner = Pick<Shopper, "userId" | "email" | "contractId">;

function requireContract(shopper: Owner): string {
  if (!shopper.contractId) throw new ForbiddenError("No contract is associated with this user");
  return shopper.contractId;
}

export function sanitizeName(name: string): string {
  const n = String(name ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, MAX_NAME);
  if (!n) throw new BadRequestError("Name is required");
  return n;
}

/** Merges duplicate SKUs and validates quantities. */
export function sanitizeItems(items: SavedCartItem[]): SavedCartItem[] {
  const bySku = new Map<string, SavedCartItem>();
  for (const it of items ?? []) {
    const skuId = String(it.skuId ?? "").trim();
    const quantity = Math.floor(Number(it.quantity));
    if (!/^[\w.-]{1,64}$/.test(skuId)) throw new BadRequestError(`Invalid SKU "${skuId}"`);
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 100_000) {
      throw new BadRequestError(`Invalid quantity for SKU ${skuId}`);
    }
    const seller = String(it.seller ?? "1").trim() || "1";
    const key = `${skuId}::${seller}`;
    const prev = bySku.get(key);
    if (prev) prev.quantity += quantity;
    else
      bySku.set(key, {
        skuId,
        seller,
        quantity,
        productId: it.productId ?? null,
        name: it.name ? String(it.name).slice(0, 200) : null,
      });
  }
  if (bySku.size > MAX_ITEMS) throw new BadRequestError(`A saved cart can hold at most ${MAX_ITEMS} items`);
  return [...bySku.values()];
}

/** True when `shopper` may read the cart. */
export function canRead(doc: SavedCartDocument, shopper: Owner): boolean {
  if (!shopper.contractId || doc.contractId !== shopper.contractId) return false;
  return doc.ownerUserId === shopper.userId || doc.visibility === "organization";
}

/** True when `shopper` may change or delete the cart. */
export function canWrite(doc: SavedCartDocument, shopper: Owner): boolean {
  return Boolean(shopper.contractId) && doc.contractId === shopper.contractId && doc.ownerUserId === shopper.userId;
}

export async function listSavedCarts(shopper: Owner): Promise<SavedCartDocument[]> {
  const contractId = escapeWhere(requireContract(shopper));
  const userId = escapeWhere(shopper.userId);
  const docs = await masterData.search<SavedCartDocument>(SAVED_CART_ENTITY, {
    schema: SAVED_CART_SCHEMA,
    fields: FIELDS,
    where: `contractId="${contractId}" AND (ownerUserId="${userId}" OR visibility="organization")`,
    sort: "updatedAt DESC",
    to: 99,
  });
  // Defense in depth: never trust the search filter alone.
  return docs.filter((d) => canRead(d, shopper));
}

export async function getSavedCart(shopper: Owner, id: string): Promise<SavedCartDocument> {
  if (!/^[\w-]{1,64}$/.test(id)) throw new NotFoundError("Saved cart not found");
  let doc: SavedCartDocument | null = null;
  try {
    doc = await masterData.get<SavedCartDocument>(SAVED_CART_ENTITY, id, FIELDS, SAVED_CART_SCHEMA);
  } catch {
    doc = null;
  }
  // Same error for "missing" and "not yours", so ids cannot be probed.
  if (!doc || !canRead(doc, shopper)) throw new NotFoundError("Saved cart not found");
  return { ...doc, id };
}

export async function createSavedCart(
  shopper: Owner,
  input: { name: string; items: SavedCartItem[]; visibility?: SavedCartVisibility },
): Promise<SavedCartDocument> {
  const contractId = requireContract(shopper);
  const now = new Date().toISOString();
  const doc: Omit<SavedCartDocument, "id"> = {
    name: sanitizeName(input.name),
    ownerUserId: shopper.userId,
    ownerEmail: shopper.email,
    contractId,
    visibility: input.visibility === "organization" ? "organization" : "private",
    items: sanitizeItems(input.items),
    createdAt: now,
    updatedAt: now,
  };
  if (doc.items.length === 0) throw new BadRequestError("A saved cart needs at least one item");
  const id = createdId(await masterData.create(SAVED_CART_ENTITY, doc, SAVED_CART_SCHEMA));
  if (!id) throw new Error("Master Data returned no id");
  return { ...doc, id };
}

export async function updateSavedCart(
  shopper: Owner,
  id: string,
  patch: { name?: string; items?: SavedCartItem[]; visibility?: SavedCartVisibility },
): Promise<SavedCartDocument> {
  const doc = await getSavedCart(shopper, id);
  if (!canWrite(doc, shopper)) throw new ForbiddenError("Only the owner can change this saved cart");
  const changes: Partial<SavedCartDocument> = { updatedAt: new Date().toISOString() };
  if (patch.name !== undefined) changes.name = sanitizeName(patch.name);
  if (patch.items !== undefined) changes.items = sanitizeItems(patch.items);
  if (patch.visibility !== undefined) changes.visibility = patch.visibility === "organization" ? "organization" : "private";
  // The v2 schema validates required fields on PATCH too, so send the whole document.
  const next = { ...doc, ...changes };
  const body: Partial<SavedCartDocument> = { ...next };
  delete body.id;
  await masterData.patch(SAVED_CART_ENTITY, id, body, SAVED_CART_SCHEMA);
  return next;
}

export async function deleteSavedCart(shopper: Owner, id: string): Promise<boolean> {
  const doc = await getSavedCart(shopper, id);
  if (!canWrite(doc, shopper)) throw new ForbiddenError("Only the owner can delete this saved cart");
  await masterData.remove(SAVED_CART_ENTITY, id);
  return true;
}
