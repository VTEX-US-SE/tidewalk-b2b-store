import { addCases, toggleWishlist } from "@/app/actions";
import { HeartIcon } from "@/components/site/icons";
import { ProductTile } from "@/components/site/ProductTile";
import type { BadgeTone } from "@/components/site/Badge";
import type { Product } from "@/lib/domain/types";
import { formatUsd } from "@/lib/format";
import { galleryOf, netOf, swatchOf, tiersOf } from "./product-view";

export interface TileQuota {
  remaining: number;
  allocated: number;
}

/**
 * The source's product tile (SKIN's ProductTile) with the B2B data a buyer
 * needs: net price with the MSRP struck, case pack, next volume tier,
 * new-product allocation left, stock at the buyer's DC, and an add-case
 * control in the tile slot.
 */
export function B2bProductTile({
  p, priceListId, favorite = false, quota, homeStock, dcLabel, back, canBuy = true, compact = false,
}: {
  p: Product;
  priceListId: string;
  favorite?: boolean;
  quota?: TileQuota | null;
  homeStock?: number;
  dcLabel?: string;
  /** Where the add-case action returns to. */
  back: string;
  canBuy?: boolean;
  /** Carousel variant: no add control. */
  compact?: boolean;
}) {
  const tiers = tiersOf(p, priceListId);
  const next = tiers.find((t) => t.minQuantity > 1);
  const href = `/products/${encodeURIComponent(p.id)}`;
  const images = galleryOf(p);
  const badges: { label: string; tone?: BadgeTone }[] = [];
  if (p.isNew) badges.push({ label: "New", tone: "new" });
  if (p.reviewCount >= 50 && p.rating >= 4.5) badges.push({ label: "Bestseller", tone: "info" });
  if (homeStock === 0) badges.push({ label: "Out of stock", tone: "neutral" });

  return (
    <div data-capability="02" className="h-full">
      <ProductTile
        href={href}
        name={p.name}
        image={images[0] ? { src: images[0], alt: p.name } : undefined}
        hoverImage={images[1] ? { src: images[1], alt: "" } : undefined}
        swatches={p.colors.map((c) => ({ name: c, hex: swatchOf(c).startsWith("#") ? swatchOf(c) : undefined }))}
        price={netOf(p, priceListId) / 100}
        msrp={p.msrp ? p.msrp / 100 : undefined}
        priceUnit="/ pair"
        badges={badges}
        meta={
          <>
            Case of {p.casePack}
            {next ? <> · <span style={{ color: "var(--tw-success)" }}>{formatUsd(next.unitPrice)} at {next.minQuantity}+</span></> : null}
          </>
        }
        corner={
          <form action={toggleWishlist}>
            <input type="hidden" name="productId" value={p.id} />
            <input type="hidden" name="back" value={back} />
            <button aria-pressed={favorite} aria-label={favorite ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`}
              className="grid h-8 w-8 place-items-center" style={{ color: favorite ? "var(--tw-red)" : "inherit" }}>
              <HeartIcon aria-hidden="true" fill={favorite ? "currentColor" : "none"} />
            </button>
          </form>
        }
      >
        {p.isNew && quota ? (
          <p data-capability="08" className="text-[12px]" style={{ color: quota.remaining > 0 ? "var(--tw-ink)" : "var(--tw-red-dark)" }}
            title="Pairs left in your sales rep's allocation for this new product">
            {quota.remaining} of {quota.allocated} pairs left in allocation
          </p>
        ) : null}
        {homeStock !== undefined && homeStock > 0 ? (
          <p data-capability="10" className="text-[12px]" style={{ color: "var(--tw-muted)" }}>
            {homeStock.toLocaleString("en-US")} pairs at {dcLabel ?? "your DC"}
          </p>
        ) : null}
        {!compact && canBuy ? (
          <form action={addCases} className="mt-2 flex flex-wrap items-center gap-1" data-capability="03">
            <input type="hidden" name="productId" value={p.id} />
            <input type="hidden" name="casePack" value={p.casePack} />
            <input type="hidden" name="back" value={back} />
            <label className="tw-sr-only" htmlFor={`sku-${p.id}`}>Color and size for {p.name}</label>
            <select id={`sku-${p.id}`} name="skuId" required defaultValue=""
              className="min-w-0 flex-1 rounded-[4px] border border-[var(--tw-gray-300)] bg-white px-2 py-2 text-[12px]">
              <option value="" disabled>Color / US size</option>
              {p.skus.map((k) => <option key={k.id} value={k.id}>{k.color ? `${k.color}, ` : ""}{k.size}</option>)}
            </select>
            <label className="tw-sr-only" htmlFor={`cases-${p.id}`}>Cases of {p.casePack}</label>
            <input id={`cases-${p.id}`} name="cases" type="number" min={1} defaultValue={1}
              className="w-12 rounded-[4px] border border-[var(--tw-gray-300)] px-1.5 py-2 text-right text-[12px]" />
            <button className="w-full rounded-[24px] bg-[var(--tw-ink)] px-3 py-2 text-[12px] font-bold text-white hover:opacity-85">
              Add case
            </button>
          </form>
        ) : null}
      </ProductTile>
    </div>
  );
}
