import Link from "next/link";
import { cx } from "./cx";

export type WordmarkProps = { href?: string; tagline?: string | false; className?: string };

/** TIDEWALK text wordmark (no image logo). Color follows the header theme. */
export function Wordmark({ href = "/", tagline = "Wholesale · Since 1987", className }: WordmarkProps) {
  return (
    <Link href={href} className={cx("tw-wordmark", className)} aria-label="Tidewalk home">
      <span className="tw-wordmark__name">Tidewalk</span>
      {tagline ? <span className="tw-wordmark__tag">{tagline}</span> : null}
    </Link>
  );
}
