import { cx } from "./cx";

export type PriceBlockProps = {
  /** The customer's net price (what they pay). */
  net: number;
  /** Manufacturer's suggested retail price, shown struck through when higher than `net`. */
  msrp?: number;
  currency?: string;
  /** Small caption above the price, e.g. "Your price". */
  label?: string;
  /** Suffix after the net price, e.g. "/ pair". */
  unit?: string;
  /** Show "-NN%" next to the prices. */
  showSavings?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const formatters = new Map<string, Intl.NumberFormat>();
export function formatMoney(value: number, currency = "USD"): string {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat("en-US", { style: "currency", currency });
    formatters.set(currency, f);
  }
  return f.format(value);
}

/** Net price with MSRP struck through, in the source's sale-price style (net in red when below MSRP). */
export function PriceBlock({ net, msrp, currency = "USD", label, unit, showSavings, size = "md", className }: PriceBlockProps) {
  const sale = msrp !== undefined && msrp > net;
  const off = sale ? Math.round((1 - net / msrp) * 100) : 0;
  return (
    <div className={cx("tw-price", sale && "tw-price--sale", size !== "md" && `tw-price--${size}`, className)}>
      {label ? <span className="tw-price__label">{label}</span> : null}
      <span className="tw-price__net">
        {sale ? <span className="tw-sr-only">Your price: </span> : null}
        {formatMoney(net, currency)}
      </span>
      {unit ? <span className="tw-price__unit">{unit}</span> : null}
      {sale ? (
        <>
          <s className="tw-price__msrp">
            <span className="tw-sr-only">MSRP: </span>
            {formatMoney(msrp, currency)}
          </s>
          <span className="tw-price__msrp-tag" aria-hidden="true">
            MSRP
          </span>
          {showSavings && off > 0 ? <span className="tw-price__off">-{off}%</span> : null}
        </>
      ) : null}
    </div>
  );
}
