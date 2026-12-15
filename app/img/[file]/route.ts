import { readFile } from "node:fs/promises";
import path from "node:path";

// Serves product images from the local catalog dump (catalog/accounthandler-dump/content/images, gitignored).
// Where the dump is absent (Vercel), answers a neutral placeholder so tiles keep their shape.
const IMAGES_DIR = path.join(process.cwd(), "catalog", "accounthandler-dump", "content", "images");
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><rect width="800" height="800" fill="#F4F4F4"/><text x="400" y="410" font-family="Manrope, sans-serif" font-size="36" font-weight="700" fill="#D2D2D2" text-anchor="middle">TIDEWALK</text></svg>`;

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const name = path.basename(decodeURIComponent(file));
  const type = TYPES[path.extname(name).toLowerCase()];
  if (type && name === decodeURIComponent(file)) {
    try {
      const bytes = await readFile(path.join(IMAGES_DIR, name));
      return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
    } catch {
      // fall through to the placeholder
    }
  }
  return new Response(PLACEHOLDER, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=300" } });
}
