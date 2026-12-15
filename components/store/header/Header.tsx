import Link from "next/link";

import { getViewer, gqlOrNull, isApprover, type Viewer } from "@/lib/store/server";
import { getCategories, type CategoryNode } from "@/lib/store/public";

import { CartIcon, SearchIcon } from "../icons";
import { Logo } from "../Logo";
import { AccountMenu } from "./AccountMenu";
import { CategoriesDrawer } from "./CategoriesDrawer";
import { HeaderActions, type HubLink } from "./HeaderActions";

export function hubLinks(viewer: Viewer | null): HubLink[] {
  if (!viewer) {
    return [
      { label: "Become a buyer", description: "Apply for a wholesale account", href: "/organization-application", icon: "building" },
      { label: "Sign in", description: "Prices, quick order and quotes", href: "/login", icon: "check" },
    ];
  }
  const links: HubLink[] = [
    { label: "Quick order", description: "Paste or upload SKUs and quantities", href: "/quick-order", icon: "bolt" },
    { label: "Request a quote", description: "Negotiate volume prices with sales", href: "/quotes", icon: "quote" },
    { label: "Saved carts", description: "Reorder templates for your stores", href: "/lists", icon: "list" },
    { label: "Track orders", description: "Status, delivery and history", href: "/orders", icon: "truck" },
  ];
  if (isApprover(viewer)) links.push({ label: "Approvals", description: "Orders waiting for your decision", href: "/approvals", icon: "check" });
  links.push({ label: "My organization", description: "Users, addresses, budgets and policies", href: "/organization", icon: "building" });
  return links;
}

export function accountLinks(viewer: Viewer | null) {
  if (!viewer) return [];
  const links = [
    { label: "My organization", href: "/organization" },
    { label: "Orders", href: "/orders" },
    { label: "Quotes", href: "/quotes" },
    { label: "Saved carts", href: "/lists" },
  ];
  if (isApprover(viewer)) links.splice(2, 0, { label: "Approvals", href: "/approvals" });
  return links;
}

export function HeaderView({
  viewer,
  categories,
  cartCount,
}: {
  viewer: Viewer | null;
  categories: CategoryNode[];
  cartCount: number;
}) {
  const extraLinks = [
    { label: "Quick order", href: "/quick-order" },
    { label: viewer ? "My organization" : "Become a buyer", href: viewer ? "/organization" : "/organization-application" },
  ];
  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="container-store flex h-[68px] items-center gap-4">
        <Logo />
        <form action="/search" role="search" className="relative mx-2 hidden max-w-[520px] flex-1 md:block">
          <label htmlFor="q" className="sr-only">
            Search
          </label>
          <input
            id="q"
            name="q"
            placeholder="Search by SKU, product name, or category"
            className="h-10 w-full rounded-full border border-line bg-panel pl-4 pr-10 text-sm text-ink placeholder:text-subtle focus:border-brand focus:bg-white focus:outline-none"
          />
          <button aria-label="Search" className="absolute right-3 top-1/2 -translate-y-1/2 text-ink">
            <SearchIcon size={18} />
          </button>
        </form>
        <div className="ml-auto flex items-center gap-2">
          <HeaderActions hub={hubLinks(viewer)} loggedIn={Boolean(viewer)} />
          {!viewer && (
            <Link
              href="/organization-application"
              className="hidden rounded-full border border-brand bg-brand-tint px-3.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-pale xl:inline-block"
            >
              Become a buyer
            </Link>
          )}
          <AccountMenu
            viewer={
              viewer
                ? {
                    firstName: viewer.firstName,
                    email: viewer.email,
                    organization: viewer.contract?.name ?? viewer.contract?.corporateName ?? null,
                    unit: viewer.orgUnit?.name ?? null,
                  }
                : null
            }
            links={accountLinks(viewer)}
          />
          <Link href={viewer ? "/cart" : "/login?next=/cart"} aria-label={`Cart, ${cartCount} items`} className="relative rounded-md p-2 text-ink hover:bg-brand-tint">
            <CartIcon size={24} />
            <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold leading-[18px] text-white">
              {cartCount}
            </span>
          </Link>
        </div>
      </div>
      <form action="/search" role="search" className="container-store pb-3 md:hidden">
        <input
          name="q"
          aria-label="Search"
          placeholder="Search by SKU, product name, or category"
          className="h-10 w-full rounded-full border border-line bg-panel px-4 text-sm focus:border-brand focus:outline-none"
        />
      </form>
      <nav aria-label="Main" className="h-11 bg-brand text-white">
        <div className="container-store flex h-full items-stretch !pl-0 md:!pl-0">
          <CategoriesDrawer categories={categories} extraLinks={extraLinks} />
          <ul className="ml-4 flex items-center gap-1 overflow-x-auto text-sm">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={c.slug} className="block whitespace-nowrap rounded px-3 py-1.5 hover:bg-brand-hover">
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/quick-order" className="block whitespace-nowrap rounded px-3 py-1.5 hover:bg-brand-hover">
                Quick Order
              </Link>
            </li>
            <li>
              <Link href={viewer ? "/quotes" : "/organization-application"} className="block whitespace-nowrap rounded px-3 py-1.5 hover:bg-brand-hover">
                {viewer ? "Quotes" : "Request to Buy"}
              </Link>
            </li>
          </ul>
          {viewer?.contract && (
            <p className="ml-auto hidden items-center gap-2 pr-2 text-xs text-brand-pale lg:flex">
              <span className="eyebrow text-[10px] text-brand-muted">Buying for</span>
              <span className="font-medium text-white">{viewer.contract.name ?? viewer.contract.corporateName}</span>
              {viewer.orgUnit && <span>· {viewer.orgUnit.name}</span>}
            </p>
          )}
        </div>
      </nav>
    </header>
  );
}

/** Data-bound header (streams in; the layout shows HeaderView with no data meanwhile). */
export async function Header() {
  const [viewer, categories] = await Promise.all([getViewer(), getCategories().catch(() => [])]);
  const cart = viewer ? await gqlOrNull<{ cart: { totalQuantity: number } | null }>(`query { cart { totalQuantity } }`).catch(() => null) : null;
  return <HeaderView viewer={viewer} categories={categories} cartCount={cart?.cart?.totalQuantity ?? 0} />;
}
