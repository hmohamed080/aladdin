# Marketplace sample (dummy) data

What on `/market` is sample content when `NEXT_PUBLIC_MARKETPLACE_DEMO=true`. It is honoured by local development and
the isolated preview, never by Production (`isMarketplaceDemoEnabled()` in `frontend/src/lib/env`).

## Sample

| What | Detail | Source |
| --- | --- | --- |
| Deals strip | "Aladdin Deals" bar above the header | `demo-content.ts` |
| Campaign hero | "Last Chance"; its date is always 48 hours from the page load | `demo-content.ts` |
| Hero side offers | Extra 25% on brands; extra 15% on decoration, up to 120 EGP | `demo-content.ts` |
| Shortcut tiles | Deals, flash sale, extra discount, play and win, vouchers, reward points, for professionals. None of the first six has a feature behind it; they jump to the offers banner. "For professionals" opens real sign-up | `demo-content.ts` |
| Percent banner | Up to 30% off wood alternatives | `demo-content.ts` |
| Flash deals | 4 products; the countdown restarts at 12:36:25 on every load | `demo-content.ts` |
| Recently viewed | 4 products, replaced by the viewer's own history once they open a real product | `demo-content.ts` |
| Collection banner | "Create your space" | `demo-content.ts` |
| Newsletter | The form saves nothing and says so | `demo-content.ts` |
| Category list | 15 fixed product types in header, category tiles and footer | `demo-content.ts` |
| Category hover menus | Built from the sample products | `demo-catalog.ts` |
| Category pages `/market?type=<type>` | Banner, offers, filters, sorting and list, all in the browser | `demo-category-page.tsx` |
| Wishlist heart | Forgets on reload; no backend | `home-card.tsx` |
| Images | `public/assets/pages/marketplace/home/`, type covers, three `public/preview/landing/marketplace/*-1.webp` | |

## The 11 sample products (EGP)

| Type | Product | Price | Old price |
| --- | --- | --- | --- |
| Wall panel | Mocha | 1320 / m² | 1650 |
| Wall panel | Warm oak | 1250 / m² | |
| Marble alternative | Calacatta | 1207 / m² | 1420 |
| Marble alternative | Carrara | 490 / m² | |
| Wallpaper | Botanical beige | 784 / roll | 980 |
| Wallpaper | Linen beige | 720 / roll | |
| Wood alternative | Natural oak | 527 / m² | 620 |
| Wood alternative | Natural walnut | 1180 / m² | |
| Sheeboard | Decorative | 420 / board | |
| Cornices | Futec | 280 / bar | |
| Corner trims | Decor | 180 / bar | |

No sample products: skirting, interior doors, armored doors, vinyl flooring, SPC flooring, curtains, posters, paints.
Sample products cannot be added to the cart.

## Real, even with the sample content on

New arrivals, category rows and verified showrooms on the home; search (`?q=`); `?category=<category>`; product and
seller pages; cart, checkout, orders, invoices and returns. On local development and the preview these read and write
the Acceptance project, so what they show there is Acceptance test data.

## Consequence

While the sample content is on, `/market?type=<one of the 15 types>` shows the sample page, so published products of
that type are reached through search, `?category=` or the home rows.
