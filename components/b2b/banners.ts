import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Local banner images (public/local-assets/banners/, gitignored) listed in its
 * manifest.json. The manifest may be an array or an object of entries; each
 * entry names its file in `file`, `src`, `path` or `url`, and may carry a
 * `slot`, `id` or `name` to pick it by. Returns public URLs, or [] when the
 * folder is absent (e.g. on Vercel), so callers fall back to product imagery.
 */
export interface Banner {
  src: string;
  key: string;
  alt?: string;
}

const DIR = path.join(process.cwd(), "public", "local-assets", "banners");

export function localBanners(): Banner[] {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path.join(DIR, "manifest.json"), "utf8"));
  } catch {
    return [];
  }
  const entries: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Object.entries(raw as Record<string, unknown>).flatMap(([k, v]) =>
        Array.isArray(v) ? v : typeof v === "string" ? [{ key: k, file: v }] : [{ key: k, ...(v as object) }])
      : [];
  const out: Banner[] = [];
  for (const e of entries) {
    if (!e || typeof e !== "object") continue;
    const r = e as Record<string, unknown>;
    const file = [r.file, r.src, r.path, r.url, r.local].find((v): v is string => typeof v === "string");
    if (!file) continue;
    const src = /^(https?:)?\//.test(file) ? file : `/local-assets/banners/${file.replace(/^\.?\/?/, "")}`;
    const key = [r.slot, r.key, r.id, r.name, r.section, file].find((v): v is string => typeof v === "string") ?? file;
    out.push({ src, key, alt: typeof r.alt === "string" ? r.alt : undefined });
  }
  return out;
}

/** The first banner whose key matches one of the patterns, else the nth banner. */
export function pickBanner(banners: Banner[], patterns: RegExp[], fallbackIndex = 0): Banner | undefined {
  for (const re of patterns) {
    const hit = banners.find((b) => re.test(b.key) || re.test(b.src));
    if (hit) return hit;
  }
  return banners[fallbackIndex];
}
