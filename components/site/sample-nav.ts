import type { NavCategory } from "./SiteHeader";

/** Example mega-menu data (mirrors the source's Women / Men / Kids columns). Pages should build their own from the catalog. */
export const sampleCategories: NavCategory[] = [
  {
    label: "Women",
    href: "/catalog?category=women",
    columns: [
      {
        title: "Footwear",
        href: "/catalog?category=women",
        links: [
          { label: "New arrivals", href: "/catalog?category=women&sort=new" },
          { label: "Flip-flops", href: "/catalog?category=women&type=flip-flops" },
          { label: "Sandals", href: "/catalog?category=women&type=sandals" },
          { label: "Slides", href: "/catalog?category=women&type=slides" },
        ],
        seeAll: { label: "See all", href: "/catalog?category=women" },
      },
      {
        title: "Top colors",
        links: [
          { label: "Black flip-flops", href: "/catalog?category=women&q=black" },
          { label: "Pink flip-flops", href: "/catalog?category=women&q=pink" },
          { label: "Gold flip-flops", href: "/catalog?category=women&q=gold" },
          { label: "White flip-flops", href: "/catalog?category=women&q=white" },
        ],
      },
      {
        title: "Buy by the case",
        links: [
          { label: "Bestsellers", href: "/catalog?category=women&sort=best" },
          { label: "Assorted size runs", href: "/catalog?category=women&q=assorted" },
          { label: "Quick order", href: "/quick-order" },
        ],
      },
    ],
  },
  {
    label: "Men",
    href: "/catalog?category=men",
    columns: [
      {
        title: "Footwear",
        href: "/catalog?category=men",
        links: [
          { label: "New arrivals", href: "/catalog?category=men&sort=new" },
          { label: "Flip-flops", href: "/catalog?category=men&type=flip-flops" },
          { label: "Slides", href: "/catalog?category=men&type=slides" },
        ],
        seeAll: { label: "See all", href: "/catalog?category=men" },
      },
      {
        title: "Top colors",
        links: [
          { label: "Black flip-flops", href: "/catalog?category=men&q=black" },
          { label: "Navy flip-flops", href: "/catalog?category=men&q=navy" },
          { label: "Green flip-flops", href: "/catalog?category=men&q=green" },
        ],
      },
    ],
  },
  {
    label: "Kids",
    href: "/catalog?category=kids",
    columns: [
      {
        title: "Footwear",
        href: "/catalog?category=kids",
        links: [
          { label: "Flip-flops", href: "/catalog?category=kids&type=flip-flops" },
          { label: "Sandals", href: "/catalog?category=kids&type=sandals" },
          { label: "Toddler sizes", href: "/catalog?category=kids&q=toddler" },
        ],
        seeAll: { label: "See all", href: "/catalog?category=kids" },
      },
    ],
  },
  { label: "New in", href: "/catalog?sort=new" },
];
