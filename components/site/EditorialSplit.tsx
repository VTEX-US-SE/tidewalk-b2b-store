import type { CSSProperties, ReactNode } from "react";
import { Button } from "./Button";
import { cx } from "./cx";

export type EditorialSplitProps = {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
  image?: { src: string; alt: string };
  fallbackColor?: string;
  cta?: { label: string; href: string };
  /** Image on the right at desktop. */
  reverse?: boolean;
  className?: string;
};

/** Image + text block ("Wherever you're going / TAKE SUMMER WITH YOU"), CTA as an underlined link. */
export function EditorialSplit({ title, eyebrow, children, image, fallbackColor, cta, reverse, className }: EditorialSplitProps) {
  return (
    <section className={cx("tw-split", reverse && "tw-split--reverse", className)}>
      <div className="tw-split__media" style={fallbackColor ? ({ "--tw-split-bg": fallbackColor } as CSSProperties) : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image ? <img src={image.src} alt={image.alt} loading="lazy" /> : null}
      </div>
      <div className="tw-split__body">
        {eyebrow ? <span className="tw-split__eyebrow">{eyebrow}</span> : null}
        <h2 className="tw-split__title">{title}</h2>
        {typeof children === "string" ? <p className="tw-split__text">{children}</p> : children}
        {cta ? (
          <div style={{ marginTop: 24 }}>
            <Button href={cta.href} variant="link">
              {cta.label}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
