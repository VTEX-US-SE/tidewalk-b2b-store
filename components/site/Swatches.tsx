import Link from "next/link";
import { cx } from "./cx";

export type Swatch = {
  name: string;
  /** CSS color, e.g. "#1a1a1e". Ignored when `image` is set. */
  hex?: string;
  /** Swatch image (texture/print). */
  image?: string;
  href?: string;
  selected?: boolean;
  available?: boolean;
};

export type SwatchesProps = {
  swatches: Swatch[];
  /** Show at most this many, then "+N". */
  max?: number;
  size?: "sm" | "md" | "lg";
  /** Link for the "+N" overflow, usually the PDP. */
  moreHref?: string;
  label?: string;
  className?: string;
};

/** Round color swatches with a white ring and gray outline, like the source tiles and PDP. */
export function Swatches({ swatches, max, size = "sm", moreHref, label = "Colors", className }: SwatchesProps) {
  const shown = max ? swatches.slice(0, max) : swatches;
  const rest = swatches.length - shown.length;
  return (
    <ul className={cx("tw-swatches", size !== "sm" && `tw-swatches--${size}`, className)} aria-label={label}>
      {shown.map((s) => {
        const style = s.image ? { backgroundImage: `url(${s.image})` } : { background: s.hex ?? "#ccc" };
        const cls = cx("tw-swatch", s.available === false && "tw-swatch--na");
        return (
          <li key={s.name}>
            {s.href ? (
              <Link href={s.href} className={cls} style={style} title={s.name} aria-label={s.name} aria-current={s.selected ? "true" : undefined} />
            ) : (
              <span className={cls} style={style} title={s.name} role="img" aria-label={s.name} aria-current={s.selected ? "true" : undefined} />
            )}
          </li>
        );
      })}
      {rest > 0 ? (
        <li>
          {moreHref ? (
            <Link href={moreHref} className="tw-swatches__more">
              +{rest}
            </Link>
          ) : (
            <span className="tw-swatches__more">+{rest}</span>
          )}
        </li>
      ) : null}
    </ul>
  );
}
