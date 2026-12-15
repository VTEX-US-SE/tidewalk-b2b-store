import type { ReactNode } from "react";
import { cx } from "./cx";

export type SizeOption = { value: string; label?: string; available?: boolean };

export type SizeSelectorProps = {
  /** Form field name; the checked value is submitted with the surrounding <form>. */
  name: string;
  sizes: SizeOption[];
  defaultValue?: string;
  legend?: string;
  /** Right side of the legend row, e.g. a "Size chart" link. */
  aside?: ReactNode;
  /** Note under the legend ("Runs large: order one size down"). */
  note?: ReactNode;
  required?: boolean;
  className?: string;
};

/**
 * Square outlined size boxes (PDP style). Radio inputs, so it works in a plain
 * form with no client JS: selected = black fill, unavailable = gray and struck.
 */
export function SizeSelector({ name, sizes, defaultValue, legend = "Select size", aside, note, required, className }: SizeSelectorProps) {
  return (
    <fieldset className={cx("tw-sizes", className)}>
      <div className="tw-sizes__head">
        <legend className="tw-sizes__legend">{legend}</legend>
        {aside}
      </div>
      {note ? <p className="tw-sizes__note">{note}</p> : null}
      <div className="tw-sizes__grid">
        {sizes.map((s) => {
          const id = `${name}-${s.value}`.replace(/[^\w-]/g, "_");
          return (
            <span key={s.value} className="tw-sizes__opt">
              <input
                type="radio"
                id={id}
                name={name}
                value={s.value}
                defaultChecked={s.value === defaultValue}
                disabled={s.available === false}
                required={required}
              />
              <label htmlFor={id} title={s.available === false ? "Out of stock" : undefined}>
                {s.label ?? s.value}
              </label>
            </span>
          );
        })}
      </div>
    </fieldset>
  );
}
