"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BagIcon, CloseIcon } from "./icons";
import { formatMoney } from "./PriceBlock";
import { cx } from "./cx";

export type CartLine = {
  id: string;
  name: string;
  href?: string;
  image?: string;
  /** "Black · US 7" */
  variant?: string;
  quantity: number;
  /** Unit of `quantity`, e.g. "cases" or "pairs". */
  unitLabel?: string;
  /** Line total (net). */
  total: number;
  /** Line total at MSRP, struck through when higher. */
  msrpTotal?: number;
};

export type CartDrawerData = {
  items: CartLine[];
  subtotal: number;
  currency?: string;
  /** Small line under the subtotal ("Freight and tax calculated at checkout"). */
  note?: string;
  viewBagHref?: string;
  checkoutHref?: string;
  /** Optional remove action; receives `itemId`. */
  removeAction?: (formData: FormData) => void | Promise<void>;
};

export type CartDrawerProps = CartDrawerData & { open: boolean; onClose: () => void };

/** Right-side slide-in bag: lines, subtotal, "View bag" / "Checkout". Empty state built in. */
export function CartDrawer({ open, onClose, items, subtotal, currency = "USD", note = "Freight and tax are calculated at checkout.", viewBagHref = "/cart", checkoutHref = "/cart?step=checkout", removeAction }: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const count = items.reduce((n, l) => n + l.quantity, 0);
  return (
    <div className={cx("tw-cart", open && "tw-cart--open")} aria-hidden={!open} inert={!open}>
      <div className="tw-cart__overlay" onClick={onClose} />
      <aside className="tw-cart__panel" role="dialog" aria-modal="true" aria-labelledby="tw-cart-title">
        <div className="tw-cart__head">
          <h2 id="tw-cart-title" className="tw-cart__title">
            My bag {count ? <span className="tw-cart__count">({count})</span> : null}
          </h2>
          <button type="button" className="tw-drawer__close" aria-label="Close bag" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {items.length === 0 ? (
          <div className="tw-cart__empty">
            <BagIcon />
            <p className="tw-cart__empty-title">Your bag is empty</p>
            <p>Add cases from the catalog or paste SKUs in Quick order.</p>
            <Link href="/catalog" className="tw-btn tw-btn--square tw-btn--block" onClick={onClose}>
              Shop the catalog
            </Link>
            <Link href="/quick-order" className="tw-btn tw-btn--link" onClick={onClose}>
              Quick order
            </Link>
          </div>
        ) : (
          <>
            <ul className="tw-cart__lines">
              {items.map((l) => (
                <li key={l.id} className="tw-cart__line">
                  <div className="tw-cart__img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {l.image ? <img src={l.image} alt="" loading="lazy" /> : null}
                  </div>
                  <div className="tw-cart__info">
                    {l.href ? (
                      <Link href={l.href} className="tw-cart__name" onClick={onClose}>
                        {l.name}
                      </Link>
                    ) : (
                      <span className="tw-cart__name">{l.name}</span>
                    )}
                    {l.variant ? <span className="tw-cart__meta">{l.variant}</span> : null}
                    <span className="tw-cart__meta">
                      Qty: {l.quantity}
                      {l.unitLabel ? ` ${l.unitLabel}` : ""}
                    </span>
                    {removeAction ? (
                      <form action={removeAction}>
                        <input type="hidden" name="itemId" value={l.id} />
                        <button type="submit" className="tw-cart__remove">
                          Remove
                        </button>
                      </form>
                    ) : null}
                  </div>
                  <div className="tw-cart__price">
                    <strong>{formatMoney(l.total, currency)}</strong>
                    {l.msrpTotal && l.msrpTotal > l.total ? <s>{formatMoney(l.msrpTotal, currency)}</s> : null}
                  </div>
                </li>
              ))}
            </ul>
            <div className="tw-cart__foot">
              <div className="tw-cart__subtotal">
                <span>Subtotal</span>
                <strong>{formatMoney(subtotal, currency)}</strong>
              </div>
              {note ? <p className="tw-cart__note">{note}</p> : null}
              <Link href={checkoutHref} className="tw-btn tw-btn--square tw-btn--block" onClick={onClose}>
                Checkout
              </Link>
              <Link href={viewBagHref} className="tw-btn tw-btn--secondary tw-btn--block tw-cart__view" onClick={onClose}>
                View bag
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
