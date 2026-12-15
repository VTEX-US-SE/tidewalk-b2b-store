import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, FacebookIcon, InstagramIcon, LinkedInIcon, YouTubeIcon } from "./icons";
import { Wordmark } from "./Wordmark";

export type FooterColumn = { title: string; links: { label: string; href: string }[] };

export type SiteFooterProps = {
  columns?: FooterColumn[];
  /** Newsletter strip on top; omit to hide. Uses `action` as a plain form target. */
  newsletter?: { title: string; text?: string; action: string } | false;
  /** Contact block in the right column. */
  contact?: ReactNode;
  legal?: { label: string; href: string }[];
  copyright?: string;
};

export const defaultFooterColumns: FooterColumn[] = [
  {
    title: "Shop wholesale",
    links: [
      { label: "Women's flip-flops", href: "/catalog?category=women" },
      { label: "Men's flip-flops", href: "/catalog?category=men" },
      { label: "Kids' flip-flops", href: "/catalog?category=kids" },
      { label: "Slides", href: "/catalog?q=slide" },
      { label: "New arrivals", href: "/catalog?sort=new" },
      { label: "Quick order", href: "/quick-order" },
    ],
  },
  {
    title: "Help & support",
    links: [
      { label: "Contact your sales rep", href: "/organization" },
      { label: "Track an order", href: "/orders" },
      { label: "Returns & claims", href: "/orders" },
      { label: "Size guide (US)", href: "/catalog#size-guide" },
      { label: "FAQ", href: "/catalog#faq" },
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "Orders & invoices", href: "/orders" },
      { label: "Quotes", href: "/quotes" },
      { label: "Approvals", href: "/approvals" },
      { label: "Saved lists", href: "/lists" },
      { label: "Organization & units", href: "/organization" },
    ],
  },
  {
    title: "About Tidewalk",
    links: [
      { label: "Our story", href: "/" },
      { label: "Sustainability", href: "/" },
      { label: "Become a franchisee", href: "/" },
      { label: "Distribution centers", href: "/distribution" },
      { label: "Careers", href: "/" },
    ],
  },
];

const defaultLegal = [
  { label: "Terms of sale", href: "/" },
  { label: "Privacy policy", href: "/" },
  { label: "Do not sell or share my personal information", href: "/" },
  { label: "Accessibility", href: "/" },
];

/** Dark footer: newsletter strip, link columns (accordions on mobile), social, legal row. */
export function SiteFooter({
  columns = defaultFooterColumns,
  newsletter = { title: "Get trade news first", text: "New collections, sell-in dates and promo calendars for retailers.", action: "/" },
  contact = (
    <>
      <strong>Wholesale customer care</strong>
      <span>1-800-555-0148 · Mon–Fri 8am–6pm ET</span>
      <span>trade@tidewalk.example</span>
    </>
  ),
  legal = defaultLegal,
  copyright = `© ${new Date().getFullYear()} Tidewalk Footwear Co. Fictional brand for demo purposes.`,
}: SiteFooterProps) {
  return (
    <footer className="tw-footer">
      {newsletter ? (
        <div className="tw-footer__news">
          <div className="tw-footer__news-inner">
            <div>
              <p className="tw-footer__news-title">{newsletter.title}</p>
              {newsletter.text ? <p className="tw-footer__news-text">{newsletter.text}</p> : null}
            </div>
            <form className="tw-footer__news-form" action={newsletter.action}>
              <label className="tw-sr-only" htmlFor="tw-news-email">
                Work email
              </label>
              <input id="tw-news-email" type="email" name="email" placeholder="Work email" autoComplete="email" />
              <button type="submit" className="tw-btn tw-btn--primary">
                Sign up
              </button>
            </form>
          </div>
        </div>
      ) : null}
      <div className="tw-footer__main">
        {columns.map((col) => (
          <details key={col.title} className="tw-footer__col">
            <summary>
              {col.title}
              <ChevronDown />
            </summary>
            <ul>
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </details>
        ))}
        <div className="tw-footer__aside">
          <Wordmark tagline="Wholesale · Since 1987" />
          <div className="tw-footer__contact">{contact}</div>
          <ul className="tw-footer__social" aria-label="Social media">
            <li>
              <a href="#" aria-label="Instagram">
                <InstagramIcon />
              </a>
            </li>
            <li>
              <a href="#" aria-label="Facebook">
                <FacebookIcon />
              </a>
            </li>
            <li>
              <a href="#" aria-label="LinkedIn">
                <LinkedInIcon />
              </a>
            </li>
            <li>
              <a href="#" aria-label="YouTube">
                <YouTubeIcon />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="tw-footer__bottom">
        <div className="tw-footer__bottom-inner">
          <span>{copyright}</span>
          <ul className="tw-footer__legal">
            {legal.map((l) => (
              <li key={l.label}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
