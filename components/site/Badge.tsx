import type { ReactNode } from "react";
import { cx } from "./cx";

export type BadgeTone = "new" | "sale" | "info" | "success" | "neutral";

export type BadgeProps = { tone?: BadgeTone; children: ReactNode; className?: string };

/** Small uppercase product label ("New", "Bestseller", "-20%"). */
export function Badge({ tone = "new", children, className }: BadgeProps) {
  return <span className={cx("tw-badge", `tw-badge--${tone}`, className)}>{children}</span>;
}
