# components/site: Tidewalk storefront skin

Visual layer cloned from a consumer flip-flop store (structure, spacing, type scale, interactions), rebranded as **Tidewalk**. Styles live in `app/site.css` (tokens as `--tw-*` variables, every rule scoped to a `tw-` class). Add `className="tw-site"` to `<body>` (or a wrapper) for the base typography, and `manrope.variable` from `./fonts` on `<html>`.

Preview every component: **http://localhost:3100/skin-preview** (`app/skin-preview/page.tsx`).

Import from `@/components/site`. Server components unless marked **client**.

## Tokens (app/site.css)

`--tw-red #FB373C` (CTA, badges, sale price), `--tw-ink #1A1A1E` (text, footer), `--tw-gray-50/100/300`, `--tw-muted #6C757D`, `--tw-muted-2 #8E8E8E`, `--tw-success #008827`, `--tw-radius-pill 24px`, `--tw-container 1440px`, `--tw-gutter 24px` (16px under 768px), `--tw-header-h 72px` (60px mobile). Helpers: `.tw-container`, `.tw-grid-tiles` (2/3/4-column PLP grid), `.tw-sr-only`.

## PromoBar (client)

| prop | type | |
|---|---|---|
| `messages` | `(string \| { text; link?: { label; href } })[]` | rotates with arrows when more than one |
| `interval` | `number` ms, default 6000, 0 = off | |

```tsx
<PromoBar messages={[{ text: "Free freight over $2,500.", link: { label: "Details", href: "/shipping" } }, "Spring sell-in closes 01/31/2027."]} />
```

## SiteHeader (client)

Sticky, shadow on scroll; TIDEWALK wordmark left, centered nav with mega menu (hover/focus), search pill, account and bag with count; burger + drawer below 1024px.

| prop | type | |
|---|---|---|
| `categories` | `NavCategory[]` = `{ label; href; columns?: { title; href?; links: {label; href}[]; seeAll? }[]; featured?: { label; href; image? }[] }` | no columns = plain link |
| `cartCount` | `number` | badge hidden at 0 |
| `cartHref`, `accountHref`, `wishlistHref` | `string` | wishlist icon only when set |
| `accountLabel` | `string` | name next to the account icon (desktop) |
| `searchAction` | `string`, default `/catalog` | GET with `q` |
| `searchPlaceholder`, `defaultQuery` | `string` | |
| `drawerLinks` | `{ label; href }[]` | extra links in the mobile drawer |
| `overlay` | `boolean` | transparent, white text over a full-bleed hero until scroll (home) |

| `cart` | `CartDrawerData` | when set, the bag icon opens the slide-in CartDrawer instead of linking to `cartHref` |

```tsx
<SiteHeader categories={categories} cartCount={count} accountLabel={session.user.firstName} cart={{ items, subtotal }} />
```

`sampleCategories` is example data; build real columns from the catalog.

## AccountBar

B2B strip under the header. All presentational; the persona switcher and the stop pill are plain forms, so server actions pass straight in.

| prop | type | |
|---|---|---|
| `organization`, `unit`, `profile`, `priceList`, `distributionCenter` | `string` | each hidden when empty; profile, price list, rep and DC hide under 768px |
| `salesRep` | `{ name; email?; phone? }` | |
| `actions` | `ReactNode` | right-side slot (unit switcher) |
| `personaGroups` | `{ label; personas: { id; name; title?; organizationName?; unitName? }[] }[]` | shape of `demoPersonas()` |
| `currentPersonaId` | `string` | |
| `switchAction` | `(fd: FormData) => Promise<void>` | each option submits field **`userId`** (matches `switchPersona`) |
| `redirectTo` | `string` | hidden field `redirectTo` |
| `impersonating` | `{ customerName; stopAction }` | red "Acting for X · Stop" pill |

Renders **nothing** when it has no session data (no organization, unit, personas, impersonation or actions): there are no placeholder users anywhere in the skin. One line from 1024px: profile, price list, sales rep and DC sit inline at 1600px and up, and in a "More ▾" dropdown below that (and on mobile). Keep `actions` short (two or three links).

```tsx
<AccountBar organization={ctx.organization.name} unit={ctx.unit.name} priceList={ctx.priceList.name}
  personaGroups={demoPersonas()} currentPersonaId={s.user.id} switchAction={switchPersona}
  impersonating={s.isImpersonating && s.buyer ? { customerName: ctx.organization.name, stopAction: stopImpersonation } : undefined} />
```

## SiteFooter

Dark footer: newsletter strip, 4 link columns (accordions under 1024px), wordmark, contact, social, legal row. Defaults are US-appropriate (CCPA link, ET hours).

| prop | type |
|---|---|
| `columns` | `{ title; links: { label; href }[] }[]` (default `defaultFooterColumns`) |
| `newsletter` | `{ title; text?; action } \| false` |
| `contact` | `ReactNode` |
| `legal` | `{ label; href }[]` |
| `copyright` | `string` |

## ProductTile

Square image on light gray, CSS hover swap to `hoverImage`, badges bottom-left of the image, swatches, name, net price with MSRP struck through, `children` slot under the price.

| prop | type | |
|---|---|---|
| `href`, `name` | `string` | |
| `image`, `hoverImage` | `{ src; alt? }` | |
| `fit` | `"contain" \| "cover"` | packshot vs lifestyle |
| `swatches`, `maxSwatches` | `Swatch[]`, `number` (5) | |
| `price`, `msrp`, `currency`, `priceLabel`, `priceUnit` | | see PriceBlock |
| `badges` | `{ label; tone?: BadgeTone }[]` | |
| `meta` | `ReactNode` | gray line under the name ("Case of 24 · sizes 5–10") |
| `corner` | `ReactNode` | top-left over the image; overrides `wishlist` |
| `wishlist` | `{ action; productId; saved? }` | default corner: heart toggle (see WishlistButton) |
| `children` | `ReactNode` | case-quantity add control |

```tsx
<ProductTile href={`/products/${p.id}`} name={p.name} image={{ src: p.image }} price={8.4} msrp={24} priceUnit="/ pair"
  badges={[{ label: "New" }]} swatches={[{ name: "Black", hex: "#1a1a1e" }]}>
  <AddCaseForm productId={p.id} />
</ProductTile>
```

## HeroBanner

| prop | type | |
|---|---|---|
| `headline` | `string` | uppercase, 64px desktop / 36px mobile |
| `eyebrow`, `sub` | | |
| `ctas` | `{ label; href; variant? }[]` | pill buttons |
| `image` | `{ src; alt; mobileSrc? }` | `fallbackColor` shows when absent |
| `theme` | `"light"` (white text) \| `"dark"` | |
| `align` | `"left" \| "center"` | |
| `height`, `mobileHeight` | px (640 / 560) | |
| `shade` | 0–1 bottom gradient | |
| `priority` | `boolean` | eager image for the first hero |

Multiple slides: put several `HeroBanner`s in `<Carousel variant="hero" perView={{ base: 1, md: 1, lg: 1 }} label="Campaigns" autoplay={6000}>`.

## Carousel (client)

Scroll-snap row with arrows (desktop) and dots. `label` (required), `perView={{ base: 2, md: 3, lg: 4 }}`, `peek`, `arrows`, `dots`, `variant: "default" | "hero"`, `autoplay` ms.

## CategoryTile, EditorialSplit

`CategoryTile`: `{ label; href; image?; fallbackColor?; ratio? ("3 / 4"); labelStyle?: "caps" | "plain" }`, the home "WOMEN / MEN" image row and the "Under $50" gift tiles.
`EditorialSplit`: `{ title; eyebrow?; children; image?; cta?: { label; href }; reverse? }`, image + text block.

## SectionTitle

`{ title; eyebrow?; sub?; action?: { label; href }; align?: "left" | "center"; as?: "h1" | "h2" | "h3" }`. Uppercase bold heading with a "See all" link.

## Swatches

`{ swatches: { name; hex?; image?; href?; selected?; available? }[]; max?; size?: "sm" | "md" | "lg"; moreHref?; label? }`. White ring + gray outline; selected = ink ring; unavailable = struck.

## Accordion

`{ items: { id; title; content; defaultOpen? }[]; exclusive? }`. Built on `<details>`, so no client JS is needed (server component).

## Button

`{ variant?: "primary" | "secondary" | "light" | "dark" | "square" | "link"; size?: "sm" | "md" | "lg"; block?; href? }` plus button attributes. Pill, 48px tall; `href` renders a `Link`. `square` = the source PDP "ADD TO BAG": black, square corners, uppercase; add `block` for full width.

```tsx
<Button variant="square" block type="submit">Add to bag</Button>
```

## SizeSelector

`{ name; sizes: { value; label?; available? }[]; defaultValue?; legend? ("Select size"); aside?; note?; required? }`. Square outlined boxes; checked = black fill, unavailable = gray with a diagonal strike. Radio inputs, so the value posts with the surrounding form and no client JS is needed.

```tsx
<form action={addToCart}>
  <SizeSelector name="size" aside={<a href="#size-guide">Size chart</a>} note="Runs large: order one size down."
    sizes={[5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ value: String(n), label: `US ${n}`, available: stock[n] > 0 }))} />
  <Button variant="square" block type="submit">Add to bag</Button>
</form>
```

## WishlistButton

`{ action: (fd: FormData) => Promise<void>; productId; saved? }`. Heart toggle; posts `productId` and `saved` ("1" / "0", the state before the click). Filled red when saved.

## Badge

`{ tone?: "new" | "sale" | "info" | "success" | "neutral"; children }`.

## PriceBlock

`{ net; msrp?; currency? ("USD"); label?; unit?; showSavings?; size?: "sm" | "md" | "lg" }`. en-US currency format; net turns red with MSRP struck through when `msrp > net`. `formatMoney(value, currency)` is exported too.

## Wordmark

`{ href?; tagline?: string | false }`. Text-only TIDEWALK mark.

## Banner images (local only)

`node scripts/fetch-banners.mjs <source-home-url> --exclude <source-brand>` downloads the source home's campaign images into `public/local-assets/banners/` (gitignored) with `manifest.json` (`file, width, height, alt, section, url`). Look at every kept file; delete any showing the source logo or name, then `node scripts/fetch-banners.mjs --prune`.

## SignInForm

`{ action; error?; pending?; defaultLogin? (alias: defaultEmail); redirectTo?; forgotHref? ("/login?forgot=1"); title? ("Sign in") }`. "Username or email" text field (VTEX storefront users may sign in with a username such as `russellgrant`) + password, "Forgot password?", square black **Sign in** button, and a B2B note: accounts are created by the company admin. Posts **`login`**, `password` and `redirectTo`.

```tsx
"use client";
const [state, action, pending] = useActionState(signIn, {});
<SignInForm action={action} error={state.error} pending={pending} />
```

## CartDrawer (client)

Right-side slide-in bag. Usually opened from SiteHeader via its `cart` prop; can be used on its own.

`CartDrawerData = { items: CartLine[]; subtotal; currency? ("USD"); note? ("Freight and tax are calculated at checkout."); viewBagHref? ("/cart"); checkoutHref? ("/cart?step=checkout"); removeAction? }`. `removeAction` receives `itemId`.
`CartLine = { id; name; href?; image?; variant? ("Black · US 7"); quantity; unitLabel? ("cases"); total; msrpTotal? }` (totals are line totals).
Standalone: `<CartDrawer {...data} open={open} onClose={() => setOpen(false)} />`. With no items it shows an empty state with "Shop the catalog" and "Quick order".

## EmptyState

One shared block for empty, not-connected and error states. Server component.

| prop | type | |
|---|---|---|
| `kind` | `"empty" \| "bff" \| "error"` (default `"empty"`) | |
| `resource` | `string` | builds the default title: "No {resource} yet" / "Connect the BFF to load {resource}" / "We couldn't load {resource}" |
| `title`, `message` | `string`, `ReactNode` | override the defaults |
| `action` | `{ label; href }` | primary link |
| `retryHref` | `string` | `kind="error"` only: "Try again" link |
| `children` | `ReactNode` | extra controls, e.g. a client button calling `reset()` in `error.tsx` |
| `compact` | `boolean` | less padding inside cards / tables |

```tsx
<EmptyState kind="bff" resource="your orders" />
<EmptyState resource="saved lists" action={{ label: "Browse the catalog", href: "/catalog" }} />
<EmptyState kind="error" resource="quotes" retryHref="/quotes" />
```

## Skeletons

For `loading.tsx` files. All server components with a shimmer (off with reduced motion).

- `<TileGridSkeleton count={8} />`: PLP grid (same columns as `.tw-grid-tiles`).
- `<PdpSkeleton />`: 2x2 gallery + title, price, swatches, sizes, button.
- `<TableSkeleton rows={6} columns={5} />`: full table; `asRows` returns only `<tr>`s to drop into an existing `<tbody>`.
- `<Skeleton width height radius />`: a single block.
