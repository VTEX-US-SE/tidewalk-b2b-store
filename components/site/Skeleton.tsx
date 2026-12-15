import type { CSSProperties } from "react";
import { cx } from "./cx";

/** A single shimmering block. */
export function Skeleton({ width, height = 14, radius, className, style }: { width?: number | string; height?: number | string; radius?: number; className?: string; style?: CSSProperties }) {
  return <span className={cx("tw-skel", className)} style={{ width, height, borderRadius: radius, ...style }} aria-hidden="true" />;
}

/** PLP grid placeholder: square image, swatches, name, price. Uses `.tw-grid-tiles` columns. */
export function TileGridSkeleton({ count = 8, label = "Loading products" }: { count?: number; label?: string }) {
  return (
    <div className="tw-grid-tiles" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="tw-skel-tile">
          <Skeleton className="tw-skel-tile__img" height="auto" />
          <span className="tw-skel-row">
            <Skeleton width={16} height={16} radius={8} />
            <Skeleton width={16} height={16} radius={8} />
            <Skeleton width={16} height={16} radius={8} />
          </span>
          <Skeleton width="80%" height={16} />
          <Skeleton width="40%" height={16} />
        </div>
      ))}
    </div>
  );
}

/** PDP placeholder: 2x2 image gallery left, title / price / swatches / sizes / button right. */
export function PdpSkeleton({ label = "Loading product" }: { label?: string }) {
  return (
    <div className="tw-skel-pdp" role="status" aria-label={label}>
      <div className="tw-skel-pdp__gallery">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="tw-skel-tile__img" height="auto" />
        ))}
      </div>
      <div className="tw-skel-pdp__info">
        <Skeleton width="85%" height={28} />
        <Skeleton width="50%" height={28} />
        <Skeleton width={120} height={28} style={{ marginTop: 16 }} />
        <span className="tw-skel-row" style={{ marginTop: 16 }}>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} width={60} height={60} />
          ))}
        </span>
        <Skeleton width={90} height={14} style={{ marginTop: 24 }} />
        <span className="tw-skel-row tw-skel-row--wrap">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} width={60} height={42} />
          ))}
        </span>
        <Skeleton width="100%" height={40} style={{ marginTop: 32 }} />
      </div>
    </div>
  );
}

/** Table placeholder (orders, quotes, approvals). Renders <tr>s when `asRows`, else a full table. */
export function TableSkeleton({ rows = 6, columns = 5, asRows, label = "Loading" }: { rows?: number; columns?: number; asRows?: boolean; label?: string }) {
  const body = Array.from({ length: rows }, (_, r) => (
    <tr key={r} className="tw-skel-tr">
      {Array.from({ length: columns }, (_, c) => (
        <td key={c}>
          <Skeleton width={c === 0 ? "70%" : `${40 + ((r * 7 + c * 13) % 45)}%`} />
        </td>
      ))}
    </tr>
  ));
  if (asRows) return <>{body}</>;
  return (
    <table className="tw-skel-table" role="status" aria-label={label}>
      <thead>
        <tr>
          {Array.from({ length: columns }, (_, c) => (
            <th key={c}>
              <Skeleton width="50%" height={10} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{body}</tbody>
    </table>
  );
}
