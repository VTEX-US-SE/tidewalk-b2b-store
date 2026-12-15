import type { CSSProperties, ReactNode } from "react";
import { Button, type ButtonVariant } from "./Button";
import { cx } from "./cx";

export type HeroCta = { label: string; href: string; variant?: ButtonVariant };

export type HeroBannerProps = {
  headline: string;
  eyebrow?: string;
  sub?: ReactNode;
  ctas?: HeroCta[];
  /** Desktop image. When missing (or still loading) the `fallbackColor` block shows. */
  image?: { src: string; alt: string; mobileSrc?: string };
  fallbackColor?: string;
  /** "light" = white text over a dark image (default); "dark" = ink text over a light image. */
  theme?: "light" | "dark";
  align?: "left" | "center";
  /** Min height at >=768px and below, in px. */
  height?: number;
  mobileHeight?: number;
  /** Bottom gradient strength for text contrast, 0 to 1. */
  shade?: number;
  /** Use on the first hero of a page (eager image). */
  priority?: boolean;
  className?: string;
};

/** Full-width campaign banner: image (or color block), headline, sub, pill CTAs. */
export function HeroBanner({
  headline,
  eyebrow,
  sub,
  ctas = [],
  image,
  fallbackColor = "#1a1a1e",
  theme = "light",
  align = "left",
  height,
  mobileHeight,
  shade,
  priority,
  className,
}: HeroBannerProps) {
  const style = {
    "--tw-hero-bg": fallbackColor,
    ...(height ? { "--tw-hero-h": `${height}px` } : {}),
    ...(mobileHeight ? { "--tw-hero-h-mobile": `${mobileHeight}px` } : {}),
    ...(shade !== undefined ? { "--tw-hero-shade": String(shade) } : {}),
  } as CSSProperties;
  return (
    <section className={cx("tw-hero", `tw-hero--${align}`, theme === "dark" && "tw-hero--dark", className)} style={style}>
      {image ? (
        <picture className="tw-hero__picture">
          {image.mobileSrc ? <source media="(max-width: 767.98px)" srcSet={image.mobileSrc} /> : null}
          <img className="tw-hero__img" src={image.src} alt={image.alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} />
        </picture>
      ) : null}
      <div className="tw-hero__content">
        {eyebrow ? <span className="tw-hero__eyebrow">{eyebrow}</span> : null}
        <h2 className="tw-hero__headline">{headline}</h2>
        {sub ? <p className="tw-hero__sub">{sub}</p> : null}
        {ctas.length ? (
          <div className="tw-hero__ctas">
            {ctas.map((c, i) => (
              <Button key={c.href + c.label} href={c.href} variant={c.variant ?? (i === 0 ? (theme === "light" ? "light" : "primary") : "secondary")}>
                {c.label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
