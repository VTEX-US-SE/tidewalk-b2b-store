"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BagIcon, ChevronRight, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./icons";
import { Wordmark } from "./Wordmark";
import { CartDrawer, type CartDrawerData } from "./CartDrawer";
import { cx } from "./cx";

export type NavLink = { label: string; href: string };
export type NavColumn = { title: string; href?: string; links: NavLink[]; seeAll?: NavLink };
export type NavFeatured = { label: string; href: string; image?: string };
export type NavCategory = {
  label: string;
  href: string;
  /** Mega-menu columns. A category without columns is a plain link. */
  columns?: NavColumn[];
  /** Image cards on the right of the mega menu. */
  featured?: NavFeatured[];
};

export type SiteHeaderProps = {
  categories: NavCategory[];
  /** Number shown on the bag icon. */
  cartCount?: number;
  cartHref?: string;
  accountHref?: string;
  /** Text next to the account icon on desktop, e.g. the buyer's first name. */
  accountLabel?: string;
  wishlistHref?: string;
  /** Search form target; submits `?q=` with GET. */
  searchAction?: string;
  searchPlaceholder?: string;
  defaultQuery?: string;
  /** Extra links at the bottom of the mobile drawer (Quick order, Orders...). */
  drawerLinks?: NavLink[];
  /** Transparent, white text over a full-bleed hero until the page scrolls (home). */
  overlay?: boolean;
  homeHref?: string;
  /** When set, the bag icon opens a slide-in CartDrawer with this data instead of navigating. */
  cart?: CartDrawerData;
};

/** Sticky header: TIDEWALK wordmark, mega menu, search, account and bag; drawer below 1024px. */
export function SiteHeader({
  categories,
  cartCount = 0,
  cartHref = "/cart",
  accountHref = "/organization",
  accountLabel,
  wishlistHref,
  searchAction = "/catalog",
  searchPlaceholder = "Search products, styles, SKUs",
  defaultQuery,
  drawerLinks = [],
  overlay = false,
  homeHref = "/",
  cart,
}: SiteHeaderProps) {
  const [cartOpen, setCartOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [drawer, setDrawer] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  const enter = (i: number) => {
    window.clearTimeout(closeTimer.current);
    setOpen(i);
  };
  const leave = () => {
    closeTimer.current = window.setTimeout(() => setOpen(null), 120);
  };

  const closeCart = useCallback(() => setCartOpen(false), []);
  const count = cartCount > 99 ? "99+" : String(cartCount);

  return (
    <header
      className={cx("tw-header", overlay && "tw-header--overlay", scrolled && "tw-header--scrolled", open !== null && "tw-header--menu-open")}
      style={overlay ? { marginBottom: "calc(var(--tw-header-h) * -1)" } : undefined}
      onKeyDown={(e) => e.key === "Escape" && setOpen(null)}
    >
      <div className="tw-header__bar">
        <div className="tw-header__left">
          <button type="button" className="tw-header__icon tw-header__burger" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <MenuIcon />
          </button>
          <span className="tw-header__wordmark-desktop">
            <Wordmark href={homeHref} />
          </span>
        </div>

        <nav className="tw-header__nav" aria-label="Main">
          <ul className="tw-header__menu">
            {categories.map((c, i) => {
              const hasMenu = !!c.columns?.length;
              return (
                <li
                  key={c.href}
                  className={cx("tw-header__item", open === i && "tw-header__item--open")}
                  onMouseEnter={hasMenu ? () => enter(i) : undefined}
                  onMouseLeave={hasMenu ? leave : undefined}
                >
                  <Link
                    href={c.href}
                    className="tw-header__toplink"
                    aria-expanded={hasMenu ? open === i : undefined}
                    onFocus={hasMenu ? () => enter(i) : undefined}
                    onClick={() => setOpen(null)}
                  >
                    {c.label}
                  </Link>
                  {hasMenu ? (
                    <div className="tw-mega" onFocus={() => enter(i)} onBlur={leave}>
                      <div className="tw-mega__inner">
                        {c.columns!.map((col) => (
                          <div className="tw-mega__col" key={col.title}>
                            {col.href ? (
                              <Link href={col.href} className="tw-mega__title" onClick={() => setOpen(null)}>
                                {col.title}
                              </Link>
                            ) : (
                              <span className="tw-mega__title">{col.title}</span>
                            )}
                            <ul className="tw-mega__links">
                              {col.links.map((l) => (
                                <li key={l.href + l.label}>
                                  <Link href={l.href} onClick={() => setOpen(null)}>
                                    {l.label}
                                  </Link>
                                </li>
                              ))}
                              {col.seeAll ? (
                                <li>
                                  <Link href={col.seeAll.href} className="tw-mega__all" onClick={() => setOpen(null)}>
                                    {col.seeAll.label}
                                  </Link>
                                </li>
                              ) : null}
                            </ul>
                          </div>
                        ))}
                        {c.featured?.length ? (
                          <div className="tw-mega__featured">
                            {c.featured.map((f) => (
                              <Link key={f.href} href={f.href} className="tw-mega__card" onClick={() => setOpen(null)}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {f.image ? <img className="tw-mega__card-img" src={f.image} alt="" loading="lazy" /> : <span className="tw-mega__card-img" />}
                                {f.label}
                              </Link>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="tw-header__wordmark-mobile">
          <Wordmark href={homeHref} tagline={false} />
        </div>

        <div className="tw-header__right">
          <form action={searchAction} role="search" className="tw-header__search tw-header__search--desktop">
            <label className="tw-sr-only" htmlFor="tw-search-desktop">
              Search
            </label>
            <input id="tw-search-desktop" name="q" type="search" placeholder={searchPlaceholder} defaultValue={defaultQuery} />
            <button type="submit" aria-label="Search">
              <SearchIcon />
            </button>
          </form>
          <Link href={searchAction} className="tw-header__icon tw-header__search-toggle" aria-label="Search">
            <SearchIcon />
          </Link>
          {wishlistHref ? (
            <Link href={wishlistHref} className="tw-header__icon" aria-label="Saved lists">
              <HeartIcon />
            </Link>
          ) : null}
          <Link href={accountHref} className="tw-header__icon" aria-label={accountLabel ? `Account: ${accountLabel}` : "Account"}>
            <UserIcon />
            {accountLabel ? <span className="tw-header__label">{accountLabel}</span> : null}
          </Link>
          {cart ? (
            <button type="button" className="tw-header__icon" aria-label={`Bag, ${cartCount} items`} aria-haspopup="dialog" aria-expanded={cartOpen} onClick={() => setCartOpen(true)}>
              <BagIcon />
              {cartCount > 0 ? <span className="tw-header__count">{count}</span> : null}
            </button>
          ) : (
            <Link href={cartHref} className="tw-header__icon" aria-label={`Bag, ${cartCount} items`}>
              <BagIcon />
              {cartCount > 0 ? <span className="tw-header__count">{count}</span> : null}
            </Link>
          )}
        </div>
      </div>

      {cart ? <CartDrawer {...cart} viewBagHref={cart.viewBagHref ?? cartHref} open={cartOpen} onClose={closeCart} /> : null}

      <div className={cx("tw-drawer", drawer && "tw-drawer--open")} aria-hidden={!drawer} inert={!drawer}>
        <div className="tw-drawer__overlay" onClick={() => setDrawer(false)} />
        <div className="tw-drawer__panel" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="tw-drawer__head">
            <Wordmark href={homeHref} tagline={false} />
            <button type="button" className="tw-drawer__close" aria-label="Close menu" onClick={() => setDrawer(false)}>
              <CloseIcon />
            </button>
          </div>
          <div className="tw-drawer__body">
            <form action={searchAction} role="search" className="tw-header__search tw-drawer__search">
              <label className="tw-sr-only" htmlFor="tw-search-mobile">
                Search
              </label>
              <input id="tw-search-mobile" name="q" type="search" placeholder={searchPlaceholder} defaultValue={defaultQuery} />
              <button type="submit" aria-label="Search">
                <SearchIcon />
              </button>
            </form>
            {categories.map((c) =>
              c.columns?.length ? (
                <details key={c.href} className="tw-drawer__group">
                  <summary>
                    {c.label}
                    <ChevronRight />
                  </summary>
                  <div className="tw-drawer__col">
                    <Link href={c.href} className="tw-drawer__col-title" onClick={() => setDrawer(false)}>
                      Shop all {c.label}
                    </Link>
                  </div>
                  {c.columns.map((col) => (
                    <div className="tw-drawer__col" key={col.title}>
                      {col.href ? (
                        <Link href={col.href} className="tw-drawer__col-title" onClick={() => setDrawer(false)}>
                          {col.title}
                        </Link>
                      ) : (
                        <span className="tw-drawer__col-title">{col.title}</span>
                      )}
                      <ul>
                        {col.links.map((l) => (
                          <li key={l.href + l.label}>
                            <Link href={l.href} onClick={() => setDrawer(false)}>
                              {l.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </details>
              ) : (
                <div key={c.href} className="tw-drawer__group">
                  <Link href={c.href} onClick={() => setDrawer(false)} style={{ display: "flex", alignItems: "center", height: 52, fontWeight: 700, textDecoration: "none", color: "inherit" }}>
                    {c.label}
                  </Link>
                </div>
              ),
            )}
            <ul className="tw-drawer__links">
              <li>
                <Link href={accountHref} onClick={() => setDrawer(false)}>
                  <UserIcon /> {accountLabel ?? "My account"}
                </Link>
              </li>
              {wishlistHref ? (
                <li>
                  <Link href={wishlistHref} onClick={() => setDrawer(false)}>
                    <HeartIcon /> Saved lists
                  </Link>
                </li>
              ) : null}
              {drawerLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={() => setDrawer(false)}>
                    <ChevronRight /> {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </header>
  );
}
