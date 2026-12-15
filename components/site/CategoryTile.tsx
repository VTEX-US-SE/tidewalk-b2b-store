import Link from "next/link";
import type { CSSProperties } from "react";
import { cx } from "./cx";

export type CategoryTileProps = {
  label: string;
  href: string;
  image?: { src: string; alt: string };
  fallbackColor?: string;
  /** CSS aspect-ratio, default "3 / 4" (home category row). "16 / 10" for the gift tiles. */
  ratio?: string;
  /** "caps" = uppercase underlined label (category row); "plain" = sentence case (gift tiles). */
  labelStyle?: "caps" | "plain";
  className?: string;
};

/** Image tile with a centered underlined label at the bottom (home "WOMEN / MEN / KIDS" row). */
export function CategoryTile({ label, href, image, fallbackColor, ratio, labelStyle = "caps", className }: CategoryTileProps) {
  const style = { ...(ratio ? { "--tw-cat-ratio": ratio } : {}), ...(fallbackColor ? { "--tw-cat-bg": fallbackColor } : {}) } as CSSProperties;
  return (
    <Link href={href} className={cx("tw-cat-tile", labelStyle === "plain" && "tw-cat-tile--plain", className)} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image ? <img className="tw-cat-tile__img" src={image.src} alt={image.alt} loading="lazy" /> : null}
      <span className="tw-cat-tile__label">
        <span>{label}</span>
      </span>
    </Link>
  );
}
