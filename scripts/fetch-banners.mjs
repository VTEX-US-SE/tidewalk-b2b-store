#!/usr/bin/env node
/**
 * Downloads a source store home page's hero / campaign / editorial images
 * (read-only GETs) into public/local-assets/banners/ and writes manifest.json
 * (file, width, height, alt, section, url). Product packshots are skipped.
 *
 *   node scripts/fetch-banners.mjs <home-url> [--exclude <word>]... [--out <dir>]
 *
 * --exclude drops any image whose URL or alt text contains the word (case-insensitive):
 * pass the source brand name so branded campaign art is never kept. Still look at
 * every kept file: a brand printed inside a photo is not in its URL. Remove those
 * files and run `node scripts/fetch-banners.mjs --prune` to rewrite the manifest.
 *
 * The output folder is gitignored: these images stay local, never committed.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const excludes = [];
let outDir = path.resolve("public/local-assets/banners");
let homeUrl = null;
let prune = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--exclude") excludes.push(String(args[++i] ?? "").toLowerCase());
  else if (args[i] === "--out") outDir = path.resolve(args[++i]);
  else if (args[i] === "--prune") prune = true;
  else homeUrl = args[i];
}

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const manifestPath = path.join(outDir, "manifest.json");

if (prune) {
  const entries = JSON.parse(await readFile(manifestPath, "utf8"));
  const files = new Set(await readdir(outDir));
  const kept = entries.filter((e) => files.has(e.file));
  await writeFile(manifestPath, JSON.stringify(kept, null, 2) + "\n");
  console.log(`manifest: ${kept.length} kept, ${entries.length - kept.length} removed`);
  process.exit(0);
}
if (!homeUrl) {
  console.error("usage: node scripts/fetch-banners.mjs <home-url> [--exclude <word>]... [--out <dir>] | --prune");
  process.exit(1);
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Width/height from PNG, GIF, WebP or JPEG headers (no dependencies). */
function imageSize(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), ext: "png" };
  if (b[0] === 0x47 && b[1] === 0x49) return { width: b.readUInt16LE(6), height: b.readUInt16LE(8), ext: "gif" };
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3), ext: "webp" };
    if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, ext: "webp" };
    if (kind === "VP8L") {
      const n = b.readUInt32LE(21);
      return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1, ext: "webp" };
    }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let o = 2;
    while (o < b.length) {
      if (b[o] !== 0xff) return null;
      const m = b[o + 1];
      const len = b.readUInt16BE(o + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { width: b.readUInt16BE(o + 7), height: b.readUInt16BE(o + 5), ext: "jpg" };
      o += 2 + len;
    }
  }
  return null;
}

/** Nearest preceding page-designer component name, as the "original section". */
function sectionAt(html, index) {
  const before = html.slice(Math.max(0, index - 20000), index);
  const all = [...before.matchAll(/experience-(?:commerce_assets|commerce_layouts|assets|layouts)-([A-Za-z0-9_]+)/g)];
  if (all.length) return all[all.length - 1][1];
  const cls = [...before.matchAll(/class="([a-z][\w-]*(?:banner|hero|grid|editorial|carousel|tile)[\w-]*)/gi)];
  return cls.length ? cls[cls.length - 1][1] : "home";
}

const res = await fetch(homeUrl, { headers: { "user-agent": UA, accept: "text/html" } });
if (!res.ok) throw new Error(`GET ${homeUrl}: ${res.status}`);
const html = await res.text();
const bodyStart = Math.max(0, html.indexOf("</header>"));
const bodyEnd = html.indexOf("<footer") > 0 ? html.indexOf("<footer") : html.length;

const found = new Map();
// Campaign / editorial art: page-designer library assets anywhere in the page body
// (img, source, srcset, inline background styles), not catalog packshots or UI sprites.
const urlRe = /(?:https?:\/\/[^"'\s)]+|\/on\/demandware\.static\/[^"'\s)]+)\.(?:jpe?g|png|webp|gif)(?:\?[^"'\s)]*)?/gi;
const body = html.slice(bodyStart, bodyEnd);
let m;
while ((m = urlRe.exec(body))) {
  let url = new URL(decode(m[0]), homeUrl).toString();
  if (!/pageDesigner|\/banners?\//i.test(url) || /Sites-siteMasterCatalog|\/Subscribe\/|icon|logo|sprite|payment/i.test(url)) continue;
  url = url.split("?")[0];
  const key = url.replace(/.*\/dw[0-9a-f]+\//, "");
  if (found.has(key)) continue;
  // alt of the <img> this URL sits in, if any
  const tagStart = body.lastIndexOf("<", m.index);
  const tag = body.slice(tagStart, body.indexOf(">", m.index) + 1);
  const alt = /^<img\b/i.test(tag) ? decode(tag.match(/\balt="([^"]*)"/i)?.[1] ?? "") : "";
  found.set(key, { url, alt, section: sectionAt(html, bodyStart + m.index) });
}

await mkdir(outDir, { recursive: true });
const manifest = [];
const skipped = [];
let n = 0;
for (const e of found.values()) {
  const hay = `${new URL(e.url).pathname} ${e.alt}`.toLowerCase(); // the host may carry the brand; the path and alt decide
  const hit = excludes.find((w) => w && hay.includes(w));
  if (hit) {
    skipped.push({ url: e.url, reason: `mentions "${hit}"` });
    continue;
  }
  const r = await fetch(e.url, { headers: { "user-agent": UA, referer: homeUrl } });
  if (!r.ok) {
    skipped.push({ url: e.url, reason: `HTTP ${r.status}` });
    continue;
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const size = imageSize(buf);
  if (!size) {
    skipped.push({ url: e.url, reason: "not an image" });
    continue;
  }
  n++;
  const base = path.basename(new URL(e.url).pathname).replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase();
  const file = `${String(n).padStart(2, "0")}-${base}.${size.ext}`;
  await writeFile(path.join(outDir, file), buf);
  manifest.push({ file, width: size.width, height: size.height, alt: e.alt.replace(new RegExp(excludes.filter(Boolean).join("|") || "$^", "gi"), "").trim(), section: e.section, url: e.url });
}
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`kept ${manifest.length}, skipped ${skipped.length}`);
for (const s of skipped) console.log(`  skip ${s.reason}: ${s.url}`);
console.log(`manifest: ${path.relative(process.cwd(), manifestPath)}`);
