import { CategoryTile } from "@/components/site/CategoryTile";
import { EditorialSplit } from "@/components/site/EditorialSplit";
import { HeroBanner } from "@/components/site/HeroBanner";
import type { PriceTier } from "@/lib/domain/types";
import { formatUsd } from "@/lib/format";

/** Last day of next month, as the pre-season order deadline (demo rule). */
export function preseasonDeadline(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 0));
}

export function daysUntil(date: Date, now = new Date()): number {
  return Math.max(0, Math.ceil((date.getTime() - now.getTime()) / 86_400_000));
}

/**
 * The source's full-width campaign hero, reframed for a wholesale buyer: the
 * pre-season order window with its deadline and days left (capability 08,
 * new styles are allocated per sales rep).
 */
export function PreSeasonHero({ image, mobileImage, deadline, days, newCount, quotaNote }: {
  image?: string;
  mobileImage?: string;
  deadline: Date;
  days: number;
  newCount: number;
  quotaNote?: string;
}) {
  const when = deadline.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  return (
    <div data-capability="08">
      <HeroBanner
        eyebrow={`Spring/Summer 2027 pre-season · Order by ${when}${days ? ` (${days} days left)` : ""}`}
        headline="Pre-season order"
        sub={
          <>
            Book next season&apos;s styles at pre-season prices.{newCount ? ` ${newCount} new styles ship first to accounts that order by the deadline.` : " New styles ship first to accounts that order by the deadline."}
            {quotaNote ? <><br />{quotaNote}</> : null}
          </>
        }
        ctas={[
          { label: "Book new styles", href: "/catalog?new=1" },
          { label: "Request a quote", href: "/quotes", variant: "dark" },
        ]}
        image={image ? { src: image, alt: "Tidewalk pre-season collection", mobileSrc: mobileImage } : undefined}
        fallbackColor="#5b3a2e"
        height={640}
        mobileHeight={520}
        shade={0.55}
        priority
      />
    </div>
  );
}

export interface DepartmentTile {
  label: string;
  href: string;
  image?: string;
  count: number;
}

/** The source's four image tiles under the hero, limited to the buyer's catalog scope (capability 02). */
export function DepartmentTiles({ tiles }: { tiles: DepartmentTile[] }) {
  if (!tiles.length) return null;
  return (
    <section data-capability="02" aria-label="Shop by department" className="tw-container" style={{ paddingBlock: 16 }}>
      <ul className="grid grid-cols-2 gap-1 md:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}>
            <CategoryTile
              label={t.label}
              href={t.href}
              image={t.image ? { src: t.image, alt: "" } : undefined}
              fallbackColor="#efe9e1"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The source's "TAKE SUMMER WITH YOU" image + text block, carrying the
 * volume-pricing and case-pack offer (capability 03).
 */
export function VolumePromo({ tiers, casePack, image, priceListName }: {
  tiers: PriceTier[];
  casePack: number;
  image?: string;
  priceListName: string;
}) {
  const base = tiers[0]?.unitPrice ?? 0;
  return (
    <div data-capability="03">
      <EditorialSplit
        eyebrow="Buy by the case"
        title="The more cases, the lower the price"
        image={image ? { src: image, alt: "" } : undefined}
        fallbackColor="#e9e4dc"
        cta={{ label: "Order case packs by SKU", href: "/quick-order" }}
      >
        <p className="tw-split__text">
          Every style ships in case packs of {casePack} pairs, mixed across sizes. Volume tiers count every color and size of
          a style together, on top of your {priceListName} prices.
        </p>
        {tiers.length > 1 ? (
          <>
            <ul className="mt-5 grid grid-cols-2 gap-px border border-[var(--tw-gray-300)] bg-[var(--tw-gray-300)] text-[14px] sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none" aria-label="Volume tiers">
              {tiers.map((t) => (
                <li key={t.minQuantity} className="bg-white p-3">
                  <p className="font-bold">{t.minQuantity}+ pairs</p>
                  <p className="tabular-nums">{formatUsd(t.unitPrice)}</p>
                  <p style={{ color: "var(--tw-success)" }}>{base && t.unitPrice < base ? `Save ${Math.round((1 - t.unitPrice / base) * 100)}%` : "Base price"}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px]" style={{ color: "var(--tw-muted)" }}>Example: a best-selling flip flop on your price list.</p>
          </>
        ) : null}
      </EditorialSplit>
    </div>
  );
}
