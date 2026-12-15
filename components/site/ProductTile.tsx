import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "./Badge";
import { PriceBlock } from "./PriceBlock";
import { Swatches, type Swatch } from "./Swatches";
import { WishlistButton, type WishlistButtonProps } from "./WishlistButton";
import { cx } from "./cx";

export type ProductTileProps = {
  href: string;
  name: string;
  image?: { src: string; alt?: string };
  /** Shown on hover (lifestyle shot in the source). */
  hoverImage?: { src: string; alt?: string };
  /** "contain" (default) for packshots on gray; "cover" for lifestyle photos. */
  fit?: "contain" | "cover";
  swatches?: Swatch[];
  maxSwatches?: number;
  /** Customer's net price. */
  price?: number;
  msrp?: number;
  currency?: string;
  priceLabel?: string;
  priceUnit?: string;
  badges?: { label: string; tone?: BadgeTone }[];
  /** Small gray line under the name, e.g. "Style 4000029 · 12 colors". */
  meta?: ReactNode;
  /** Top-left slot over the image. Overrides `wishlist`. */
  corner?: ReactNode;
  /** Default corner: heart toggle posting `productId` to `action`, filled when `saved`. */
  wishlist?: Omit<WishlistButtonProps, "className">;
  /** Slot under the price: case-quantity add control, stock note. */
  children?: ReactNode;
  className?: string;
};

/**
 * Source-style product tile: square image on light gray, hover swap to a
 * second image, swatches, name, price. Pure CSS hover, so it stays a server component.
 */
export function ProductTile({
  href,
  name,
  image,
  hoverImage,
  fit = "contain",
  swatches,
  maxSwatches = 5,
  price,
  msrp,
  currency,
  priceLabel,
  priceUnit,
  badges,
  meta,
  corner,
  wishlist,
  children,
  className,
}: ProductTileProps) {
  return (
    <article className={cx("tw-tile", className)}>
      <Link href={href} className="tw-tile__media" tabIndex={-1} aria-hidden="true">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={cx("tw-tile__img tw-tile__img--main", fit === "cover" && "tw-tile__img--cover", hoverImage && "tw-has-alt")}
            src={image.src}
            alt=""
            loading="lazy"
          />
        ) : (
          <span className="tw-tile__fallback">No image</span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {hoverImage ? <img className="tw-tile__img tw-tile__img--alt" src={hoverImage.src} alt="" loading="lazy" /> : null}
        {badges?.length ? (
          <span className="tw-tile__badges">
            {badges.map((b) => (
              <Badge key={b.label} tone={b.tone}>
                {b.label}
              </Badge>
            ))}
          </span>
        ) : null}
      </Link>
      {corner || wishlist ? <div className="tw-tile__corner">{corner ?? <WishlistButton {...wishlist!} />}</div> : null}
      <div className="tw-tile__body">
        {swatches?.length ? <Swatches swatches={swatches} max={maxSwatches} moreHref={href} /> : null}
        <Link href={href} className="tw-tile__name">
          {name}
        </Link>
        {meta ? <div className="tw-tile__meta">{meta}</div> : null}
        {price !== undefined ? <PriceBlock net={price} msrp={msrp} currency={currency} label={priceLabel} unit={priceUnit} /> : null}
        {children ? <div className="tw-tile__slot">{children}</div> : null}
      </div>
    </article>
  );
}
