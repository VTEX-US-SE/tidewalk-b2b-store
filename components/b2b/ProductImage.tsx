"use client";

import { useState } from "react";

/**
 * Product image with a color fallback: when the URL is missing or fails to
 * load, a tinted panel with the product initials takes its place, so tiles and
 * galleries keep their shape.
 */
export function ProductImage({
  src, alt, tint = "#ece9e4", className = "", priority = false,
}: {
  src?: string;
  alt: string;
  tint?: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    const initials = alt.replace(/^Tidewalk\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center text-2xl font-semibold tracking-widest text-black/25 ${className}`}
        style={{ background: tint }}
      >
        {initials}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- catalog images come from a local route, sizes vary
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
    />
  );
}
