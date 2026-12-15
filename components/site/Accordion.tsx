import type { ReactNode } from "react";
import { ChevronDown } from "./icons";
import { cx } from "./cx";

export type AccordionItem = { id: string; title: ReactNode; content: ReactNode; defaultOpen?: boolean };

export type AccordionProps = {
  items: AccordionItem[];
  /** Give the same name to make the items exclusive (one open at a time; native <details name>). */
  exclusive?: boolean;
  className?: string;
};

/**
 * PDP-style accordion ("Description", "Size guide", "Shipping"). Built on
 * <details>, so it works without client JS and stays a server component.
 */
export function Accordion({ items, exclusive, className }: AccordionProps) {
  const group = exclusive ? `tw-acc-${items.map((i) => i.id).join("-")}` : undefined;
  return (
    <div className={cx("tw-accordion", className)}>
      {items.map((item) => (
        <details key={item.id} id={item.id} className="tw-accordion__item" open={item.defaultOpen} name={group}>
          <summary className="tw-accordion__summary">
            <span>{item.title}</span>
            <ChevronDown className="tw-icon tw-accordion__chevron" />
          </summary>
          <div className="tw-accordion__panel">{item.content}</div>
        </details>
      ))}
    </div>
  );
}
