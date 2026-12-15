import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Category, Product, Sku } from "../domain/types";
import { msrpFor, pricesFor, products as fallbackProducts } from "./seed";

/**
 * Product source for the mock adapter. When the AccountHandler dump written by
 * the catalog session exists at catalog/accounthandler-dump/, products, SKUs,
 * base prices and stock are read from it; otherwise the hand-written products
 * in seed.ts are used. The dump folder is gitignored (not on Vercel), so
 * deployments use the fallback unless the dump is committed or uploaded.
 */
const ROOT = path.join(process.cwd(), "catalog");
const DUMP = path.join(ROOT, "accounthandler-dump");

const CATEGORIES: Category[] = ["Flip Flops", "Sandals", "Slides", "Espadrilles", "Slippers", "Swimwear", "Accessories"];

interface DumpProduct { data: { Id: number; Name: string; CategoryId: number; Description?: string; RefId?: string; LinkId?: string; KeyWords?: string } }
interface DumpSku { data: { Id: number; ProductId: number; Name: string; RefId?: string; UnitMultiplier?: number; IsActive?: boolean }; specs?: { FieldId: number; FieldValueId: number }[]; basePrice?: { basePrice: number } }
interface DumpCategory { id: number; name: string; children?: DumpCategory[] }
interface DumpField { FieldId: number; Name: string }
interface DumpValue { FieldValueId: number; Value: string; FieldId: number }
interface DumpStock { skuId: number; balance: { warehouseId: string; warehouseName?: string; totalQuantity: number }[] }

function readJson<T>(file: string): T | null {
  try {
    return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
  } catch {
    return null;
  }
}

/** Product ids/refIds flagged as new in catalog/b2b-seed.json (newProductQuotas), if present. */
function newProductKeys(): Set<string> {
  const seed = readJson<{ newProductQuotas?: unknown }>(path.join(ROOT, "b2b-seed.json"));
  const keys = new Set<string>();
  const list = Array.isArray(seed?.newProductQuotas) ? seed.newProductQuotas : [];
  for (const q of list as Record<string, unknown>[]) {
    for (const k of ["productId", "productRefId", "refId", "productName", "product"]) {
      if (typeof q?.[k] === "string" || typeof q?.[k] === "number") keys.add(String(q[k]).toLowerCase());
    }
  }
  return keys;
}

function loadDump(): Product[] | null {
  const prods = readJson<DumpProduct[]>(path.join(DUMP, "content", "productsAndSpecs.json"));
  const skus = readJson<DumpSku[]>(path.join(DUMP, "content", "SKUs.json"));
  if (!prods?.length || !skus?.length) return null;

  const cats = readJson<DumpCategory[]>(path.join(DUMP, "structure", "categories.json")) ?? [];
  const catPath = new Map<number, string[]>();
  const walk = (nodes: DumpCategory[], trail: string[]) => {
    for (const n of nodes) {
      catPath.set(n.id, [...trail, n.name]);
      if (n.children?.length) walk(n.children, [...trail, n.name]);
    }
  };
  walk(cats, []);

  const fields = readJson<DumpField[]>(path.join(DUMP, "structure", "Specificationfields.json")) ?? [];
  const values = new Map((readJson<DumpValue[]>(path.join(DUMP, "structure", "SpecValues.json")) ?? []).map((v) => [v.FieldValueId, v.Value]));
  const sizeFields = new Set(fields.filter((f) => /size|tamanho|talla/i.test(f.Name)).map((f) => f.FieldId));
  const colorFields = new Set(fields.filter((f) => /colou?r|\bcor\b/i.test(f.Name)).map((f) => f.FieldId));

  const stock = new Map<number, { east: number; west: number }>();
  for (const s of readJson<DumpStock[]>(path.join(DUMP, "inventory", "Stock.json")) ?? []) {
    const acc = { east: 0, west: 0 };
    for (const b of s.balance ?? []) {
      const label = `${b.warehouseId} ${b.warehouseName ?? ""}`.toLowerCase();
      if (/west|colorado|denver|\bco\b/.test(label)) acc.west += b.totalQuantity;
      else acc.east += b.totalQuantity;
    }
    stock.set(s.skuId, acc);
  }

  const fresh = newProductKeys();
  const skusByProduct = new Map<number, DumpSku[]>();
  for (const s of skus) {
    if (s.data.IsActive === false) continue;
    const list = skusByProduct.get(s.data.ProductId) ?? [];
    list.push(s);
    skusByProduct.set(s.data.ProductId, list);
  }

  const out: Product[] = [];
  for (const p of prods) {
    const list = skusByProduct.get(p.data.Id);
    if (!list?.length) continue;
    const trail = catPath.get(p.data.CategoryId) ?? [];
    const category = (trail.map((t) => CATEGORIES.find((c) => c.toLowerCase() === t.toLowerCase())).find(Boolean) ??
      CATEGORIES.find((c) => trail.join(" ").toLowerCase().includes(c.toLowerCase().replace(/s$/, ""))) ?? "Accessories") as Category;
    const leaf = trail[trail.length - 1];
    const mapped: Sku[] = list.map((s) => {
      const spec = (ids: Set<number>) => s.specs?.find((x) => ids.has(x.FieldId));
      const size = values.get(spec(sizeFields)?.FieldValueId ?? -1) ?? s.data.Name.replace(p.data.Name, "").trim() ?? "One Size";
      const color = values.get(spec(colorFields)?.FieldValueId ?? -1) ?? "";
      return { id: (s.data.RefId?.trim() || `TW-${s.data.Id}`).toUpperCase(), color, size: size || "One Size", stock: stock.get(s.data.Id) ?? { east: 0, west: 0 } };
    });
    const base = Math.round((list.find((s) => s.basePrice?.basePrice)?.basePrice?.basePrice ?? 10) * 100);
    const keys = [p.data.Id, p.data.RefId, p.data.LinkId, p.data.Name].filter(Boolean).map((k) => String(k).toLowerCase());
    const isNew = keys.some((k) => fresh.has(k));
    out.push({
      id: p.data.LinkId || String(p.data.Id),
      name: p.data.Name,
      category,
      subcategory: leaf && leaf.toLowerCase() !== category.toLowerCase() ? leaf : undefined,
      description: p.data.Description ?? "",
      colors: [...new Set(mapped.map((s) => s.color).filter(Boolean))],
      msrp: msrpFor(base),
      collections: isNew ? ["core", "new-season"] : ["core"],
      isNew,
      rating: 0,
      reviewCount: 0,
      casePack: Math.max(1, Math.round(list[0].data.UnitMultiplier ?? 6)),
      skus: mapped,
      prices: pricesFor(base),
    });
  }
  return out.length ? out : null;
}

let cache: { products: Product[]; source: "dump" | "seed" } | null = null;

export function catalogProducts(): { products: Product[]; source: "dump" | "seed" } {
  if (process.env.TIDEWALK_IGNORE_DUMP === "1") return { products: fallbackProducts, source: "seed" };
  if (!cache) {
    const dump = loadDump();
    cache = dump ? { products: dump, source: "dump" } : { products: fallbackProducts, source: "seed" };
  }
  return cache;
}
