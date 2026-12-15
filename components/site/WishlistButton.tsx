import { HeartIcon } from "./icons";
import { cx } from "./cx";

export type WishlistButtonProps = {
  /** Server action toggling the item; receives `productId` (and `saved`, the current state). */
  action: (formData: FormData) => void | Promise<void>;
  productId: string;
  saved?: boolean;
  className?: string;
};

/** Heart toggle (top-left of the source tiles). Filled when saved. Plain form, no client JS. */
export function WishlistButton({ action, productId, saved, className }: WishlistButtonProps) {
  return (
    <form action={action} className={cx("tw-wish", className)}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="saved" value={saved ? "1" : "0"} />
      <button type="submit" className="tw-wish__btn" aria-pressed={!!saved} aria-label={saved ? "Remove from saved list" : "Save to list"}>
        <HeartIcon fill={saved ? "currentColor" : "none"} />
      </button>
    </form>
  );
}
