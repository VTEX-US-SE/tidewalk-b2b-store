"use client";

// next/image loader: VTEX file manager resizes on the fly with
// /arquivos/ids/{id}-{width}-{height}/name.jpg ("auto" keeps the ratio).
// Other sources are returned as-is.
export default function vtexImageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const m = src.match(/^(https:\/\/[a-z0-9-]+\.vtexassets\.com\/arquivos\/ids\/)(\d+)(?:-\d+-(?:\d+|auto))?(\/.*)$/i);
  if (!m) return src;
  return `${m[1]}${m[2]}-${width}-auto${m[3]}`;
}
