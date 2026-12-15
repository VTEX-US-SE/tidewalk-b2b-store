import Link from "next/link";
import { cx } from "./cx";

export type SectionTitleProps = {
  title: string;
  eyebrow?: string;
  sub?: string;
  action?: { label: string; href: string };
  align?: "left" | "center";
  as?: "h1" | "h2" | "h3";
  className?: string;
};

/** Uppercase bold section heading ("GIFTS FOR EVERY BUDGET") with an optional "See all" link. */
export function SectionTitle({ title, eyebrow, sub, action, align = "left", as: H = "h2", className }: SectionTitleProps) {
  return (
    <div className={cx("tw-section-title", align === "center" && "tw-section-title--center", className)}>
      <div>
        {eyebrow ? <span className="tw-section-title__eyebrow">{eyebrow}</span> : null}
        <H className="tw-section-title__heading">{title}</H>
        {sub ? <p className="tw-section-title__sub">{sub}</p> : null}
      </div>
      {action ? (
        <Link href={action.href} className="tw-section-title__action">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
