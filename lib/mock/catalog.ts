import "server-only";
import path from "node:path";
import type { PriceTier, Product, Sku } from "../domain/types";
import { b2bSeed, DUMP_DIR, readJson } from "./files";
import { products as fallbackProducts } from "./seed";

/**
 * Product source for the mock adapter.
 *
 * With catalog/accounthandler-dump/ present (written by the catalog session,
 * gitignored), products, SKUs (id = SKU RefId), images, stock per DC and base
 * prices come from the dump, and per-customer prices from catalog/b2b-seed.json
 * (price tables as percent off the base price, fixed-price overrides and volume
 * tiers). The base price is the consumer price, shown as MSRP.
 * Without the dump (e.g. on Vercel) the hand-written products in seed.ts are used.
 */
interface DumpProduct {
  data: { Id: number; Name: string; CategoryId: number; Description?: string; RefId?: string; LinkId?: string };
  specs?: { Name?: string; Value?: string[] }[];
}
interface DumpSku {
  data: { Id: number; ProductId: number; Name: string; RefId?: string; IsActive?: boolean };
  specs?: { FieldId: number; FieldValueId: number }[];
  files?: { localFile?: string; Position?: number; IsMain?: boolean }[];
  basePrice?: { basePrice: number };
}
interface DumpCategory { id: number; name: string; children?: DumpCategory[] }
interface DumpField { FieldId: number; Name: string }
interface DumpValue { FieldValueId: number; Value: string }
interface DumpStock { skuId: number; balance: { warehouseId: string; totalQuantity: number }[] }

const CATEGORY_NAMES = ["Flip Flops", "Sandals", "Slides", "Espadrilles", "Slippers", "Swimwear", "Accessories"];

export function imageUrl(file: string) {
  return `/img/${encodeURIComponent(file)}`;
}

function stripHtml(html: string) {
  return html.replace(/<\/p>\s*<p>/g, "\n\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
}

/** Volume ladder from the seed: base net, then percent off at each minimum quantity. */
function ladderFrom(net: number, tiers: { minQuantity: number; percentOff: number }[]): PriceTier[] {
  const out: PriceTier[] = [{ minQuantity: 1, unitPrice: net }];
  for (const t of [...tiers].sort((a, b) => a.minQuantity - b.minQuantity)) {
    if (t.minQuantity > 1) out.push({ minQuantity: t.minQuantity, unitPrice: Math.round(net * (1 - t.percentOff / 100)) });
  }
  return out;
}

function loadDump(): Product[] | null {
  const prods = readJson<DumpProduct[]>(path.join(DUMP_DIR, "content", "productsAndSpecs.json"));
  const skus = readJson<DumpSku[]>(path.join(DUMP_DIR, "content", "SKUs.json"));
  if (!prods?.length || !skus?.length) return null;
  const seed = b2bSeed();

  const catPath = new Map<number, string[]>();
  const walk = (nodes: DumpCategory[], trail: string[]) => {
    for (const n of nodes) {
      catPath.set(n.id, [...trail, n.name]);
      if (n.children?.length) walk(n.children, [...trail, n.name]);
    }
  };
  walk(readJson<DumpCategory[]>(path.join(DUMP_DIR, "structure", "categories.json")) ?? [], []);

  const fields = readJson<DumpField[]>(path.join(DUMP_DIR, "structure", "Specificationfields.json")) ?? [];
  const values = new Map((readJson<DumpValue[]>(path.join(DUMP_DIR, "structure", "SpecValues.json")) ?? []).map((v) => [v.FieldValueId, v.Value]));
  const sizeFields = new Set(fields.filter((f) => /size/i.test(f.Name)).map((f) => f.FieldId));
  const colorFields = new Set(fields.filter((f) => /colou?r/i.test(f.Name)).map((f) => f.FieldId));

  const stock = new Map<number, { east: number; west: number }>();
  for (const s of readJson<DumpStock[]>(path.join(DUMP_DIR, "inventory", "Stock.json")) ?? []) {
    const acc = { east: 0, west: 0 };
    for (const b of s.balance ?? []) {
      if (/west/i.test(b.warehouseId)) acc.west += b.totalQuantity;
      else acc.east += b.totalQuantity;
    }
    stock.set(s.skuId, acc);
  }

  const newRefs = new Set((seed?.newProductQuotas?.newProducts ?? []).map((n) => String(n.productRefId)));
  const tiers = seed?.volumeTiers ?? [];
  const tables = seed?.priceTables ?? [];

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
    const leaf = trail[trail.length - 1] ?? "Other";
    const category = trail.slice(1).find((t) => CATEGORY_NAMES.includes(t)) ?? leaf;
    const mapped: Sku[] = list.map((s) => {
      const spec = (ids: Set<number>) => s.specs?.find((x) => ids.has(x.FieldId));
      const files = [...(s.files ?? [])].sort((a, b) => (a.Position ?? 0) - (b.Position ?? 0)).flatMap((f) => (f.localFile ? [imageUrl(f.localFile)] : []));
      return {
        id: s.data.RefId?.trim() || String(s.data.Id),
        color: values.get(spec(colorFields)?.FieldValueId ?? -1) ?? "",
        size: values.get(spec(sizeFields)?.FieldValueId ?? -1) ?? "One Size",
        stock: stock.get(s.data.Id) ?? { east: 0, west: 0 },
        images: files,
      };
    });
    const base = Math.round((list.find((s) => s.basePrice?.basePrice)?.basePrice?.basePrice ?? 0) * 100);
    const ref = p.data.RefId?.trim() || String(p.data.Id);
    const casePackSpec = p.specs?.find((x) => /case\s*pack/i.test(x.Name ?? ""))?.Value?.[0];
    const prices: Record<string, PriceTier[]> = {};
    for (const t of tables) {
      const override = t.overrides?.find((o) => String(o.productRefId) === ref);
      const net = override ? Math.round(override.fixedPriceUSD * 100) : Math.round(base * (1 - (t.rule?.percent ?? 0) / 100));
      prices[t.id] = ladderFrom(net, tiers);
    }
    out.push({
      id: p.data.LinkId || ref,
      name: p.data.Name,
      category,
      department: trail[0],
      subcategory: leaf !== category ? leaf : undefined,
      description: stripHtml(p.data.Description ?? ""),
      colors: [...new Set(mapped.map((s) => s.color).filter(Boolean))],
      msrp: base,
      collections: [`cat-${p.data.CategoryId}`],
      isNew: newRefs.has(ref),
      rating: 4 + ((p.data.Id * 7) % 10) / 10,
      reviewCount: 5 + ((p.data.Id * 37) % 140),
      casePack: Number(casePackSpec?.match(/\d+/)?.[0]) || 6,
      skus: mapped,
      prices,
    });
  }
  return out.length ? out : null;
}

/** Dump category ids for the fallback products' categories (Women's footwear and swimwear). */
const FALLBACK_CATEGORY_IDS: Record<string, number> = {
  "Flip Flops": 8, Sandals: 9, Slides: 10, Espadrilles: 11, Slippers: 12, Swimwear: 5,
};

/**
 * Without the dump, the hand-written products are re-priced with the seed's
 * price tables (percent off the MSRP) and scoped by the seed's category ids,
 * so organizations, users and price lists stay the same in both cases.
 */
function fallbackWithSeed(): Product[] {
  const seed = b2bSeed();
  if (!seed) return fallbackProducts;
  return fallbackProducts.map((p) => ({
    ...p,
    department: "Women",
    collections: [`cat-${FALLBACK_CATEGORY_IDS[p.category] ?? 8}`],
    prices: Object.fromEntries(
      seed.priceTables.map((t) => [t.id, ladderFrom(Math.round(p.msrp * (1 - (t.rule?.percent ?? 0) / 100)), seed.volumeTiers)]),
    ),
  }));
}

let cache: { products: Product[]; source: "dump" | "seed" } | null = null;

export function catalogProducts(): { products: Product[]; source: "dump" | "seed" } {
  if (!cache) {
    const dump = process.env.TIDEWALK_IGNORE_DUMP === "1" ? null : loadDump();
    cache = dump ? { products: dump, source: "dump" } : { products: fallbackWithSeed(), source: "seed" };
  }
  return cache;
}

export function productBySkuRef(skuId: string) {
  for (const p of catalogProducts().products) {
    const sku = p.skus.find((s) => s.id.toUpperCase() === skuId.toUpperCase());
    if (sku) return { product: p, sku };
  }
  return null;
}
