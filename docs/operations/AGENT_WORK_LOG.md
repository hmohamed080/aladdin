## 2026-12-09 - Product ratings and reviews, and the feedback prompt after delivery

- Branch `feat/market-product-reviews`, stacked on `style/market-cards-consistent` (merge that first). Owner request (Noon reference): ratings on the cards and on the product page, and after an order is delivered the buyer is invited to give feedback, which they can skip. Owner decisions: only a buyer whose order of the product was DELIVERED can rate; a review is published at once and an admin can hide it; stars plus an optional comment.
- Database: migration `20261209210001_marketplace_product_reviews.sql` (additive) and contract `supabase/permissions/20261209210001.json`. New table `marketplace_product_reviews` (one per buyer and product, RLS owner-select, no client write grant), RPCs `marketplace_public_reviews` (anon), `marketplace_review_pending`, `marketplace_review_submit` (authenticated, delivered buyers only, editable), `admin_marketplace_review_set_hidden` (permission `marketplace_media.moderate`), internal `app.marketplace_product_is_public`; `marketplace_public_browse` gains `rating_avg` / `rating_count` per card. NOT run against any database (no local stack): pgTAP tests are NOT written yet, and the admin screen to hide a review is NOT built (the RPC exists).
- Frontend: `live/rating.tsx` (stars, card chip), `live/reviews-section.tsx` (average, 1-5 bars, newest reviews, verified mark, first name only), summary line under the product name linking to the reviews, `orders/review-prompt.tsx` on the delivered order page (Skip is remembered per order on the device and stores nothing on the server), `server/actions/marketplace-reviews.ts`, `server/queries/marketplace-reviews.ts`. Reviews only render once the migration is applied; before that the new fields are absent and nothing shows.
- Checks: `tsc` clean, Vitest `src/features/marketplace` + `src/app/market` 421 passed (7 new), migration-policy and permission-contract validation clean, browser preview of the card chip, the prompt and the reviews section (Arabic RTL). Not checked: English LTR, phones, the real submit against a database.

## 2026-12-09 - Market cards: no showroom name, type as a badge, same rows on every card

- Branch `style/market-cards-consistent` (from `main` after #386). Owner request: remove the showroom name ("ffff") from the cards, make the card design consistent, and put the product type in a badge.
- `live/product-card.tsx`: the seller line is gone from every card (market home rails, search, showroom page); the Official Store mark of a verified showroom now sits on the photo's top corner (`officialTag`) so it no longer adds a text row. The type name (`meta`) is a sand pill. Every card now keeps the same rows (two-line title space, type badge, colour-dot row) so prices line up across a row of cards. Dead `.sellerLine` CSS removed.
- Checks: `tsc --noEmit` clean, Vitest `src/features/marketplace` + `src/app/market` 414 passed (the card test now asserts the showroom name is NOT shown); browser run on `/market` at 1912px: no card contains the showroom name and prices share one offset within a rail (266/282/337px; 2px drift on one row from font fallback). Not checked: English LTR, phones.

## 2026-12-09 - Market cards flip through their photos on hover

- Branch `feat/market-card-image-flip`, stacked on `feat/market-sticky-header` (PR #386: merge that one first). Owner request (Noon reference): hovering a product card flips through its photos automatically, or by arrows.
- Database: new migration `20261209190001_marketplace_card_image_ids.sql` (additive). `marketplace_public_browse` keeps its signature, grants and old keys and gains `image_ids` (up to 5 photo ids, cover first, same gates as the cover) through the internal helper `app.marketplace_product_card_images`. NOT applied to any remote database and no pgTAP test written (no local Docker/psql here): the migration was generated from the v2 function plus the one new key, so run the supabase test suite before merging. Until it is applied the cards keep working with the single `image_id` (the key is optional in `PublicCard`).
- Frontend: `CardMedia` in `live/product-card.tsx`. With 2+ photos: a mouse pointer over the card flips every 1.2s with a fade (not for touch, not under reduced motion), leaving shows the cover again; grey (#dbdbdb) arrow tabs and dots (grey arrows reuse the product page look); an arrow click stops the automatic flip for that hover. The other photos load on the first hover only; a photo that fails to load is dropped. `/market` and the showroom page also resolve the URLs of `image_ids`.
- Checks: `tsc --noEmit` clean, ESLint clean on the touched files, Vitest `src/features/marketplace` + `src/app/market` 414 passed (4 new). Not checked in a browser: no product in the connected data has several photos in the cards payload until the migration is applied.

## 2026-12-09 - Pinned market header, folding category row, redesigned deals strip

- Branch `feat/market-sticky-header`, stacked on `style/market-larger-type` (PR #378, same files: merge that one first). Owner request: pin the market header at the top and, when scrolling down, hide the category row with a transition. Read as: the deals strip scrolls away, the logo/search/account row stays pinned, and the category row folds up (height, opacity, 0.3s) once `scrollY` passes 120px and returns below 40px (two thresholds against flicker). The header is sticky with a negative offset equal to the measured height of the deals strip; heights are measured with a `ResizeObserver` and set as CSS variables; not applied while the page builder previews the header (`selected` set); no transition under reduced motion. The pinned product picture now sticks 96px from the top so it clears the pinned header.
- Same branch, owner request ("make the strip wider and more professional"): the top deals strip is 88px (60px on phones), aligned to the market column, with a navy gradient, the photo fading into it from the edge instead of the cream-rimmed cut-out, the tag in a soft terracotta circle, and a small arrow circle that fills on hover.
- Same branch, owner request ("make these cards like the offers cards", then "do not drop the showroom name, colours and the rest"): the catalog rails on the market home (New arrivals, category rows) keep EVERY detail of `ProductCard` (showroom and official badge, type, colour dots, price, free delivery, estimate, low stock, add to cart) but are dressed like the offers cards through a new `compact` prop: framed rounded photo (7:5, cover), bold two-line name, red bold price, soft shadow. Only the home rails pass `compact`; the listing, search and seller pages keep the plain card. The rails show 5 cards per row from 1200px and 6 from 1600px. No heart, discount mark or unit on these cards (the public card carries none of them; no wishlist exists). My first attempt swapped in the offers card and dropped those details; the owner rejected that.
- Same branch, owner request (Noon reference): on those compact cards the add-to-cart button is a "+" square in the corner of the photo (`CartAddButton quick`, new `QuickAdd`). Tapping it adds the product and turns it into a stepper (trash at one / minus, the count, plus); 2.5s after the last tap, and not while the pointer or focus is on it, it folds into a cart mark with the count that links to `/market/cart`; a product already in the cart starts as that mark. Pointing at the mark opens the stepper again (owner: Noon does this) and it folds back 0.7s after the pointer leaves; on a touch screen a tap still follows the link to the cart. Owner request: the numbers and the disappearing cart mark animate. The three faces ("+", stepper, cart mark) now live in one box (`data-face`): its width (48px / 132px), colour (white / navy) and the faces cross-fade with a transition (about 0.25s), and a changed count rolls in from below (up) or above (down); reduced motion drops all of it. A product with several variants still opens its page; out of stock is a disabled "+". The stepper and the cart mark are the site navy with cream icons (the owner first asked for Noon's blue `#0a7cff`, then for the site colours); the "+" is white. New copy: increase / decrease / remove. Other listings keep the full-width button.
- Checks: `tsc --noEmit` clean; ESLint clean on `src/features/marketplace/home`; Vitest `src/features/marketplace`, `src/app/market`, `src/app/(workspace)` 414 passed; browser run on home and product page at 1440px (pinned, folds at 184px scroll, returns at the top, no overflow) and the strip at 1920, 1280 and 390px. NOT checked: a phone with real scrolling, English LTR, the page builder preview, anchor links such as `/market#offers` (they may land under the pinned header).

## 2026-12-09 - Larger type in the market

- Branch `style/market-larger-type`, stacked on `feat/market-product-gallery-hover-zoom` (same area: merge that one first). Owner request: bigger fonts across the market so it reads formal and professional. Every literal `font-size` up to 24px / 1.5rem in the eight market CSS modules (`marketplace`, `-v2`, `-store`, `-cart`, `pdp`, `home/marketplace-home`, `home/market-frame`, `home/demo-category-page`) went up one step (+2px, +.125rem), `clamp()` ends included; larger headings were left alone. NOT changed: sizes in container units (`cqw`) in the home banners, and `block-frame` (the builder preview). Seller and workspace screens are untouched.
- Checks: Vitest `src/features/marketplace` and `src/app/market` pass; browser run (Arabic) on home, product page and cart at 1440 and 390 px: no horizontal overflow, nothing visibly broken (the "easy returns" line on the product page now wraps to two lines in the narrow buy column). NOT checked: English LTR, every market screen (listing, checkout, orders, returns, seller pages), a real phone.
- Same branch, owner request: side spacing like Noon. `--market-container` 1440px -> 1920px and `--market-gutter` max 40px -> 48px (`tokens.css` and `design/tokens/spacing.json`); the home column no longer stops at 1360px; the product page frame (`contained`) used its own 1520px cap and now follows the same two tokens. At 1920px wide the side margin is about 46px (it was about 250px on the product page, 240px on home); at 1440px about 35px. Measured with Playwright on home, product, cart and seller pages at 1920, 1280 and 390px: no horizontal overflow. NOT checked: ultra-wide screens beyond 1920px (the column stops at 1920px and centres), English LTR.

## 2026-12-09 - Product gallery: hover zoom, no autoplay

- Branch `feat/market-product-gallery-hover-zoom` (from `main` after PR #377). Owner request: the product page gallery works like Noon. The thumbnail strip beside the large image already existed (it shows from two images up). Added: a mouse over the large image scales it to 2.2x around the pointer (CSS variables written straight to the element, no re-render; touch and pen keep the tap-to-enlarge viewer; reduced motion drops the transition). Removed, by owner decision: the automatic slideshow and its pause button; the image changes only from the thumbnails (and the enlarged viewer). Prev/next arrows on the preview were declined first, then added back in the Noon style (owner showed Noon's picture with its translucent edge arrows): light grey (`#dbdbdb`, the owner's exact colour, outside the landing palette) tabs with a navy chevron flush with the picture edges at mid-height; they only change the image on click and show only while the pointer is over the picture (always shown on touch screens, which have no hover, and when focused by keyboard). Flipping now fades and slides: the new image arrives along the thumbnail strip (from below for a later thumbnail, from above for an earlier one) in about half a second; reduced motion drops the movement. The pinned picture is released 96px before the information column ends (owner: it should stop about the "water resistant" specification row, not at the very end); desktop and tablet only, measured at 1880px wide: it rests with its bottom 96px above the end of the column. Files: `product-gallery.tsx`, `pdp.module.css`, two tests in `live-product.test.tsx`.
- Checks: `tsc --noEmit` clean; ESLint 0 errors (1 existing warning in `live-cart-page.tsx`); Vitest `src/features/marketplace/live` 85 passed; local browser run on `/market/products/wall-panel-warm-oak-test-8c57de40ef` with stub images (zoom works, no auto-advance after 6 s, no pause button). The real images of that product answer 404 locally from `/market/media/<id>` (publication check or storage config), so they were not seen. NOT checked: a real touch device, English LTR.

## 2026-12-08 - Soft sand landing hero in light

- Branch `style/landing-hero-sand-background`, stacked on `feat/landing-sticky-navbar`. Owner request: the light hero and header background is `#E6DAC1`; it uses `--lb-sand-soft`, the same tone as the closing section. Dark unchanged.
- Checks: Vitest `src/features/landing` and `src/styles` 73 passed; local screenshots at 1440 and 390 px, Arabic. NOT run: tsc and ESLint (CSS only).

## 2026-12-08 - Pinned landing header

- Branch `feat/landing-sticky-navbar`, stacked on `fix/dark-mode-surface-separation` (same files): merge that one first. Owner request: the landing navbar stays at the top. The desktop and mobile headers moved out of the hero into a sticky bar that draws the top of the hero frame; the open mobile and tablet menus now lie over the page, and anchor targets have a scroll margin.
- Same branch, owner request: the closing call to action is soft sand in light (`--lb-sand-soft`, the asked `#E6DAC1`) with navy text and buttons; dark unchanged.
- Checks: `tsc --noEmit` clean; ESLint 0 errors (2 existing warnings); Vitest `src/features/landing` and `src/styles` 73 passed; local browser run at 1440, 820 and 390 px, Arabic (header stays on scroll, menu and anchor links). NOT checked: English, the signed-in header, a real phone.

## 2026-12-08 - Landing hero surfaces in light and dark

- Branch `fix/dark-mode-surface-separation` (from `main` after PR #375). Owner report: in dark mode the landing hero, header and open panel melted into the page; in light mode the panels ended flush with the hero frame, and the owner asked for a light frame. The hero frame is now a raised, outlined surface that follows the theme (`--lb-hero*` roles), with room under the accordion; header text, logo and buttons follow it. Dark also raises and outlines the CTA and outlines the mobile cards. Landing palette only.
- Checks: `tsc --noEmit` clean; ESLint 0 errors (2 existing warnings); Vitest `src/features/landing` and `src/styles` 73 passed; local screenshots at 1440 and 390 px, Arabic, both themes. NOT checked: English, tablet widths, the signed-in header.

## 2026-12-09 - Delivery areas per product type

- Branch `feat/delivery-areas-per-product-type` (from `main` after PR #371). Owner decisions: only the places vary by type (price/duration stay per place), a type with no setting inherits the showroom places, a blocked type blocks that seller's delivery in a mixed cart, set on the existing Delivery areas screen. Migration `20261209110001` (table, coverage rule, get/save RPCs, guarded patches of catalog, product delivery, cart and checkout quote), contract `20261209110001.json`, ADR-0040, `TypeAreasEditor` on the areas page, pgTAP 469.
- Checks: tsc clean; Vitest on the editor and i18n passed. NOT verified: pgTAP 469 and the four guarded patches (CI only); the checkout quote branch; no browser check; contract hand-derived. The contract is built on `20261208150001`: whichever of this branch and the gallery-video branch merges second must add the other's functions.
- Unfinished: merging the two product systems; hosted gate plan and one-shot apply of all migrations at the end.

## 2026-12-09 - Marketplace video in the gallery (slice 3b)

- Branch `feat/showroom-gallery-video-library` (from `main` after PR #371). Owner decisions: gallery Video tab, one stored video shared by several products, owned by the gallery until deleted there, admin review kept (once per file). Migration `20261209100001` (link table, guard moved to the link, gallery upload/list/set/clear RPCs, reviewer queue, buyer rule through the link), contract `20261209100001.json`, ADR-0039, frontend (gallery Video tab, product video section, upload with `organizationId`, reviewer page by video), pgTAP 191 adapted (+ section G).
- Checks: tsc clean; Vitest on video, i18n, seller and actions folders passed. NOT verified: pgTAP 191, the guarded patches of `video_upload_begin` / `media_edge_video` (CI only); no browser check; contract hand-derived; hosted gate plan not updated.
- Unfinished: per-Product-type delivery areas; merging the two product systems; hosted gate plan and one-shot apply of all migrations (gallery, PDF, video, gallery size, product link, this one) at the end.

## 2026-12-08 - Product page in Noon's order of information

- Branch `feat/market-product-page-noon-layout` (fast-forwarded to `main` after PR #369). Owner request: the product page shows its details in the order of Noon's. Information column: brand or type link, name, price, key-fact chips with the low-stock chip, variants, "explore more in type", description and specifications (owner: keep them at the top; five rows then "show all"). Delivery details open from the delivery row of the buy box (owner, replacing a first placement under the gallery). Restyle (owner: "professional like Noon"): hairlines (a white surface was refused: the site's own colours stay), squarer controls, related products as scrolling shelves, brand mark for images that fail to load (also those failing before hydration). Side: showroom card, then "Know before you buy" with the quantity and buy buttons. Below, stacked: video, PDF, related, "you may also like" (up to 6 each). Only real data: no ratings, warranty, return window or instalments.
- Checks: Vitest `src/features/marketplace` 382 passed (one unidentified failure on one run, green on the rerun); `tsc --noEmit` clean; ESLint 1 existing warning (`live-cart-store`), 0 errors; local screenshots at 1440 and 390 px (Arabic, light). NOT checked: English, dark, a product with several images, video or PDF. Related thumbnails answer 404 locally (also so before the change).
- Pickup row (owner, 2026-12-08): "Pickup from the showroom" opens the showroom address. Owner decision: the full address is public to any visitor while pickup is on. Migration `20261209120001_marketplace_public_pickup_address.sql` (adds `pickup_address` to `marketplace_public_delivery`), contract `20261209120001.json` (by hand, same grants), pgTAP 221 L1-L2. Delivery and pickup are one radio choice in one box (owner); it shows details only, checkout still asks. On wide screens the picture is pinned until the specifications end; the buy box is NOT pinned (owner, after trying it pinned): it scrolls with the page and the shelves are full width. Three columns start at 1024px. Buy box redrawn on Noon's (owner): showroom card, then returns / delivery / pickup rows with arrows in one box and one large add button. The radio choice, the quantity stepper and "Buy now" are gone (the cart changes quantities). "Returns within 14 days" rests on the database floor `general_days >= 14`; made-to-order products say they cannot be returned. Then the owner removed delivery from the product page altogether (row, place picker, fee and arrival estimate; `delivery-block.tsx` deleted, checkout still computes them); a "Free delivery" line shows only when it applies. Warranty added on the owner's request (ADR-0041): migration `20261209130001_marketplace_product_warranty.sql` (new table, seller set/get, public read), a "Warranty" section in the showroom product form, a row on the product page (nothing when not stated), contract `20261209130001.json` (by hand), pgTAP 469 and the 125 RPC count (54). pgTAP NOT run; not applied to any database. The pickup migration was renumbered from 160001 after main took that version. NOT run: pgTAP. NOT applied to any database, so no hosted environment shows an address yet.

## 2026-12-08 - Marketplace product link (automatic code)

- Branch `feat/product-link-code` (from `main` after PR #369). Owner decision: link = `/market/products/<type>/<code>` (deeper keys in front of the code later). Migration `20261208150001_marketplace_product_code.sql`: `public_code` (AL-XXXXX, backfill, unique, immutable, insert trigger), `marketplace_seller_product_link`, `marketplace_public_product_by_code`. Frontend: route `market/products/[slug]/[...rest]` (renders the normal page, redirects a wrong path or lower-case code), `lib/marketplace/product-link.ts`, link field with copy button on the product edit page, copy ar/en. Test 125 counts 52 seller RPCs; new 468. ADR-0038, contract `20261208150001.json` (by hand, built on 120001).
- Checks: `tsc --noEmit` clean; Vitest on the route, link util, link field, i18n passed. NOT verified: pgTAP 468 and the backfill (CI only); no browser check.
- Unfinished: after PR #370 merges add `admin_upload_gallery_limit_set(integer,text)` to this contract; subcategory keys; video in the gallery (slice 3b); per-type delivery; merge of product systems; hosted apply plan.

## 2026-12-08 - Admin-set gallery size

- Branch `feat/admin-gallery-file-limit` (from `main` after PR #369). The 2000-file bound of the gallery upload request is now `upload_limit_settings.gallery_max_files` (10..20000), changed by a Super Admin through `admin_upload_gallery_limit_set(max, reason)` with a trail entry; `admin_upload_limits_get` returns it; field on `/admin/media-limits`. Migration `20261208140001_admin_gallery_file_limit.sql` (patches the request function body, widens the events action check), contract `20261208140001.json` (by hand), ADR-0037. Not the per-product five slots.
- Checks: see the PR. NOT verified: pgTAP 410 (new F1-F8) and the patched function (CI only); no browser check.
- Unfinished: video in the gallery (slice 3b), product link with copy button, per-type delivery, merge of product systems, hosted apply plan (gallery, PDF, video, gallery size).

## 2026-12-08 - Marketplace video: one in five slots, buyer player

- Branch `feat/showroom-gallery-video` (from `main` after PR #367). Owner answers: keep admin review; one video = one of the 5 media slots (5 images, or 4 images + 1 video); video shared through the gallery (that part is slice 3b, not built). Migration `20261208120001_marketplace_video_one_in_five_and_buyer.sql`: free slot = 1, `app.marketplace_media_slots_guard` triggers on images and Marketplace videos (5 live media in all), `media_edge_video` serves an approved video of a published product to anyone, `marketplace_public_video(slug)`. Frontend: `server/media/marketplace-video.ts`, player section on the product page, upload form hidden after one video, copy. Test 191 adapted (one video, second product for the limit checks) plus E5a-E5g. ADR-0036, contract `20261208120001.json` (by hand).
- Checks: `tsc --noEmit` clean; Vitest on video, marketplace/live, i18n 161 passed. NOT verified: pgTAP 191 and the trigger/edge changes (CI only); no browser check.
- Unfinished: slice 3b (video in the gallery, shared between products), admin gallery count, product link with copy button, per-type delivery, merge of product systems, hosted apply plan (gallery, PDF, video).

## 2026-12-08 - Showroom product PDF

- Branch `feat/showroom-product-pdf` (from `main` after PR #366). Optional PDF per product, separate from the media slots: gallery kind `pdf`, table `marketplace_product_pdfs` (one per product), admin limit kind `pdf` (10 MB default, 25 MiB ceiling, admin page section), seller RPCs `marketplace_seller_pdf_set/get/clear`, public `marketplace_public_pdf_ref(slug)`, byte route `/market/pdf/[slug]`, seller route `/showroom/marketplace/pdf/[fileId]`, product-form section, gallery Images | PDF tabs, buyer link on the product page. Owner decisions: visible right after verification (no review); one PDF per product. Migration `20261208100001_showroom_product_pdf.sql`, contract `20261208100001.json` (by hand), ADR-0035. Edited suites 125 (51 seller RPCs) and 140 (11 limits).
- Checks: `tsc --noEmit` clean. NOT verified: pgTAP `467_showroom_product_pdf_test.sql` and the edited 125/140 never run (CI only); no browser check; contract derived by hand.
- Unfinished: video phase, admin gallery count, product link with copy button, per-type delivery, merge of product systems, hosted apply.

## 2026-12-07 - Showroom gallery (the gallery owns the files)

- Branch `feat/showroom-media-gallery` (from `origin/main`). Removed the read-only "Category" field from the product form. Gallery page `/showroom/marketplace/gallery` (upload straight to the gallery, search, rename, select, delete everywhere with a warning listing the products) and a picker in the product form. Owner decisions: products SHARE one stored file (no copy, no extra storage); the gallery OWNS a file until it is deleted from the gallery (removing from a product removes only that row). Migration `20261207100001_showroom_gallery.sql` (single merged file): table `marketplace_gallery_files` + backfill, per-product unique key, `app.marketplace_key_held`, release and rejection triggers, the central media functions extended with the new upload place, replaced `image_remove` / `image_confirm_upload` / `media_upload_abandon` / `rejected_images_purge` / `media_retire`, nine public gallery functions. ADR-0034, contract `20261207100001.json` (by hand).
- Checks: `tsc --noEmit` clean; eslint 0 errors on touched folders; Vitest on `src/features/marketplace` and `showroom-shell` 716 passed.
- NOT verified: pgTAP `466_showroom_gallery_test.sql` (57 checks) and the edited legacy suites 125/126/128/139/163 never run; triggers, backfill and replaced functions never executed; the contract was derived by hand; no browser check of the gallery page or the upload.
- Unfinished: not committed or pushed; the Acceptance gate plan does not list the migration; PDF and video phases (rule: 5 slots = 5 images or 4 images + 1 video; align the old "3 videos" DB rule), admin gallery limits, per-type delivery, product link with copy button, the other product table and the merge of the two product systems.

## 2026-12-06 - Page builder: picture upload for Admin

- Branch `feat/page-builder-upload` (from `feat/page-builder-landing`). A Super Admin uploads PNG, JPG or WebP (5 MB) from `/admin/site-content/media` or any image field; the picture is verified from its bytes, re-encoded, stored in the site R2 bucket, listed first in the library and used as `/site-media/<uuid>.<ext>` (served by `app/site-media/[file]`). Design and decisions: ADR-0033. New migration `20261206120001_site_media.sql` (table `site_media`, six functions, `app.site_content_check` replaced to refuse a page naming a picture that is not ready), contract `20261206120001.json`, plan `SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md`. Upload is behind `SITE_MEDIA_UPLOAD_ENABLED`: on for the Acceptance preview in `wrangler.jsonc`, **committed `"false"` for Production** (the R2 prep rule: no site-media writer before the independent backup covers `aladdin-site-media`).
- Read-only finding: both site buckets exist (`aladdin-acceptance-site-media` since 2026-11-08, `aladdin-site-media` since 2026-11-11); before this change nothing wrote to either and the Acceptance Worker did not carry `R2_SITE_BUCKET`.
- Checks: `tsc --noEmit` clean; eslint clean on the touched folders; Vitest 1286 passed in `src/lib src/app` plus the touched features (the one failure, Arabic Latin words, was fixed and re-run green); `node --test scripts/hosted-db/*.test.mjs` 531 passed; migration policy and the permission-contract loader accept the new files. The migration SQL was run on an in-memory PostgreSQL (PGlite) with stubbed auth and the site-content migration: permission refusals, cap, reserve/confirm/abandon, page refusal for an unknown picture, delete refused while a draft or published page names it, hard delete blocked all behaved as designed.
- NOT verified: real bucket reads and writes (mocks only; unknown whether the Acceptance S3 credential reaches the site bucket); no pgTAP test written or run; the contract was derived by hand (CI gate on a clean replay is the authority); not tried in a browser, including `next/image` through the Worker for `/site-media/...`. Nothing applied to any database, no secret, bucket or Worker changed.
- Unfinished: gate `PLANS` entries (`site-media`, `prod-site-content-media`) are not written because the Engineer plan work is changing the same file; the Engineer contracts (`20261206150001`+) do not contain these functions, so whichever merges second must add them. Apply this migration to Acceptance before the Engineer ones (`120001` sorts before `150001`).

## 2026-12-05 - Landing page light and dark with a navbar day/night switch

- Branch `feat/landing-theme`. `/` is light by default and turns dark only on an explicit choice. A day/night switch (owner-supplied design, no System option) sits in the desktop and phone navbars; landing surfaces follow `--lb-*` variables. Admin keeps System / Light / Dark.
- Checks: typecheck passed; lint 0 errors; full Vitest 5698 passed, 54 skipped, 6 failed under load in 4 files, which passed 122/122 when re-run alone. Phone header checked at 320/360/390 px in Arabic and English, light and dark, before the Design System 2.0 commit.
- Unfinished: `/for/*` audience pages were not covered.

## 2026-12-05 - Aladdin Design System 2.0 applied to light and dark

- Branch `feat/landing-theme` (owner: do not switch). Source: the "Aladdin Design System" artifact. Semantic tokens in `tokens.css`, `design/tokens/colors.json` and `radii.json`, `DESIGN.md`, changelog 2.0.0; whole app now on Hurme + Bukra; radii sm 8, lg 20.
- Checks: typecheck passed; text contrast >= 4.5:1 on 31 pairs per theme; full Vitest had 3 failures: one theme rule (fixed), two load flakes that passed when re-run. Admin dashboard and Users checked in a browser, light and dark.
- Unfinished: not pushed. Not adopted: React Aria rebuild, Phosphor everywhere, Chart.js, new logos. `installer-theme.css` still scopes the older mapping. `accent-solid` indicators are under 3:1 on navy in dark.

## 2026-12-05 - One storefront frame on every Marketplace page

- Branch `feat/marketplace-unified-style`. Owner request: the style of `/market` and its category pages on all Marketplace pages. Seller, cart, checkout, confirmation, orders, order detail, invoice, returns, product, closed states and search results now share `loadMarketFrame` (`features/marketplace/home/market-frame.tsx`): the storefront header and footer, and on inner pages the home's surfaces and navy actions. `MarketplaceShell` no longer falls back to the landing header and footer. New branded `app/market/not-found.tsx`.
- Guest trial on localhost (Chrome, plus 375px in the built-in browser): product, add to cart, cart, governorate, checkout sign-in prompt, seller, search, 404, English. Signed-in checkout, orders, invoice and returns were NOT tried.
- Open: with sample content on, `?type=` pages hide real products and sample cards never reach a product page. `/settings/addresses` keeps the account frame.

## 2026-12-05 - Landing page in English with a navbar language switch

- Branch `feat/landing-language-switch`. `/` stays Arabic by default; the navbar switch (desktop and mobile) stores the locale cookie and renders the page in English, left to right. English copy: `landing-brand-content.en.ts`, `landing-sections.en.ts` and the string map in `landing-brand-mobile.tsx`. The English wording was written by the agent and needs an owner review.
- The anonymous edge cache skips requests with cookies, so it only ever holds the Arabic page.
- Still Arabic only: the `/for/*` audience pages.
- Checks: typecheck passed; lint 0 errors on the touched files. Full Vitest: 5698 passed, 54 skipped, 5 failed in `own-products-ui.test.tsx`, which passed 56/56 when run alone. Edge run on the local dev server at 1440, 1100, 390 and 360 px: no horizontal overflow, no page errors.

## 2026-12-05 - Landing footer: legal links bar with Data deletion

- Branch `feat/footer-legal-bar`. Privacy, Terms and the new Data deletion link (`/legal/data-deletion`) moved out of the footer columns into a bottom bar beside the rights line (`landing-brand-legal-bar.tsx`), stacked and centred on phones.
- Checks: typecheck passed; Vitest `src/features/landing src/app/page` 75 passed. Full suite not run; not checked in a browser.

## 2026-12-05 - Marketplace sample content on the preview

- Branch `feat/preview-marketplace-demo`. Owner request: review on the preview the same `/market` design seen locally. `NEXT_PUBLIC_MARKETPLACE_DEMO="true"` is now honoured on builds with `NEXT_PUBLIC_APP_ENV=staging` as well as in development; never in Production. Set in `wrangler.jsonc` (preview), the preview workflow, and as a build variable of the preview Worker.
- Consequence on the preview: `/market` and `/market?type=...` show sample content instead of the Acceptance catalog; use `/market?view=all` or search for real products.
- Open: the offers and category-page design has no real data source; Production shows none of it.

## 2026-12-05 - Admin Users: location falls back to the organization

- Branch `fix/admin-users-org-governorate`. Owner request: the Users governorate filter and City column read personal onboarding only, so business owners were missing. Migration `20261205090001` uses the first located branch of the first active membership when the person has no governorate; the filter now offers every governorate.
- Checks: typecheck passed; lint 0 errors on the touched folders; Vitest `src/app/admin src/features/admin src/lib/admin src/lib/location` and migration policy passed. pgTAP (`82`, new `143`) NOT run locally (no Docker); relies on CI.
- Unfinished: the migration is not applied to any hosted database. The user detail page still shows the person's own location only.

## 2026-12-05 - Admin dashboard distributions match the directory tabs

- Branch `fix/admin-dashboard-status-counts`. Owner request: the Users / Organizations by status panels on `/admin` showed lifecycle values (for example 32 "Pending verification" against 1 in the Users Pending tab). Both now use the directory tab counts, plus one remainder row (no verification request; draft or archived).
- Checks: typecheck passed; lint passed on the touched files; Vitest `src/lib/admin src/lib/i18n src/features/admin` 341 passed. Full suite and E2E not run.

## 2026-12-05 - Admin header: language switch and theme menu

- Branch `feat/admin-header-language`. From `tablet` up the Admin header carries a language switch and a System / Light / Dark menu (`components/layout/theme-menu.tsx`), and the account menu drops both groups there. Phones are unchanged (one-press theme button, choices in the account menu). B2B and `/home` are unchanged.
- Checks: typecheck passed; lint 0 errors on the touched folders; Vitest `src/components src/app/admin src/app/home` 306 passed. The updated `theme-switch-roles` E2E was not run; full suite not run; not checked in a browser.

## 2026-12-05 - Preview slots removed, stale workflow triggers cleaned

- Branch `chore/remove-preview-slots`. Owner request after a workflow review. Removed the never-enabled PR preview slots (two workflows, `scripts/preview-slots.mjs` and its test, `PREVIEW_SLOTS.md`): Workers Builds preview links serve that purpose. The earlier log entry that describes them is history.
- Push triggers on old branches removed from the Cloudflare backend preview, Cloudflare frontend preview, Hosted acceptance E2E, Auth CAPTCHA E2E and Phone sign-up security workflows (the last also loses its trigger for pull requests into `claude/registration-resume`); one missing spec path removed from Auth CAPTCHA E2E. These remain dispatchable by hand.
- Earlier the same day: PR #331 merged (`b3a3c4bb`); the first production Workers Build with the narrow token succeeded (upload only). On the owner's approval `BACKUP_GITHUB_TOKEN` was removed from `aladdin-frontend-preview` and deployed (`1daf4f70`, which also moved the preview to current `main` code), and the GitHub token believed to be its value, `aladdin-console-backup`, was deleted. The token mapping is inferred from last-use dates. Backup dispatch from the Acceptance Admin console is off until a new token is set.
- Open: not verified that Production Admin backup dispatch still works. Hosted acceptance E2E and Phone sign-up security last failed on manual runs and were not investigated.
- Local `/market` differs from hosted sites because `NEXT_PUBLIC_MARKETPLACE_DEMO` shows sample content in non-production builds only.

## 2026-12-05 - Cloudflare Workers Builds connected

- Branch `docs/local-dev-acceptance`. Owner request: both frontend Workers connected to this repository from the Cloudflare dashboard, upload-only. Settings: [Cloudflare frontend guide](../guides/cloudflare-frontend.md#workers-builds-cloudflares-git-connection).
- Read-only check: Access requires login on all preview URLs.
- First preview build (`4a6d954b`) succeeded.
- Hosted changes: the owner added `bstalent9.workers.dev` to the Acceptance Turnstile widget; on the owner's request, `localhost:3000` and per-version preview callback and password-reset URLs were added to the Acceptance Supabase redirect URLs.
- Owner request: both Workers' builds now use a new token, `aladdin-workers-builds-narrow` (account Workers Scripts Edit and Account Settings Read, plus user read). The preview build of `3f724a5a` succeeded with it. The earlier token was then deleted with the owner's confirmation.
- Not checked: Google/Facebook sign-in, password reset and the CAPTCHA on a per-version URL.

## 2026-12-05 - Local development against Acceptance without Docker

- Branch `docs/local-dev-acceptance`. Documentation only: the setup is described in `docs/guides/supabase-setup.md`. The local stack remains the repository default and CI is unchanged.
- On one developer machine (owner request): local env file pointed at Acceptance; all local Docker data (containers, volumes, images, build cache) deleted and the Docker disk compacted. Docker Desktop stays installed.
- Hosted change made by the owner: `localhost` added to the hostnames of the Acceptance Turnstile widget.
- Checked: `/market` showed Acceptance data from the local server; the service key was accepted (HTTP 200); the Turnstile challenge passed on `localhost` sign-in in Chrome. The in-app browser showed error `110200` earlier and was not retried.
- Not checked: password sign-in, Google/Facebook sign-in, sign-up.

## 2026-12-05 - Landing mobile menu: "المتجر" opened the footer

- Branch `fix/mobile-menu-market-link`. The mobile header sent every link that was not a known section anchor, `/market` included, to `#m-footer`. Only section anchors are mapped now; added a menu test.
- Checks: typecheck passed; Vitest `src/features/landing src/app/page` 74 passed. Full suite and lint not run; not checked in a browser.

## 2026-12-04 - Group feature folders by domain

- Branch `refactor/group-feature-folders`. 31 folders in `frontend/src/features` moved under `admin/`, `auth/`, `installer/`, `landing/` and `marketplace/`; folder and file names inside are unchanged, so only paths differ. Layout and rules: `frontend/src/features/README.md`.
- Open branches that touch a moved folder will need their paths updated when they merge or rebase.
- Not done: renaming the misleading `*-preview` folders; removing the README-only placeholder folders.
- Older history documents keep the old paths.

## 2026-12-04 - Remove unused frontend code

- Branch `chore/remove-unused-code`. Removed `features/landing-v2` with `public/landing-v2`, and source files that nothing imported (old landing sections, the superseded passwordless sign-up form, old dashboard/installer components, two unused query modules). Updated the image `localPatterns`, its test, and stale comments.
- Kept on purpose, although no app route reaches them: files that still have tests (for example `purchase-requests`, `lib/site-content`), `lib/storage/media-collection.ts` and `landing-brand-video.tsx`. They need an owner decision.
- Checks: typecheck, lint (0 errors) and production build passed. Vitest: 5686 passed, 54 skipped, 2 failed in `production-config.test.ts`, which also fail without this change on this Windows machine.
- Decided with the user: keep pnpm; no folder regrouping in this round. Some older docs still mention `landing-v2`.

## 2026-12-03 - `/market` home categories as a one-row carousel

- Branch `feat/market-category-carousel`. "Shop by category" uses the existing `Rail`; its arrows stay visible, on touch screens too.
- Checks: typecheck passed; Edge run (Arabic and English desktop, Arabic mobile) showed one row and both arrows scrolling in the reading direction. Full Vitest: 5685 passed, 54 skipped, 5 failed, in `production-config`, `image-processing`, `own-products-ui` and `installer-work-production` tests, which this change does not touch; they were not rerun individually. Lint passed on the changed component.

## 2026-12-03 - Fix the `frontend` CI failure from PR #323

- `app/page.test.tsx` mocked `@/lib/env` without `isMarketplaceDemoEnabled`; added it. PR #323 was checked with a filtered Vitest run that missed this file.
- Full local Vitest: 5687 passed, 54 skipped, 3 failed in `production-config` and `image-processing` (two timeouts, one empty shell output); neither touches the change.
- `supabase-rls`: pgTAP 360 failed D47, D48, D60 because `t0` was the fixed date 2026-12-01 while a complaint ruling uses the real `now()`. `t0` is now three days ahead of the clock. Test-only; not run locally (no Docker), CI is the check.
- Open: Cloudflare Workers Builds also fail on `702594e3`, before #323.

## 2026-12-03 - Product cards on `/` and `/market` open the category filters (local demo)

- Branch `feat/market-home-cards-to-filters`. The `/market` home cards and the landing sample cards now open `/market?type=<key>#cat-products` (the landing keeps `#catalog` outside the demo). Real-product cards still open the product page.
- Added demo products for sheeboard, cornices and corner trims so their pages have filters (photos and prices of the landing samples).
- Local `.env.local` only: Marketplace preview and demo flags set to `true`. Production is unchanged.
- Checks: typecheck passed; Vitest `marketplace landing app/market recently` 560 passed; Edge browser run confirmed the card links and the filter block (English, desktop). Not checked: Arabic, mobile. `RUNTIME_STATE.md` not refreshed.

## 2026-12-01 - PR 320 review fixes

- A non-default sort now opens the catalog instead of the storefront home.
- The Phosphor exception is recorded in `design/icons/README.md`, `design/CHANGELOG.md`, `frontend/AGENTS.md` and the UI/UX guide, closing the policy conflict noted below.

## 2026-12-01 - /market categories, hover panels and category pages (local demo)

- Footer keeps only the social links in use and drops the four entries without a page. Newsletter band and "See All" pill matched to the owner's pictures.
- Demo categories are now the owner's 15 product types, each with a hover panel. The "All categories" pill is removed.
- Category page redesigned after the reference: categories in a menu beside the logo, lead banner with up to 3 products, offer tiles, top picks, flash sales, filtered list.
- Checked: tsc, marketplace Vitest, Arabic desktop in the browser. Not checked: mobile, English. Only 4 types have sample products. A signed-in viewer can now sign out from the account menu.

## 2026-12-01 - /market sections matched to the owner's close-ups; new hero photo
- Percentage banner (layered wave), recently-viewed cards, deals strip, campaign hero (arch, hourglass), two-tone icons (`market-icons.tsx`), taller category cards.
- New `home/hero-lounge.webp` generated on Higgsfield (Seedream 5.0 lite, Unlimited mode, no credits) replaces `hero.webp`.
- Checks: typecheck passed; market home tests passed before the hero photo change; viewed on desktop in Arabic only. Not committed.

## 2026-12-01 - Flash deals band matched to the owner's close-up
- Terracotta band (brand colour, not the picture's orange), one-line title, countdown with separators, shorter cards with a framed photo, `--danger` red for the discount mark and price. Styling only plus the countdown separators. Typecheck and market tests passed; viewed at 1460, 1024 and mobile width. Not committed.

## 2026-12-01 - /market brought close to the reference picture, with generated photos
- 18 sample images generated on Higgsfield (owner's account, Seedream 5.0 lite, Unlimited mode, no credits) and added, resized, under `public/assets/pages/marketplace/home/` (about 1.2 MB). They illustrate the local demo only; they are not real products.
- Layout: two-tone campaign hero, offer glyphs, filled shortcut tiles, curved percentage panel, two-line cards, account and help menus, text directly on the collection banner, the picture's eight categories.
- Demo only, with no backend: wishlist hearts (forgotten on reload), FAQs / Shipping / Wishlist / Bulk orders as plain text, social marks without links.
- Checks: typecheck passed, lint 0 errors. Full suite 5687 passed, 3 failed (returnability toggle and two image quality-step tests); those three files pass when run alone with the market tests (401 passed). Viewed locally in Arabic, English and mobile width. Not committed.

## 2026-12-01 - Owner's Aladdin Design System applied to /market
- Source: the owner's "Aladdin Design System" artifact (v2.0.0). On `/market` only: Hurme + Bukra (already in the repo), Phosphor icons in the new header and home, brand mark files, radii 8/12/20/32, card shadows, weights up to 700, 2px focus ring, sunk search field.
- New dependency `@phosphor-icons/react` 2.1.10 (MIT), approved by the owner. It conflicts with `frontend/AGENTS.md` and `design/GOVERNANCE.md` (Lucide only); those documents are not changed yet.
- Arabic marketplace numbers and delivery dates now use Western digits (also cart and product pages). Orders, returns and checkout dates are unchanged.
- Not applied: dark mode (the market stays forced light) and React Aria. Open: web licence for the two commercial fonts.
- Checks: typecheck passed, lint 0 errors, market tests 379 passed. Full suite: 5688 passed, 1 timing failure in `own-products-ui` that passes alone, plus the `/market` page test, fixed afterwards. Viewed locally in Arabic, English and mobile width. Not committed.

## 2026-12-01 - /market home restyled to the owner's reference picture
- New storefront header, home sections and footer on `/market` (brand palette, owner's choice). The filtered catalog moved to `/market?view=all` and any search or filter. Product, cart and order pages keep the old frame.
- Sample offers and cards show only with `NEXT_PUBLIC_MARKETPLACE_DEMO="true"` in a non-production build; otherwise empty sections are omitted.
- Not built (no backend or data): wishlist hearts, newsletter subscription, discounts, vouchers, reward points, FAQ / shipping pages, social links. Not committed.

## 2026-11-30 - PR #317 merged; open PRs brought up to date
- Merge commit `7e03a318` on the owner's approval after all checks passed. Nothing applied or deployed. #296 still conflicts.

## 2026-11-30 - Production plan `prod-return-notes` (269 -> 271): prepared, not applied
- On the owner's request, branch `ops/production-plan-return-notes-20261130`: gate entry, Production apply and preflight wiring, a `--plan` option on the two smokes, a second pinned copy of the exchange forward-fix, plan tests, scratch proof (24 checks OK) and [runbook](MARKETPLACE_RETURN_NOTES_PRODUCTION_PLAN_20261130.md). No migration, application or workflow code changed.
- Why the second copy: the Acceptance exchange forward-fix refuses after any later migration, and in a combined push the return notes migration is later. The copy differs in that one guard line.
- Script tests: 642 pass, 2 skipped, 0 fail. Not verified: the scripts were not run against a hosted database. The 269 snapshot `aladdin-production-20261130T155446Z` was pinned the same day, after the owner's backup and restore test passed.

## 2026-11-30 - F43: notification template variable names

- Added the five missing variable labels (`buyer_name`, `total`, `delivery_date`, `tracking_number`, `quantity`) in both languages and made the `hours_left` label name any deadline. Frontend strings only; no database change.
- The label test now reads every declared variable from the migrations; it failed on the old catalogs with exactly those five names and passes now. `src/lib/i18n` and `src/features/admin-ops`: 86 tests passed; typecheck passed; lint 0 errors.
- Not done: the screen was not viewed after the change; not deployed. Left as is: the `message` label says "Admin message to the owner" although some templates fill it with other text.

## 2026-11-30 - Acceptance retest of F30, F32-F34, F41, F42

- Run in the owner's Chrome on the Acceptance preview: buyer and showroom test accounts (signed in by the agent with the owner's test logins), admin signed in by the owner. All six passed.
- Read-only database checks (roll-back-safe `read only` transactions): Arabic and English notice texts, both recipients of the admin decision, the buyer and seller return documents under each user's identity (message present, internal note absent), the 41 ready messages against the admin screen.
- Found: F43 (raw variable keys and a misleading `hours_left` label on the notification templates screen). The admin queue notice does not name an exchange.
- Not done: buyer and showroom pages viewed after the admin decision, Arabic screens, saving a ready message, receipt and later exchange notices in this round.

## 2026-11-30 - F38, F39, F40 retest on Acceptance passed
- Full exchange flow on `MP-000023` / `RT-000008` (details in the runtime state). New note F41 in the test log: exchange notices before the handover call it a return. No code changed.

## 2026-11-30 - Acceptance frontend deployed from `0dc3643a`; partial retest
- Version `ebe3a777` (details and rollback in the runtime state). F38 and F39 seen in part as admin; F40 and the buyer and showroom views are still to be retested.

## 2026-11-30 - marketplace-exchange-notice applied on Acceptance
- Owner ran preflight and apply. Verified read-only afterwards (the post smoke facts judged OK).

## 2026-11-30 - Acceptance plan marketplace-exchange-notice prepared (269 -> 270)
- Gate entry, apply and preflight wiring, read-only smoke, pinned forward-fix, scratch proof (OK; 2 objects) and runbook. Read-only comparison with Acceptance matched. Script tests: 605 pass, 2 skipped, 0 fail.
- Not verified: the scripts were not run against a hosted database.

## 2026-11-30 - PR #310 merged; open PRs brought up to date
- Merge commit `45afd019` on the owner's explicit approval. Nine maintained open PRs updated from `main`. #296 needs its migrations renumbered after `20261129170001`.

## 2026-11-30 - Audit before continuing PR #310 (owner request)
- Live reads (GitHub, both databases read-only) are in the runtime state. The earlier local result missed a failing CI test: only part of the frontend suite had been run. Fixed (template name in both languages), the placeholder assert in test 390 made strict, `main` merged.
- After the merge, local: full frontend suite (479 files, 7 skipped), typecheck and lint passed; 203 database test files / 10291 assertions passed on a fresh replay; permissions match `20261129130001`; script tests 586 pass, 2 skipped; migration policy clean.

## 2026-11-30 - Production plan `prod-notes-backup-console` (267 -> 269): prepared, not applied
- On the owner's request, branch `ops/production-plan-backup-console-20261130`: gate entry and pinned snapshot, Production apply and preflight wiring, a `--plan` option on the two smokes, a second pinned copy of the notes forward-fix, plan tests, scratch proof and [runbook](BACKUP_CONSOLE_PRODUCTION_PLAN_20261130.md). No migration, application or workflow code changed.
- Why the second copy: the Acceptance notes forward-fix refuses after any later migration, and in a combined push the backup console migration is later. The copy differs in that one guard line (a test keeps them in step). Undoing both needs one recovery migration.
- Validation: the plan tests were run first (10 of 11 failed, the plan missing); script tests 586 passed, 2 skipped; scratch proof 18 checks OK on a throwaway database at 267; local rehearsal of the apply steps, permissions 1093 -> 1097; both "pre" smokes pass on Production (read-only). The throwaway stack was removed.
- Not verified: the Production scripts against Production; either frontend on the other schema.
- Carries the record of the 2026-11-29 Acceptance deploy and B2 retest (no separate records PR, owner rule 2026-11-30).

## 2026-11-29 - Backups console: "saved" message fix deployed to Acceptance and retested
- PR #311 merged (`6340119d`) and deployed on the owner's GO; B2 repeated in Chrome: pass. Versions, smoke results and the final read are in [RUNTIME_STATE](RUNTIME_STATE.md). No backup or restore test was started; the original schedule was restored.

## 2026-11-29 - Backups console: Acceptance test, and the missing "saved" message
- The owner applied `backup-console` (268 -> 269) and deployed `d7e16d27` (version ids in [RUNTIME_STATE](RUNTIME_STATE.md)). On the owner's request the runbook's tests B1-B8 were run in the browser with the Acceptance test Super Admin ([results](BACKUP_CONSOLE_ACCEPTANCE_PLAN_20261129.md#test-results-2026-11-29)). Real saves were made and the original schedule restored; no backup or restore test was started; database reads were read-only.
- Finding: a successful save showed no message. The page keyed the schedule form on the settings version (added so the fields show the saved values), so the new version rebuilt the form and dropped the action result. Branch `fix/backup-schedule-save-message-20261129`: the form keeps the result above the key and keys only its fields. Same branch: "1 hour", and the Arabic labels for 1 and 6 hours.
- The form test alone could not see it, so `app/admin/backups/page.test.tsx` renders the page and brings back a new version. Both new tests (page message, pause wording) failed before the fix.
- Validation: backup tests 58 passed; `tsc` passed; lint 0 errors; script tests 567 passed, 2 skipped; full vitest 5612 passed, 54 skipped, 1 timeout in the unrelated `public-image-variants` test, which passed when run alone.
- Open: the fix is not deployed and was not checked in a real browser; repeat B2 after the next Acceptance deploy. Old draft #242 proposes the version key that `main` already has; closing it needs the owner's approval.

## 2026-11-29 - Marketplace notes F38, F39, F40 fixed
- F38: public Marketplace pages are a fixed light surface (`data-light-surface`); dark theme tokens return to light values on them, held by a drift test. F39: the return page and the lists say refund or exchange. F40: migration `20261129170001` notifies the buyer when the replacement is handed over.
- Evidence (local only): database test 390 failed 5 assertions before the migration and passed after it; after a full replay all 203 test files (10291 assertions) passed; function permissions match contract `20261129130001`; migration policy clean; script tests 567 pass, 2 skipped; frontend tests for the touched areas, typecheck and lint passed; on a local dev server `/market` stayed light with the dark class forced and turned dark without the marker.
- Not verified: signed-in buyer pages were not viewed in dark mode; the exchange label was checked by component test only; nothing was applied or deployed.

## 2026-11-29 - Second signed-in marketplace round on Acceptance (`MP-000018`-`MP-000022`, `RT-000007`)
- On the owner's approval: T24 both cancels, T20 and T25 (InstaPay with a labelled test receipt, cancel, refund recorded and confirmed), T06 (exchange; stock 5, 6, 5), T40 order placed and left untouched.
- New notes F38, F39, F40; F32 seen again. Nothing was changed in code.
- The showroom test account's stock of `TEST-DRF-001` was raised from 1 to 6 before the round. Database facts read with read-only queries. The owner supplied the test logins in chat; no credential is recorded. Notification text read in English only. T22 was not tried.

## 2026-11-29 - Acceptance `marketplace-notes` applied, deployed and retested
- Owner applied the plan (267 -> 268); frontend `638255eb` deployed from `af5c03cc` on the owner's approval.
- Signed-in retest with test data only (`MP-000017`, cash on delivery; `RT-000006`, cancelled): F31 the shipping notification reads `Tracking number: TRK-17-TEST`; F35 the showroom received `The buyer cancelled a return` once (one row in the database); F36 pickup is disabled with its reason in the cart and disabled at checkout; F37 no complaint action on `RT-000005` for the buyer or the showroom, none on `RT-000002` for the buyer, and the admin returns queue was empty.
- Seen, unchanged: F33 (a single press cancels the return).
- The owner supplied the buyer and showroom test logins in chat; no credential is recorded. Notification text was read in English only. No code or hosted configuration change by the agent beyond the approved deploy.


## 2026-11-29 - Acceptance plan `backup-console` (268 -> 269): prepared, not applied
- On the owner's approval, branch `ops/acceptance-plan-backup-console-20261129`: gate entry, apply and preflight wiring, read-only smoke, pinned forward-fix, scratch proof and [runbook](BACKUP_CONSOLE_ACCEPTANCE_PLAN_20261129.md) with the frontend deploy and the owner's test steps. No migration, application or workflow code changed.
- Validation: the new smoke test was run first and failed (module missing); scratch proof OK on a local database at 268 (3 new functions, forward-fix and its 2 refusals), container removed afterwards; script tests: see the pull request. Acceptance read-only: 268 / `20261129090001`, prerequisites present, `pre` smoke facts as expected. Nothing was applied or deployed; the apply scripts were not run against a hosted database.
- Order: apply before PR #296 is merged, or prepare one combined plan. Production needs its own plan (267 -> `20261129090001` and `20261129130001`).

## 2026-11-29 - Marketplace buyer: unknown delivery fee, return to checkout, anonymous settings error
- Branch `fix/market-buyer-checkout-addresses-20261129`, frontend only. Found on Production 2026-11-29.
- Checkout with delivery and no deliverable address showed delivery as free: the quote carries fee 0 with `delivery.status` not `available`. Fee, total and the InstaPay amounts are now shown as not yet known, and no transfer or upload is asked.
- Checkout links to `/settings/addresses?from=checkout`, which now offers a way back to checkout (fixed target, ordering flag on).
- Anonymous `/settings/*`: the settings layout rendered the signed-in header, whose notification and chat reads are refused for `anon` and throw. No session now means no header.
- Open: not applied or deployed; Acceptance first.

## 2026-11-29 - Acceptance plan `marketplace-notes` (267 -> 268): prepared, not applied
- On the owner's approval, in PR #300: gate entry, apply and preflight wiring, read-only smoke, pinned forward-fix, scratch proof and [runbook](MARKETPLACE_NOTES_ACCEPTANCE_PLAN_20261129.md).
- Validation: scratch proof OK (6 objects, forward-fix and its 4 refusals); script tests 548 passed, 2 skipped; Acceptance read-only: the 4 functions and the constraint match the replayed pre-state, `pre` smoke facts as expected. The apply scripts were not run against a hosted database.
- Open: the Production plan (246 -> 267) must be extended once `20261129090001` is on `main`.

## 2026-11-29 - Signed-in tests on Acceptance (`MP-000016`, `RT-000004`, `RT-000005`)
- Passed: T02, T03, T07, T08, T10, T33, F29. T09 marked from `RT-000003` (2026-11-28). T11 not testable on an answered request; T30 blocked: showroom pickup is off for the test showroom.
- New notes: F33 (one-press buyer cancel), F34 (showroom sees a complaint button on its own rejection), F35 (showroom not told of a buyer cancel), F36 (pickup selectable in the cart for a seller without it). F31 reproduced.
- Test data only, on the owner's approval. The owner supplied the buyer and showroom test logins in chat and signed in as admin; no credential is recorded. Notification facts read from the database, read-only. No code or hosted configuration change.
- Fixes on the owner's approval, branch `fix/market-shipped-tracking-label-20261129`: migration `20261129090001` (F31 labelled tracking number; F35 new template `marketplace.return.cancelled` to the showroom; F37 no complaint after a final admin decision, helper `app.marketplace_return_decision_final`) and the cart closes pickup when a showroom lacks it (F36). Validation: database tests 202 files / 10225 passed; vitest 633 passed on the touched areas; `tsc` only the existing `edge/media-worker` error. Not applied or deployed. Merging it also requires extending the Production plan (246 -> 267). The admin decide RPC itself still accepts re-deciding a rejection (no page offers it).

## 2026-11-28 - Production plan for the Marketplace order flow (246 -> 267): prepared, not applied

- Scope: branch `feat/production-plan-marketplace-266-20261128`. Plan `prod-marketplace-orders` in `acceptance-gate.mjs` (pending list, catalog changes and forward-fixes derived from `marketplace-orders` and `marketplace-clarity`), `--plan` option on the two smokes, `production-apply.sh` / `production-preflight.sh`, tests, scratch proof, [runbook](MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md). No migration, no frontend change, no hosted write.
- Extended the same day after PR #298 merged (`52789fe7` merged into the branch; one conflict in `RUNTIME_STATE.md`, both entries kept): plan now also covers `20261128150001`, with the retest forward-fix first and its post smoke (`--plan` added); the scratch proof now records the migration history.
- Validation (267): script tests 532 (530 pass, 2 skipped, 0 fail); scratch proof OK (30 checks: 728 objects, forward-fixes from every partial state, 4 refusals); local rehearsal of the apply steps OK (permissions 954 before, 1093 after); `bash -n` on `production-apply.sh`; doc links checked.
- Not verified: the two scripts against Production; a restore-tested snapshot at 246 (none exists); the old frontend on 267.
- Owner decision 2026-11-28 (D1): ordering is on from the first day; runbook order and conditions updated.
- Owner decision 2026-11-28 (D4): timers Worker approved for Production; added `env.production` to its wrangler config with a test (default stays Acceptance). Not deployed, no secret set.
- Owner decision 2026-11-28 (D6): complaint and return review as on Acceptance (Acceptance grants read, read-only). Corrected the same day on the owner's note: the Super Admin can assign the two permissions to someone at any time.
- Owner decision 2026-11-28 (D2): the Marketplace switch stays open.
- Owner decision 2026-11-28 (release rule): Production gets what Acceptance has today; later problems are fixed on Acceptance first. Resolves D3, D7, D8. Acceptance read at 267 (read-only).
- Audit on the owner's request: the timers Worker existed in neither environment; deployed to Acceptance (`f99468fc`) with `SUPABASE_URL`; the owner set the service key on 2026-11-29 and the first tick was read live (`ok`, nothing due). WhatsApp delivery is on in both (read-only); handset delivery not proven.
- Unfinished: owner decisions D5, D9; frontend flag PR; Acceptance retest (another session).

## 2026-11-28 — Owner-requested full worktree checkpoint

- Owner explicitly requested committing all current work in this worktree, including existing auth/settings, engineer, portfolio, showroom, SQL and test changes.
- Saved as a work-in-progress checkpoint, not a production-readiness claim. Earlier unfinished profile work and deferred WhatsApp OTP integration still require review. No deployment or push performed.
- Validation limited to changed-file credential-pattern screening and Git whitespace checks. No full test suite or browser tests run for this checkpoint.

## 2026-11-28 — Remove username from engineer account UI

- User requested removing username throughout the account. Removed the remaining username editor from engineer settings; completion and profile no longer render a username field. Display name stays editable.
- Retained stored public slugs and route resolution so existing shared portfolio links continue to work. This is a presentation change, not deletion of identity data or onboarding infrastructure.
- Validation: focused ESLint on settings; no browser tests, per user preference. Other unfinished profile changes remain outside this change.

## 2026-10-29 — Contact WhatsApp verification explicitly deferred

- Owner approved deferring the WhatsApp OTP integration while the shared integration is being prepared.
- Deployment handoff: [engineer contact WhatsApp handoff](./engineer-contact-whatsapp-handoff.md). Reuse the other accounts' canonical verification flow and enforce disclosure only to signed-in parties after work starts.
- This documentation change does not implement OTP or contact disclosure. New numbers must not be considered verified merely because they were saved.
- Existing profile-completion revisions in the working tree remain unfinished, including completion calculation, cover/media and availability changes. They are outside this documentation-only commit.
- Validation: documentation diff and referenced-path checks only; no browser tests or deployment.
## 2026-10-29 — Engineer location, coverage and initial-step correction

- Completion initializes its selected step from server searchParams; portaled location/availability fields stay hidden until placed in their correct sections, preventing first-load misplaced fields.
- Matched installer ProfileSelect and coverage controls from fetched origin/main: full Egypt catalog, custom city entry and additional governorate chips. Removed embedded travel-distance UI while preserving stored travel/remote data. Coverage uses existing owner-scoped service-area action.
- Professional saves invalidate the home layout. Profile reads real location, named coverage, tools and availability; removed sample fallbacks from editable biography/details.
- Engineer semantic palette now mirrors installer palette, including portaled menus; completion retains cream sections. Coverage thumb has contrasting primary ink and sand off-track.
- Checks: typecheck and focused lint passed before the last small portal/thumb changes; 17 focused tests passed; editor's 12 tests passed again after hiding unplaced portals. Local browser save confirmed Cairo/Nasr City and header update; reload retained expertise step. Additional Giza save was initiated, but not subsequently verified after user requested manual-only page testing.
- User preference: do not perform page-experience/browser tests. Provide concise manual steps and await their report. Keep code checks narrow. No production deployment.

## 2026-10-29 — Engineer profile editor refinement

- Reused installer-style service menus and experience stepper; removed the duplicate activity selector.
- Base governorate/city render in Basic information; availability renders in Work availability, with “On demand / حسب الطلب”. A coverage switch uses the existing travel-distance field (off = 0, on = configurable distance); remote-consultation data is preserved.
- Professional sections share one draft/save payload across mounted step slots. Dirty professional and identity edits expose save notices; failure does not clear dirty state. Step selection persists in the URL without a refresh per click.
- Cream palette also follows portaled menus. The approved navigator structure is preserved. Public portfolio reuses LandingHeader with landing-target links; account settings label shortened.
- Validation: typecheck and focused ESLint passed; 14 editor/navigation tests passed after updating the status-message assertion for the new experience output. Browser confirmed current step after reload and dirty-save notice. No production deployment or migration.


## 2026-10-28 — Engineer profile completion

Reference correction: embedded services, tools and languages now use rectangular
multi-choice disclosures; availability uses icon cards. Inputs, biography and
listbox triggers share the cream canvas. The approved progress navigator stays
unchanged. Focused save-payload test passed (one test, nine skipped), ESLint passed,
and the live browser confirmed the updated controls and backgrounds.

Follow-up: unified engineer edit links and legacy edit route with the completion
workspace. Preserved the owner-approved progress navigator; restyled only the
inner form canvas to the installer reference. Focused ESLint passed; browser
confirmed the legacy URL redirects and the new layout renders. No broad test run.

- **Request:** reuse the installer's full completion experience for engineers.
- **Delivered:** guarded `/home/profile/complete`, four sections with existing
  identity, professional, availability and portfolio editors; saved-data progress,
  in-place professional save, retained inputs across steps, home/profile entry links.
- **Boundary:** no schema, hosted data, verification or public-sharing changes.
  Username still edits in settings; each form has its own save operation.
- **Owner refinement:** architecture/civil single selection, six multi-select
  services, and AutoCAD/3ds Max multi-select tools in the existing supplemental
  skills array. Shared onboarding catalog updated. One targeted save-payload
  test passed for this refinement; no repeated broad suite.
- **Validation:** 12 focused component tests pass. Browser checked Arabic and
  English desktop, selected-only sections, mobile English dark; corrected narrow
  mobile hero and contrasting text. Typecheck and focused lint run before finish.
- **Deferred:** full-stack release verification and production deployment remain
  subject to the existing visual/PR review. Concurrent auth/settings work preserved.

## 2026-10-25 — Engineer RFQ reference redesign

- **Purpose / scope:** document the owner-reference RFQ page only. Compact
  architectural hero, four benefits, numbered product/location/notes/images
  sections, live Arabic right-side summary mirrored in English, mobile stacking
  and real showroom selection reuse the existing composer. Engineer palette
  unchanged; concurrent shared-shell/auth/settings edits are outside this work.
- **Behavior / boundaries:** labelled four-requirement examples use the existing
  local-app plus loopback-Supabase gate; production remains empty unless a real
  product or draft supplies input. Save draft → review → explicit publish and
  private saved-item image handling remain intact. JPEG/PNG/WebP only, two per
  item, 5 MB each; no PDF or upload before the first save.
- **Evidence:** `.impeccable/review/request-desktop.png`,
  `.impeccable/review/request-mobile-top.png` and
  `.impeccable/review/request-mobile-fields.png` are the desktop and corrected
  mobile viewport captures. Earlier malformed long mobile capture is excluded.
- **Validation:** TypeScript, focused ESLint and six composer tests pass. Reviewer scored corrected mobile evidence and saved-draft upload guidance resolved. English desktop and dark theme also checked in browser; Arabic/light restored. Summary-to-field focus verified in browser; mobile document width380 within viewport390. Documenter wrote scoped docs before hitting its usage limit; parent reviewed and finished the documentation.
- **Runtime / release:** local dev session `58754`, port `3350`, as reported by
  parent. No hosted data/schema, deployment or PR changes; no commit in this pass.
- **Related files:** `DESIGN.md`, `UI-UX/UI_UX_SYSTEM_GUIDE.md`,
  `design/COMPONENT_INVENTORY.md`, `design/CHANGELOG.md`,
  `docs/product/engineer-account.md`; implementation is
  `frontend/src/features/engineer/request-composer.tsx`, its CSS and
  `frontend/src/app/home/engineer/requests/new/page.tsx`.

## 2026-10-24 — Public portfolio fidelity, actual tabs and readable links

User rejected the sparse initial result, approved clearly labelled local sample content, then requested isolated tab panels and account-type/username URLs. Rebuilt the public portfolio around the supplied light/dark references, generated service photography, preserved production public projections, and added a four-condition local fixture guard. No real account fields were changed. Contact/sample favorite actions are illustrative; no messages or quotes are sent.

Implemented `/p/{persona}/{username}` for already-published professional personas; UUID links redirect after a publication-guarded lookup, wrong persona and unavailable handles return not found. New additive migration 20261024100000 applied only to dedicated local `supabase_db_aladdin_engineer`; 13 new rollback pgTAP assertions pass plus 40 existing public-profile assertions. No hosted schema/data change, push, merge or deployment.

Validation: TypeScript and focused ESLint pass; 39 component/query/media/fixture tests pass. Browser verified canonical URL, selected-only Projects/Services/Contact panels, local contact dialog naming and no-send wording, Arabic light/dark desktop, mobile rail and compact action row. Reviewer passed the public-portfolio revision and route boundary scope, not the entire application. Desktop screenshots at D:/projects/portfolio-revision-light.png and dark.png; mobile and final action-row proof saved separately. Concurrent auth/settings changes remain untouched.

Remaining: production profile-directed messaging/quote integration, hosted migration rollout and PR review. Profiles without a username retain their legacy link until an owner supplies one; consumers and business-only accounts are not newly made public.

## 2026-10-22 — Profile portrait and verification revision

Engineer settings reference composition added at `/home/settings`, scoped to
engineers. Reuses identity save actions, availability, language/theme and sign-out.
Unsupported security/preferences/destructive operations are labelled unavailable.
Browser checked light/dark and 390px; restored light/default viewport. TypeScript,
focused lint and 14 existing personal settings tests passed. Static reviewer
findings on sign-out scope copy and phone recovery links corrected.

Runtime recovery: reproduced the public profile's worker exception in the
browser, confirmed a reload still failed, and restarted only this project's
port-3350 Next.js process. Direct load and navigation via "View public profile"
then both rendered successfully. No code/data changes. Screenshot evidence:
`D:/projects/engineer-public-profile-recovered.png`. Worker exit root cause was
not established; recovery verified in the live browser.

Follow-up: replaced profile anchor navigation with accessible tabs that render
only the selected section. Overview retains about/status/statistics/services;
projects, showrooms, craftspeople, teams and reviews each have their own panel.
TypeScript and focused lint pass; added interaction and RTL keyboard tests.

Owner follow-up: English now mirrors Arabic, placing the portrait on the left
and actions on the right. Scoped LTR CSS overrides preserve Arabic placement.

Moved the profile portrait/identity to the right and actions to the left across
locales. Verified accounts now show a blue filled check seal beside the name and
in the verification panel; other account statuses remain unchanged. Owner
explicitly requested blue as a palette exception. Browser visual check remains
outstanding due to the previously reported browser access restriction.

## 2026-10-21 — Reference-led engineer profile page

Implemented the supplied profile composition at `/home/profile`: architecture
cover, overlapping portrait, section navigation and paired about/status,
projects/services, showrooms/craftspeople, teams/reviews sections. Reuses the
existing account reads and editor/collection routes. Local-only illustrative
content fills empty sections; its notice includes fictional profile details and
portraits. Actual name, verification and quick statistics remain factual.

Validation: TypeScript and focused ESLint pass. Static independent review found
identity direction, contradictory sample counts and incomplete sample disclosure;
all three were addressed. Browser access was previously security-blocked; visual
desktop/mobile matching remains unverified. No hosted data or schema changes.
Existing unrelated shell edits preserved. Full-stack phase remains paused.

## 2026-10-20 — Apply owner homepage review

**Second visual revision:** Owner explicitly authorized relaxing prior layout
constraints except palette and requested populated data. Added guarded local
sample cards (four showrooms, four projects, four professionals), two fictional
ImageGen contact sheets, left sidebar, sidebar CTA, denser hero/cards and removal
of stacked bottom paddings across the engineer shell. Samples are not inserted
into any database and are not displayed with hosted Supabase. Favorite toggles
on those samples are temporary UI state.

**Independent review:** Confirmed local/loopback guard and correct personal
header routes. Fixed its two findings: misleading missing-location header and
unconditional LTR reversal. Original showroom defaults preserved. Full-stack
integration remains paused; no production deployment or migration application.

**Validation:** Typecheck exited 0 after fixes; lint exited 0 with seven
pre-existing warnings. Browser confirmed populated Arabic homepage and compact
page ending, with expanded and collapsed sidebar states. Screenshot saved
outside the repository as `D:/projects/engineer-home-reference-review.png`.
Mobile viewport and English/dark screenshots have not been captured; no claim
of complete cross-device release validation.

**Request:** Match the supplied Aladdin composition, put the profile completion
strip at the top using the Wellfound reference, remove product and guidance
sections, and use the showroom search header.

**Implementation:** Reused ShowroomTopbar with optional personal destinations
and a real personal search slot. Built a compact segmented completion strip,
account card inside the architectural hero, five shortcuts, and reordered
discovery sections. Removed the unused dashboard catalog fetch. Generated a
decorative living-room hero with ImageGen; WebP is 260 KB and provenance is
stored alongside it. No fabricated people, reviews or showroom photos.

**Scope:** Frontend only; full-stack phase remains paused. Arabic desktop browser
inspection confirmed the new hierarchy and removed sections. Shared showroom
defaults remain unchanged. Typecheck/lint results recorded after completion.

## 2026-10-20 — Resume engineer account audit and frontend phase

**Purpose / decision:** Recover work after a session limit. The owner requested
frontend completion and review before resuming full-stack integration. Preserve
the existing branch, production paths, and isolated runtime.

**Scope:** Dashboard, profile, quotation composer/list/detail, showroom/product/
professional discovery, inspiration, private team lists and saved records.
Four-colour semantic theme follows the supplied Arabic references. Current pass
adds category/status navigation, contextual empty states, profile team summaries,
architectural request banner and wrapping/scroll fixes.

**Earlier validation recovered:** Typecheck passed; lint had zero errors and
seven existing warnings; 45 focused unit/component tests passed; engineer pgTAP
and the existing 188 shared purchase-request assertions passed locally. Local
browser saved a draft successfully. No hosted database or deployment change.

**Consequences / unfinished work:** Full-stack work is paused, not complete.
Responsive/English/dark visual checks, production build, final schema replay and
end-to-end response flow remain before a production-ready PR. Missing real
photos/reviews are represented honestly rather than fabricated. This checkpoint
must not be described as release-ready.

**Related:** [Feature scope](../product/engineer-account.md),
[runtime](RUNTIME_STATE.md). Subsequent validation is recorded below before commit.

**Resumed validation:** `pnpm --filter @aladdin/frontend typecheck` exited 0;
`lint` exited 0 with the same seven existing warnings. Five focused Vitest files
passed (45 tests). Image layout warnings in the DOM-only composer test are not
visual browser assertions. Browser inspected Arabic dashboard, profile, saved
product filter and new request composer on port 3350. No mobile viewport or
English/dark parity claim is made by this checkpoint.

## 2026-11-26 - Backup console controls, phase 1 of 4: Production switch, schedule save without password, paged history (not applied or deployed)

- Scope: branch `feat/backup-console-controls`. Migration `20261129130001` (expand only; first numbered `20261126130001`, renumbered on 2026-11-29 after `main` gained newer migrations): `admin_backup_runs` (20 per page, kind and status filters), `admin_backup_set_production`, `admin_backup_save_schedule`; the older functions are unchanged, so the deployed console keeps working until the new one ships. Frontend: a Production On/Off switch that asks only when turning off; schedule saving without password, phrase or reason, asking first only when it would stop or pause something; history read one page at a time, no longer reconciling GitHub on page load.
- Owner decisions (2026-11-26): backup settings are controlled from the Admin console; the Production switch needs no password, phrase or reason; secrets, keys, storage, retention and file selection stay outside the console. Starting a run by hand still asks for the password and reason.
- Validation: pgTAP 410 62/62 and 124 93/93; vitest `features/admin`, `server`, `lib/i18n` 2089 passed with one image-processing timeout that passed on rerun; tsc and eslint (0 errors). Browser on an isolated local stack bound as Production: switch on, off, cancel; schedule save, stop question and confirm; history page 2, failed filter, out-of-range page; Arabic desktop and English mobile (one truncated title found and fixed). That pass used a temporary, uncommitted change to the local-environment guard in `loadBackupStatus`, which accepts only Acceptance when run locally.
- Not done: not applied or deployed anywhere hosted. The GitHub variable `PRODUCTION_BACKUP_ENABLED` is still a second Production switch until phase 3. Notifications (phase 2), the on-time scheduler (phase 3) and activation (phase 4) are not started.

## 2026-11-26 - pgTAP 100 compares its grant list in a guaranteed order (test only)

- Scope: branch `fix/rls-test-aggregate-order-20261126`. `100_client_role_privileges_test.sql` assertion 3 used `string_agg(..., ',' order by 1)`; inside an aggregate `1` is a constant, so the order followed the catalog scan. It failed once in CI on a branch that changes no SQL, with the two expected grants reversed. It now sorts by schema, table and privilege.
- Validation: the old clause keeps input order for either input on local Postgres; the fixed file 6/6 inside a rolled-back transaction.
- Not changed: `tests/a2/phone_identity_a2_local.test.mjs` has the same clause in a local-only script where the list is only printed.

## 2026-11-25 - Marketplace plan PR 15: returns and exchanges (draft PR, not applied anywhere hosted)

- Scope: branch `feat/mkt-returns-exchanges-20261124`. Migrations `20261125130001` (tables, permission `marketplace_returns.review`), `150002` (rules, RPCs, seeds, media hooks), `150003` (patches PR 12's order document `return_window` / `returns` keys and wraps `app.marketplace_order_extra_actions` at apply time). Permission contract `supabase/permissions/20261125130003.json` (46 new functions).
- Rules: 14-day general and 30-day defect windows in Africa/Cairo calendar days, 48 h for visible transit damage, one active return per order, made-to-order lines accept defect claims only, photos only in private R2 (`returns/<order>/<evidence>`), 72 h seller timer (reminders, then the admin queue; never auto-approved), refunds recorded by the showroom and confirmed by the buyer (no money moves in code), exchange = same product or same price (ASSUMED).
- Security fix (automated review): the admin decision note is internal. It is never copied into the public decision message, the event log or notifications; the seller document shows an internal note only for the seller's own decisions.
- Frontend: `features/marketplace-returns/*` (contract, copy, actions, list and detail views), buyer `/market/returns[/id]` (behind the ordering flag), showroom `/showroom/marketplace/returns[/id]`, admin `/admin/marketplace/returns[/id]`, server actions, database.types entries for the 23 new RPCs.
- Validation: pgTAP 390 = 237/237 on a local isolated Postgres, concurrency script PASS (3 races), vitest 117 in the touched folders, eslint clean on new files, tsc clean except the pre-existing `postgres` module error in `edge/media-worker`.
- Not done: buyer request wizard with evidence upload UI (actions exist), seller settings page, non-returnable toggle on the product edit page, navigation entries, product page disclosure badge (PR 12 exposes `non_returnable` only in quote and order), browser run, clean replay of all migrations, CI permission gate.

## 2026-11-28 - UI fixes from the signed-in Acceptance browser check (frontend only, nothing deployed)
- A product that is free to ship only above an order value no longer says "free" before a place is chosen.
- Seller product list shows the currency once; the returns toggle sits above Save; "1 product" in English.
- Owner correction: sign-in and sign-up in the public headers are for guests only. A signed-in caller sees "My account" on `/` and `/market`, plus "My orders" while ordering is on.
- Not checked in a browser. Test files: vitest on the marketplace, landing, seller, returns and i18n folders.

## 2026-11-26 - Admin backups console: what the owner sees now matches what ran (draft PR, not deployed)

- Scope: branch `fix/admin-backups-console-20261126`, frontend only, no migration. History link derived from the configured repository (the background reporter stores no URL); history and tiles show the claim time instead of the later verification time; checks that took no backup are hidden behind a toggle; the system reason is translated; the schedule tile shows frequency and time; the weekday shows only for weekly; saving no longer clears a running pause; password managers get their own login field; Production activation is a closed section at the bottom; includes the #242 fix (form keyed on the settings version).
- Found on Production (read-only): every "skipped" row is a later check that found the day's backup complete; two scheduled runs on 2026-11-24 failed at "Claim run" and have no ledger row, most likely because a stuck `running` row held the one-pending slot.
- Validation: vitest 91 passed (backups, server/backups, i18n), typecheck clean, eslint 0 errors on the changed files.
- Not verified: no browser run; hosted untouched. The console also shows hand-started GitHub runs correctly; labelling new ones as manual comes with the database change in the stacked backup PR (aladdin#279).

## 2026-11-26 - Backup ledger and freshness follow what really happens (draft PR, nothing applied or synced)

- Scope: branch `fix/backups-ledger-freshness-20261126`, on top of `fix/backups-service-20261126`. Migration `20261126120001` (expand only): a run pending for more than 6 h is closed as `failed` / `stale_unverified` before the next claim or console request, so it cannot hold the one-pending slot; a later verified result replaces that mark; a run started by hand on GitHub is recorded as manual. `freshness.yml` now takes what it watches and the age limit (daily 26 h, weekly 194 h) from the Admin console through `backup-control-<label>`; `plan.sh freshness` is removed.
- Owner request (2026-11-26): backup settings are controlled from the Admin console, and run history must match what ran.
- Validation: pgTAP 124 on a local stack inside a rolled-back transaction 93/93 (6 failed before the migration); runtime-schedule 15 tests and workflow isolation pass (both failed first).
- Not done: not applied to Acceptance or Production (needs a gate plan and the owner's GO); kit not synced to `aladdin-backups`; no hosted run of the new freshness workflow. Existing ledger rows keep their old labels.

## 2026-11-26 - Backup runner: the Admin console is the one switch for the monthly restore test (draft PR, not synced)

- Scope: branch `fix/backups-service-20261126`. `plan.sh restore` no longer needs the GitHub variable `PRODUCTION_RESTORE_SCHEDULE_ENABLED`; a scheduled restore still needs `PRODUCTION_BACKUP_ENABLED=true` and the console setting that `restore-control` reads (the restore job waits for it). The ledger report now carries the GitHub event, for a later database change that labels hand-started runs.
- Owner request (2026-11-26): backup settings are controlled from the Admin console.
- Validation: report-run tests OK; workflow isolation checks pass; plan tests have no new failure (18 Cairo-time cases fail on this Windows shell, which has no time zone data, on main too).
- Not done: the kit is not synced to `aladdin-backups`, so nothing changes until the owner approves the sync. Still open: labelling hand-started runs, expiring a stuck pending run, freshness alarm following the console schedule.

## 2026-11-24 - Marketplace plan PR 14: order timers, notifications, payment complaints (code, not applied anywhere hosted)

- Scope: branch `worktree-agent-a8d32205ec1779177`, PR 12's branch merged in (never edited). Migrations `20261125120001` (complaints tables + permission `marketplace_payment_complaints.review`), `20261125120002` (timer runner `public.marketplace_timers_run`, service_role only; 4 templates; return-timer hook no-op for PR 15), `20261125120003` (complaint file + 4 admin RPCs, hook bodies for PR 12's complaint hooks, 2 templates), contract `supabase/permissions/20261125120003.json`, pgTAP `360`, `marketplace_timers_concurrency_test.sh`, Worker `edge/marketplace-timers-worker` (cron every 5 min, NOT deployed, no secret set), `scripts/marketplace-timers.mjs` (manual runner, dry run by default), admin pages `/admin/marketplace/payment-complaints`, `FileComplaint` slot for PR 13, i18n en/ar.
- Security fixes: open or under_review complaint pauses the receipt timer (ASSUMED pending owner); paused timers excluded from the due query (no starvation); complaint refused after the receipt deadline.
- Validation: pgTAP 360 135/135; PR 12 pgTAP 300 215/215 on top; two-session concurrency script passes; Worker tests 11/11 + tsc; script tests 7/7; vitest complaints feature 14 plus i18n/permissions/admin tests; tsc and eslint clean for my files (only the pre-existing `edge/media-worker` postgres error); migration-policy clean. Browser check on a local isolated stack: queue, detail, take, decide (payment_valid) all worked; stack and dev server stopped, no data left.
- Not verified: anything hosted; receipt image preview with real bytes; permission snapshot must be regenerated on the merged tree after PR 12 merges; PR 12's 9 templates lack i18n labels (test `notification-template-labels` fails until PR 12 adds them).
- Owner decisions (ASSUMED): complaint pause; decision outcomes; one complaint per dispute episode; reminder cadence aligned to original schedule; stock alerts stay with PR 7's trigger; Worker deploy approval (question 11); Worker secrets SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set by the owner.

## 2026-11-25 - Marketplace plan PR 13: order pages for buyers and sellers (draft PR, not applied anywhere hosted)

- Scope: branch `feat/mkt-order-pages-20261124`, stacked on PR 12 (#267). Migrations `20261125110001` (order invoices, an ORDER invoice, not a tax invoice), `130002` (v2 reads: buyer list/detail with search, period and group filters; seller tabbed list/detail; waybill; shipment correction; reason presets read), `130003` (invoice inside the order document). pgTAP `330_marketplace_order_pages_test.sql` 130/130; PR 12 test 300 still 216/216 on the merged schema. Permission snapshot `supabase/permissions/20261125110003.json` (only the 13 new functions differ).
- Frontend: `features/marketplace-orders/*` (buyer list and detail: progress bar, ETA, tracking, timeline, reorder, cancel before preparation, resubmit receipt, invoice; seller tabs, start preparing, cancel with preset reasons, shipment details, receipt review with the not-received action, waybill and invoice print views), `server/queries/marketplace-orders-v2.ts`, `server/actions/marketplace-order-pages.ts` (calls PR 12 RPCs only). Thank-you page switched to the v2 read. Signed-in header shows My orders and My account. `order-slots.tsx` holds the `file_complaint` slot that PR 14 fills with its FileComplaint component.
- Validation: vitest full run 453 files / 5431 tests pass; eslint 0 errors; tsc clean except the existing `edge/media-worker` `postgres` import; browser check on an isolated local stack for buyer list, buyer detail and the signed-in header.
- Unfinished: seller pages and print views not clicked through in a browser; CI permission gate not run; owner-open questions use the contract defaults (ASSUMED pending owner confirmation); re-merge main after PR 12 lands.

## 2026-11-24 - Marketplace plan PR 12: new checkout and order model (draft PR #267, not applied anywhere hosted)

- Scope: branch `feat/mkt-checkout-order-model-20261124`, stacked on PR 10 (#258) and PR 11 (#257). Migration `20261125100001_marketplace_checkout_order_model.sql` (names per the order-model contract, PR #260): checkout sessions, `marketplace_checkout_prepare` / `_confirm` (idempotent, repriced, row-locked stock), receipt bound to the checkout session before confirm, the single state machine `app.marketplace_order_apply` + guard trigger (v2 orders only move through it), stock PENDING on arrival and deducted at `mark_ready`, cancellations, shipments, timers table (runner is PR 14), nine notification templates, preset seeds, hooks for PR 14/15. Expand/contract: nothing dropped; legacy orders keep `source = 'legacy'` and the legacy RPCs.
- Security fixes (automated review): buyer receipts carry NO organization in the media metadata (no cross-tenant media rate/quota charge to the showroom), `organization_media_resolve` tolerates a null organization for marketplace receipts, and the order-manager read branch requires a live showroom organization. pgTAP D9b/D9c, I10a-d.
- Frontend: `features/marketplace-checkout/*` (checkout page, thank-you page at `/market/checkout/confirmed/[orderId]`), `server/actions/marketplace-checkout.ts`; seller view has no confirm for v2 orders; the old live checkout page and `placeCheckoutAction` are removed. Behind `NEXT_PUBLIC_MARKETPLACE_ORDERING`.
- Validation: pgTAP 300 = 216 ok, plus 130/131/240/260 and 125/141/144/163 (counts updated for the new RPC, templates and presets) on a scratch replay of main + #258 + #257 + this migration; concurrency script `supabase/tests/marketplace_checkout_concurrency_test.sh` PASS (last unit, same-key replay, cleans up); vitest and eslint on the touched areas; tsc clean except the existing `edge/media-worker` `postgres` import. Permission contract `supabase/permissions/20261125100001.json` built from the scratch DB inventory (main contract + PR 10 + PR 12 delta), NOT from a clean RC2 replay.
- Unfinished: no browser run of the checkout flow; the CI permission gate has not run; the thank-you page reads the legacy buyer getter until PR 13; re-merge origin/main after #258 and #257 land.

## 2026-11-24 - Marketplace plan PR 11: cart and sign-in (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-cart-signin-20261124` off `origin/main` (2ee54124). One migration `20261125090002_marketplace_account_cart.sql` (+ permission contract `supabase/permissions/20261125090002.json`), pgTAP `260_marketplace_account_cart_test.sql`, frontend, tests. No checkout / order creation (that is PR 12). Nothing applied to Acceptance or Production; the migration was only run inside rolled-back transactions on the local isolated stack.
- Database: `marketplace_cart_items` (buyer + variant + quantity 1..9999, at most 50 lines; NO price, stock or fee; RLS owner-only SELECT, no client write grant) and `marketplace_cart_merges` (ledger, RPC-only). RPCs (authenticated only, SECURITY DEFINER): `marketplace_cart_get`, `marketplace_cart_merge(key, lines)` (guest cart joins the account cart exactly once per key, quantities add and are capped, dead / unknown / own-showroom lines skipped and counted, closed Marketplace refused), `marketplace_cart_replace(lines)` (the browser mirror; a NEW line must be on sale, an existing line that sold out stays so the page can mark it; own-showroom line refused), `marketplace_cart_own_sellers` (slugs of the showrooms the viewer works for, to hide the button). Own-showroom rule: BEFORE triggers on `marketplace_cart_items` AND `marketplace_orders` (so today's `marketplace_checkout_place` and PR 12's checkout v2 are covered without redefining them); "belongs" = active membership of the showroom, any role.
- Frontend: `/market` layout provides the viewer (opaque account tag + own showrooms) and runs `account-cart.ts` (merge once with a stored merge key, mirror pushes after local changes, pull on visit, previous person's cart dropped on sign-out or account change); `CartSignInModal` (links to the existing `/auth/sign-in` and `/auth/sign-up` with `next=/market/cart`, no credentials form of its own, CAPTCHA/ADR-0025 untouched; `/market/cart` added to the sign-in return allow-list); cart page: sold-out or withdrawn lines are marked and BLOCK the next step (`blockingLines`), guest button opens the sign-in dialog, signed-in button is a disabled stub until PR 12; add-to-cart hidden on a viewer's own showroom's products (card, landing cards, product page). Flag: `isMarketplaceOrderingEnabled()` (exact string "true", default off, same text as PR #252) gates the `/market` cart and checkout routes, the layout provider and the sync action; reconcile with #252 on merge (same function, `.env.example` line; the card / product-page buttons are touched by both).
- Validation: pgTAP 260 51/51 (with 130 91/91 and 131 63/63 unchanged) on `supabase_db_aladdin_mktvideo` (main 20261123160002) + this migration inside one rolled-back transaction; permission contract: 9 new functions from that inventory, the 952 existing entries carried over unchanged. Vitest: marketplace/live 11 files 73 tests (new: account-cart 8, own-showroom 3, cart page 3 replaced/added, cart-math 1), server action 4, auth next 3; typecheck clean apart from the pre-existing `edge/media-worker` missing `postgres` module.
- Not verified: the UI in a browser (no persistent local database holds this migration; hosted untouched), a clean replay of all migrations, `migration-permission-gate.mjs` in the RC2 containers, sign-up then return to the cart after OTP, two-device conflicts (last writer wins), concurrent merges (primary key + ledger only reasoned about).
- Owner decisions: (1) sign-in "modal" sends to the existing auth routes rather than embedding the form (embedding Turnstile/OTP flows in a dialog was judged a CAPTCHA risk); (2) own-showroom = any active member of the showroom; (3) signed-in cart is last-writer-wins across devices; (4) the cart ends at a disabled "continue to checkout" until PR 12.

## 2026-11-24 - Marketplace plan PR 10: saved addresses and verified recipient mobile (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-addresses-phone-20261124` off `origin/main`. Migration `20261125090001_marketplace_buyer_addresses.sql` (tables `marketplace_buyer_addresses`, append-only `marketplace_buyer_address_events`; six authenticated-only RPCs; owner-only RLS, no client write grant, cap 10, idempotent on a client id), contract `supabase/permissions/20261125090001.json`, pgTAP `240_marketplace_buyer_addresses_test.sql` (45/45, run inside a rolled-back transaction on the local `marketview` stack), page `/settings/addresses`, `features/marketplace-addresses`, `lib/env/maps.ts`, i18n `buyerAddresses` (en/ar), design and Google budget guidance in `docs/security/MARKETPLACE_ADDRESSES_PHONE.md`.
- Phone: reuses the existing authority; "verified" is derived live from `profiles.phone_verified_at` for the account phone. No second code table or sender. A recipient number other than the account's own is stored but never ready (new decision, see doc).
- Maps: provider seam; `none` (catalogue search + manual entry + optional coordinates) works today; Google adapter written but NOT verified against the live service (no key).
- Unfinished: contract not regenerated from a clean replay (local stack was behind main; entries computed in a rolled-back transaction, the CI gate decides); no browser run against a signed-in session; checkout (PR 12) will consume `marketplace_buyer_checkout_readiness`.
## 2026-11-24 - Marketplace plan PR 11: cart and sign-in (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-cart-signin-20261124` off `origin/main` (2ee54124). One migration `20261125090002_marketplace_account_cart.sql` (+ permission contract `supabase/permissions/20261125090002.json`), pgTAP `260_marketplace_account_cart_test.sql`, frontend, tests. No checkout / order creation (that is PR 12). Nothing applied to Acceptance or Production; the migration was only run inside rolled-back transactions on the local isolated stack.
- Database: `marketplace_cart_items` (buyer + variant + quantity 1..9999, at most 50 lines; NO price, stock or fee; RLS owner-only SELECT, no client write grant) and `marketplace_cart_merges` (ledger, RPC-only). RPCs (authenticated only, SECURITY DEFINER): `marketplace_cart_get`, `marketplace_cart_merge(key, lines)` (guest cart joins the account cart exactly once per key, quantities add and are capped, dead / unknown / own-showroom lines skipped and counted, closed Marketplace refused), `marketplace_cart_replace(lines)` (the browser mirror; a NEW line must be on sale, an existing line that sold out stays so the page can mark it; own-showroom line refused), `marketplace_cart_own_sellers` (slugs of the showrooms the viewer works for, to hide the button). Own-showroom rule: BEFORE triggers on `marketplace_cart_items` AND `marketplace_orders` (so today's `marketplace_checkout_place` and PR 12's checkout v2 are covered without redefining them); "belongs" = active membership of the showroom, any role.
- Frontend: `/market` layout provides the viewer (opaque account tag + own showrooms) and runs `account-cart.ts` (merge once with a stored merge key, mirror pushes after local changes, pull on visit, previous person's cart dropped on sign-out or account change); `CartSignInModal` (links to the existing `/auth/sign-in` and `/auth/sign-up` with `next=/market/cart`, no credentials form of its own, CAPTCHA/ADR-0025 untouched; `/market/cart` added to the sign-in return allow-list); cart page: sold-out or withdrawn lines are marked and BLOCK the next step (`blockingLines`), guest button opens the sign-in dialog, signed-in button is a disabled stub until PR 12; add-to-cart hidden on a viewer's own showroom's products (card, landing cards, product page). Flag: `isMarketplaceOrderingEnabled()` (exact string "true", default off, same text as PR #252) gates the `/market` cart and checkout routes, the layout provider and the sync action; reconcile with #252 on merge (same function, `.env.example` line; the card / product-page buttons are touched by both).
- Validation: pgTAP 260 51/51 (with 130 91/91 and 131 63/63 unchanged) on `supabase_db_aladdin_mktvideo` (main 20261123160002) + this migration inside one rolled-back transaction; permission contract: 9 new functions from that inventory, the 952 existing entries carried over unchanged. Vitest: marketplace/live 11 files 73 tests (new: account-cart 8, own-showroom 3, cart page 3 replaced/added, cart-math 1), server action 4, auth next 3; typecheck clean apart from the pre-existing `edge/media-worker` missing `postgres` module.
- Not verified: the UI in a browser (no persistent local database holds this migration; hosted untouched), a clean replay of all migrations, `migration-permission-gate.mjs` in the RC2 containers, sign-up then return to the cart after OTP, two-device conflicts (last writer wins), concurrent merges (primary key + ledger only reasoned about).
- Owner decisions: (1) sign-in "modal" sends to the existing auth routes rather than embedding the form (embedding Turnstile/OTP flows in a dialog was judged a CAPTCHA risk); (2) own-showroom = any active member of the showroom; (3) signed-in cart is last-writer-wins across devices; (4) the cart ends at a disabled "continue to checkout" until PR 12.


## 2026-11-24 - Marketplace order model contract for PRs 12-15 (docs only)

- Scope: branch `docs/mkt-order-model-contract-20261124` off `origin/main`. One document, `docs/product/marketplace-order-model-contract-20261124.md`, plus the docs index link. No code, no migration, nothing hosted.
- What it fixes: closed owner decisions with walkthrough citations; entity model (reused / altered / new tables, expand-contract, release N+1 drop list); the order state machine (statuses new, preparing, ready, shipped, delivered, cancelled; transitions, actors, stock effects: PENDING at arrival, deducted at mark_ready, released or restocked on cancel; idempotency); every RPC with one owning PR; timers (6 h reminder, 72 h auto-cancel; 24 h reminder, 48 h auto-cancel) run by a service-role RPC plus a Cloudflare cron Worker (existing repo pattern, no pg_cron); notification matrix and template keys; the two grantable admin permissions; migration versions 20261124120001/130001/140001/150001 and pgTAP 300/330/360/390 blocks; frontend route ownership; the flag.
- Decision worth knowing: PR 12 owns ALL state-machine writes (`app.marketplace_order_apply` and `marketplace_seller_order_action`); PR 13 owns reads, invoice, waybill and shipment correction. Shared objects (event-type CHECK, preset actions, media functions) are redefined once by PR 12 and extended through hook functions afterwards.
- Validation: `python scripts/check_doc_links.py` (see PR description for the result).
- Not verified: nothing is implemented; the contract was written from migrations on `main`, PR 10 (#258) and PR 11 (#257) branches as fetched on 2026-11-24. The three product papers it cites are not on `main` yet.
- Owner decisions needed: eleven plain-language questions in section 11 of the contract (each with a recommendation); lawyer review of the Terms remains open.

## 2026-11-24 - Marketplace v2: gated PRODUCTION plan `prod-marketplace-v2` (prepared, NOT applied)

- Scope: branch `feat/production-gate-marketplace-20261124` off `origin/main` (2ee54124). Plan, scripts, tests and runbook `docs/operations/MARKETPLACE_V2_PRODUCTION_PLAN_20261124.md`. No hosted connection, no secret.
- Finding: the brief assumed Production at 207/210, but RUNTIME_STATE records `prod-catchup` already applied (237, 2026-11-23). The plan therefore starts at 237. Re-running `prod-catchup` from current main is impossible (drift check) and unnecessary.
- Changes: `PLANS["prod-marketplace-v2"]` (derived from `marketplace-v2`, target production, freshBackup, fix `marketplace-v2`); `production-apply.sh` / `production-preflight.sh` accept it and run the marketplace-v2 smoke before and after the push; `marketplace-v2-smoke.mjs http` accepts Production only with `SMOKE_TARGET=production` (and `SMOKE_EXPECT_OPEN=false`).
- Validation: `node --test *.test.mjs` in scripts/hosted-db 300 pass; `bash -n` on both production scripts; `drift prod-marketplace-v2` matches; `recovery` with the 210 snapshot is refused.
- Not verified: everything hosted (live 237 state, dry run, ACL inventory, apply end to end); scratch proof not re-run; forward-fix previous definitions not md5-checked against live Production; smoke judge never run on Production data; no >= 237 Production snapshot pinned.
- Owner decisions: Acceptance soak length, snapshot timing, launch posture (switch open vs closed after checks, section 8 of the runbook), frontend 10% -> 100% promotion.

## 2026-11-23 - Marketplace plan PR 9: public catalog and product page v2 (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-public-catalog-20261123` off `origin/main` (170c7747). Browse-only first launch: buyers browse, ordering comes later. One migration `20261123150001_marketplace_public_catalog_v2.sql`, code, tests, permission contract. Nothing applied to Acceptance or Production; applied to the local isolated stack (`supabase_db_aladdin_marketview`) only, together with the PR 5/6/7/8 migrations that are still unmerged drafts (their commits are NOT in this PR).
- MUST MERGE FIRST (documented, enforced by version order): PR 7 #241 (`20261123110001`: Marketplace open/close switch, stock withdrawal) and PR 8 #240 (`20261123120001`: preparation days, per-area duration, next-day, cut-off, free shipping, per-product flag). PR 5 #239 and PR 6 #238 are not read directly (seller visibility still goes through `app.marketplace_seller_is_enabled`, media through `app.marketplace_media_verification_ready`). The migration degrades instead of failing: without PR 7 the Marketplace counts as open (the stock withdrawal is implemented here, independent of PR 7); without PR 8 the delivery terms say `configured = false` (fee and pickup only, no estimate). Detection is run time (`to_regclass`, `pg_attribute` inside plpgsql).
- Database: new `marketplace_public_browse` (card list, filters free shipping / delivery days / buyer place / one seller), `marketplace_public_delivery` (the delivery-details block), `marketplace_public_seller` (storefront header), `marketplace_public_status` (open flag), six internal helpers (no client grant). `marketplace_public_catalog_page` (old 10-argument signature) now delegates to browse; `marketplace_public_facets` and `marketplace_public_product` are redefined with the same signatures and add keys only. PR 7 patches the public functions by text; these three are replaced by definitions that already carry the open gate and the stock withdrawal. Nothing is dropped.
- Rules applied from PR 8's contract: row = area row else governorate row (fee required); estimate = today (Africa/Cairo) + preparation days + duration min..max, calendar days (NO order cut-off: the Marketplace runs 24h, owner decision 2026-11-23); next day arrives tomorrow; free shipping = flagged product OR fee 0 OR unit price >= the row threshold, else the showroom threshold. No place chosen = range over all covered places.
- Frontend: Amazon-sized card (showroom link, blue Official Store mark for business-verified showrooms, price, free-shipping mark, "Arrives in X-Y days", "Only N left" from 3 or fewer, no in-stock label, no sold-by text); filters: free shipping, delivery speed, deliver-to place (the in-stock-only filter is gone; sort/list-grid controls did not exist on the live page); product page: large image with vertical thumbnails, showroom link above the name, Official Store badge, breadcrumb chevron icon, delivery-details block (place picker in the URL, arrival dates, fee, free-shipping reason, faster-delivery disclosure, pickup), "Only N left"; new `/market/sellers/[slug]` storefront; closed state on catalog, product and storefront pages.
- Validation (local stack, all rolled back or committed fixtures only on the isolated stack): pgTAP `220_marketplace_public_catalog_v2_test.sql` 43/43 and `221_marketplace_public_delivery_terms_test.sql` 28/28 (with PR 7 and PR 8 applied; the PR 7 and PR 8 specific assertions skip when those objects are absent); degraded path verified by hand (renamed a PR 8 column inside a rolled-back transaction: no error, `configured: false`). vitest: `src/features/marketplace`, `src/app`, `src/lib/i18n` 361/361; `tsc --noEmit` clean; eslint 0 errors. UI driven in the in-app browser against the local stack (catalog with place, product page, storefront, closed state via the PR 7 switch).
- Not verified: pgTAP 220 and 221 on a stack with main only (no PR 7/8); `migration-permission-gate.mjs` in the RC2 containers (the contract `supabase/permissions/20261123150001.json` was regenerated from a local stack with main plus #240 and #241 applied; regenerate if those change before they land); photos and the product video (no marketplace video exists yet, the gallery handles images only); mobile layout beyond CSS review.
- Owner decisions needed: (1) how a buyer contacts a showroom is not decided, so no phone/WhatsApp/contact element exists on any page; (2) cart buttons that already exist (card and product page, behind the Marketplace preview flag) were left as they are: hide them for the browse-only launch? (3) delivery days are calendar days (Fridays count); (4) a showroom organization without a public slug has no storefront link; (5) the buyer's place lives in the URL only (no cookie yet); (6) the canonical Select renders dark in dark mode inside this fixed-light shell; the picker re-points its tokens locally and the foundation fix is reported, not done.
## 2026-11-23 - Marketplace plan PR 6: product review (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-product-review-20261123` off `main` (5427eedb). One migration (`20261123100001_marketplace_product_review.sql`) with its permission contract, pgTAP `163_marketplace_product_review_test.sql`, frontend, tests. Nothing applied to Acceptance or Production; applied to the local isolated stack only (database `supabase_db_aladdin_marketview`, which already held the earlier PR migrations).
- Owner decisions implemented (walkthrough Part 2): page renamed "Product review" / "مراجعة المنتجات" (route unchanged, `/admin/marketplace/media`); one card per product with all images in a scrollable strip; tick = approve every pending image (each re-validated from current bytes first), cross = reject all pending, or exclude a single image, with an internal reason AND an owner-facing message (admin-managed bilingual preset or custom text); no final rejection (a rejected image can be approved again until the 2-day purge); owner notified in-app on rejection only (active `org.manage` holders; `organization_id` passed to `app.notify_from_template`); media on/off card removed.
- Flag decision: `app.marketplace_media_verification_ready()` now returns true always, so every caller keeps working; the column, `admin_marketplace_media_settings()` and the setter stay for compatibility with the still-promoted application (the setter refuses with `mp:media_verification_mandatory`). A later release removes them (expand-contract; migration policy forbids dropping the RPC in the same release).
- Replacement: new `replaces_image_id` column, seller RPC `marketplace_seller_image_replace_request_upload` (only an approved image; one open replacement per image). Old image stays live while the new one is pending or rejected; on approval the new one takes the old one's order and primary slot and the old one enters the existing removal lifecycle (`deleting`), which central cleanup deletes from R2 and `marketplace_rejected_images_purge` forgets. No second purge mechanism was added.
- Notification writer: no longer changed here. This PR calls PR 5's 9-argument `app.notify_from_template` (per-language variables), so a preset or custom message reaches the owner in his own language. My earlier 7-argument redefinition (x_ar / x_en suffix convention) was removed.
- Presets (reworked 2026-11-23, owner decisions): ONE preset system. This PR's own `marketplace_review_presets` table, its events table, its RPCs and `review-preset-manager.tsx` are gone. Image rejection reasons are PR 5's `marketplace_seller_message_presets` rows with the new action `image_reject` (five seeded, AR+EN), edited on `/admin/notification-templates` under `notification_templates.manage` (Super Admin by default, grantable). Stacked on #239: merge #239 first. The reject RPC now takes an INTERNAL reason (stored on the image and in the append-only moderation event with snapshots of the owner message AR/EN and the preset label, so editing a preset or template later never rewrites a past decision) and a SEPARATE owner message: a preset id, or custom text in two fields (Arabic and English), never one text for both. `admin_marketplace_seller_presets()` and `_preset_save` are re-declared (same signatures) to accept `image_reject`; moderators (`marketplace_media.moderate`) may read the `image_reject` rows.
- Banners: already scoped to demo-data routes on `main` (`preview-shell.tsx`, covered by `preview-shell.test.tsx`); no change needed.
- Existing tests updated because the media switch no longer exists: 122 (J4), 123 (A11, E4, E5, F1, G13), 124 (L1, L4), 125 (A1, A2, I1), 126 (A6, I4), 127 (D5), 128 (A4, D2-D5, F3). Pre-existing local failures unrelated to this work: 122 E3/E4, 123 A10/B4/D2, 128 G1/G9/G10b/G10d/G11 (the local database holds earlier seeded sellers/products).
- Unfinished / needs the owner: the seller product page shows a replacement as a normal pending tile (no "replaces" label for the seller); the old `admin_marketplace_media_reject` RPC is still callable and does not notify (the UI no longer uses it); the permission contract `20261123100001.json` was rebuilt on top of PR 5's contract from a local database inventory (new functions only; owner normalised to postgres), so the CI permission gate must confirm it. Not applied to Acceptance or Production. Stacked on #239: merge #239 first and re-merge it here after any change to it.

## 2026-11-23 - Marketplace plan PR 5 rework: expand/contract, owner re-request after revoke, AR/EN custom message (still not applied anywhere hosted)

- Owner decisions applied to `20261123090001_marketplace_seller_approval_v2.sql` (an unmerged migration, edited in place): (1) nothing is dropped any more: every changed function is a NEW signature next to the old one (`app.notify_from_template` 9 args, `app.marketplace_seller_transition` 7 args, `admin_marketplace_seller_approve|suspend|revoke|reinstate` 5 args, `admin_marketplace_seller_overview_v2()`, `admin_marketplace_seller_history_v2(uuid)`), none with default arguments so an old-argument call stays unambiguous; the V1 functions are dropped in a later release. `node scripts/migration-policy.mjs` passes. (2) A revoked seller can request approval again itself (`marketplace_seller_request_approval`); approval stays admin-only; there is still no withdraw from pending (admin rejects). (3) The custom owner message is two fields, Arabic and English (`p_message_ar`, `p_message_en`; both or neither), stored as `owner_message_ar/en`; the admin form has two boxes. (4) `marketplace_seller_message_presets` is the single preset system (label + text in AR and EN per action; four seeded reject reasons; edit needs `notification_templates.manage`); the internal reason stays in `marketplace_seller_account_events.reason`, independent of any template text.
- The app now calls the 5-argument RPCs with explicit nulls (an omitted key would select the old 2-argument function). `database.types.ts` was edited by hand (only the new shapes are listed, not the old overloads).
- Verified on a throwaway copy of a local stack database: the migration applies, pgTAP 144 passes 67/67, tests 123/125/128/130/141 give the same results with and without it, and the reviewed permission contract matches the database exactly for every seller function and `app.notify_from_template`. Not verified: a clean replay of all migrations; the UI in a browser; Acceptance/Production (nothing applied).

## 2026-11-23 - Marketplace plan PR 5: seller approval v2 (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-seller-approval-v2-20261123` off `main` (5427eedb). One migration (`20261123090001_marketplace_seller_approval_v2.sql`), its permission contract (`supabase/permissions/20261123090001.json`), pgTAP `144_marketplace_seller_approval_v2_test.sql`, frontend and tests. Nothing applied to Acceptance or Production; the migration was applied only inside rolled-back transactions on the local isolated stack (`supabase_db_aladdin_marketview`).
- Owner decisions implemented (Part 1 of the walkthrough): new status `rejected` (reason required, admin can approve it later); revoke is no longer terminal (admin can approve a revoked seller again, reversing the V1 design); the showroom owner (org.manage) requests approval himself via `marketplace_seller_request_approval` (never-enrolled or rejected only; the `requested` event finally has a writer); reason required only for reject, suspend, revoke and reinstate (optional for approve and request); two texts per transition: internal admin reason (admins only) and an owner-facing message from an admin-managed preset list (`marketplace_seller_message_presets`, AR+EN text, edited under `notification_templates.manage`, audited in `marketplace_seller_preset_events`) or custom free text; in-app notification to the OWNER only (members holding org.manage, not every manager) through the six merged templates, one per transition; the "Cancel/Revoke" button is now "Revoke" / "سحب" and the revoked status label "مسحوب"; the admin page is "Marketplace" / "المتجر"; hover on Eligible = No names what is missing (not active, not a showroom, deleted).
- Extended the merged template system: `app.notify_from_template` gained optional `p_vars_ar` / `p_vars_en` (per-language variables, so `{message}` carries the preset text in the reader's own language); `organization_id` is passed (owner-confirmed open item). The old 7-argument signature was dropped; 7-argument calls still resolve.
- Replaced signatures (old ones dropped): `app.marketplace_seller_transition(uuid,text,text,uuid,uuid,text)`, `admin_marketplace_seller_approve|suspend|revoke|reinstate(uuid,text,uuid,text)` (2-argument calls still work through defaults), new `admin_marketplace_seller_reject`, `admin_marketplace_seller_presets`, `admin_marketplace_seller_preset_save`, `marketplace_seller_request_approval`; `admin_marketplace_seller_overview` and `_history` recreated with more columns (deleted organizations that still hold an account stay listed). Members may read only `owner_message_ar/en` of their own account; the internal reason stays closed.
- Frontend: admin `/admin/marketplace` (table with reason/message form, presets, hover reasons), `/admin/notification-templates` gained the preset editor, showroom `/showroom/marketplace` (standing, owner message, request button) and a nav item "Marketplace approval" shown to an owner whose showroom is not an approved seller (`marketplace.request` entitlement); the products page shows the standing panel for pending, suspended, rejected and revoked.
- Tests: see the PR. pgTAP 144 (59), existing 123 adapted (B3, C9, C10 reflect the new rules), 125/128/130/141 unchanged-green apart from failures that already exist on the polluted local database (media flag, extra functions) without this migration.
- Unfinished / needs the owner: a revoked seller cannot ask again (admin decides; say if the owner should be able to); revoke from `pending` is no longer allowed (use reject); whether Administrator may edit presets (currently Super Admin only, like templates); per-language custom messages (custom text is used for both languages); the `scripts/hosted-db/acceptance-gate.mjs` plan for this migration is not written (no hosted apply is authorised). Merge order: the permission contract of a later migration (PR 6, `20261123100001`) must be regenerated on top of this one.

## 2026-11-23 - Marketplace plan PR 8: seller delivery and payment settings (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-delivery-payment-settings-20261123` off `main`. One migration (`20261123120001_marketplace_seller_delivery_payment_settings.sql`), permission contract `supabase/permissions/20261123120001.json`, pgTAP `203_marketplace_seller_delivery_payment_settings_test.sql`, seller pages and tests. Nothing applied to Acceptance or Production.
- Data: `marketplace_seller_delivery_settings` (preparation days 0-30, showroom-wide free-shipping minimum, pickup instructions); new columns on `marketplace_delivery_rates` (duration min/max days, next-day option + fee, per-place free-shipping minimum); `marketplace_free_shipping_products` (a row = the product ships free); `instapay_full_enabled` on the payment settings (`instapay_enabled` stays the InstaPay deposit); append-only `marketplace_seller_settings_events` written by every settings RPC.
- RPCs: new `marketplace_seller_delivery_terms_save`, `_free_shipping_products_get`, `_product_free_shipping_set`, `_commerce_readiness`; `_delivery_get`, `_delivery_areas_save`, `_delivery_prices_save`, `_pickup_set`, `_payment_settings_get/_save` redefined with the same signatures (old result keys kept, new keys added, audited).
- Readiness contract for PR 7: `app.marketplace_seller_commerce_missing(org uuid) returns text[]` (empty = complete; codes `preparation_days_missing`, `delivery_option_missing`, `delivery_area_unpriced`, `delivery_area_duration_missing`, `payment_method_missing`). The publication gate functions were NOT edited.
- Validation: pgTAP 203 46/46; existing marketplace pgTAP 120-131 unchanged (the failures they show on the long-lived local database exist identically without this migration); `125` seller RPC count updated 24 to 28; vitest marketplace-seller, marketplace-orders, i18n 138/138; `tsc --noEmit` clean except the pre-existing `postgres` module error in `edge/media-worker` (junctioned node_modules); eslint 0 errors on touched areas. UI not exercised in a browser.
- Unfinished / needs the owner: PR 9 displays the estimate and free-shipping badge; the checkout (PR 12) must read the new payment methods (there is no order cut-off: the Marketplace runs 24h, owner decision 2026-11-23); the permission contract is built on the 20261122090002 contract and must be rebased onto whichever PR 5/6/7 contracts merge first.

## 2026-11-21 - Marketplace plan PR 4: notification templates (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-notification-templates-20261121` off `main` (82686fe8). One migration (`20261121090003_notification_templates.sql`), code and tests. Nothing applied to Acceptance or Production; applied to the local isolated Supabase stack only.
- Model: `public.notification_templates` (seeded default AR+EN text per key, optional admin edit of all four texts, version, declared `variables`), append-only `notification_template_events` (who, when, old, new, reason). Both tables RLS-on with no grants; access only through `admin_notification_templates`, `admin_notification_template_set`, `admin_notification_template_reset`, `admin_notification_template_events`. New permissions `notification_templates.view` (Administrator and higher) and `notification_templates.manage` (Super Admin), deliberately separate from `marketplace_sellers.manage`.
- Writer: internal `app.notify_from_template(recipient, org, template_key, subject_type, subject_id, deep_link, vars)` renders Arabic and English at write time and stores the snapshot in the new `notifications.content` column, so a later template edit never rewrites history; it goes through `app.notify`, so self-notification suppression is unchanged. Variables are `{name}` (ASCII), plain-text substitution only (control characters stripped, 300-character cap per value); an absent variable renders empty and never fails the business transaction. Unknown template key raises.
- Seeded (6): `marketplace.seller.approved|rejected|suspended|reinstated|revoked` (variables `showroom_name`, `message`) and `marketplace.product.rejected` (`product_name`, `showroom_name`, `message`). `ck_notifications_event_type_known` extended with the same six event types. Owner decision kept: in-app only, to the owner only, no template for product approval.
- Frontend: `/admin/notification-templates` (route rule `notification_templates.view`, editors only with `.manage`), server action, pure helpers `lib/notifications/templates.ts`, notification view model prefers `content[locale]` and degrades to the neutral row when the snapshot is malformed. `TEMPLATE_NOTIFICATION_EVENTS` is kept apart from `KNOWN_NOTIFICATION_EVENTS` (the latter is the set the i18n catalog must have copy for).
- Validation: see the PR for commands and results. pgTAP `141_notification_templates_test.sql` 28/28 and existing notification tests (31, 32, 34, 33, 121, 123) and 85 unchanged-green on the local stack.
- Unfinished / needs the owner: no call site emits these templates yet (PR 5 seller approval and PR 6 product review will call `app.notify_from_template`); the preset reason texts ("presets with owner text") are PR 5 scope; whether Administrator (not only Super Admin) may edit templates is a default the owner can change by role grant.

## 2026-11-21 - Marketplace plan PR 2: site-wide media policy (code, not applied anywhere hosted)

- Scope: branch `feat/mkt-media-policy-20261121` off `main` (727ed433). Code, tests, one migration and ADR-0030 only. Nothing applied to Acceptance or Production; the migration was authored and tested on a throwaway copy of the local Supabase stack's database (dropped afterwards).
- Images: per-file caps 10 MB (image) / 100 MB (video) in `lib/media/upload-limits.ts`; the old 5 MB limit removed from the product, request, portfolio and marketplace namespaces (avatars/organization crops 3 MB, certificates/verification documents 10 MB unchanged). A batch is judged file by file (`partitionUploadBatch`, `uploadMediaBatch`); the seller image panel accepts images and videos dropped together. The browser no longer shrinks site-content photos (`keepOriginal` profiles): an oversize pick is refused, anything else uploads as picked.
- Stored original = re-encoded original (`verifyPendingMedia`): sharp engine converts to sRGB with the profile attached, long edge at most 2560 px, quality 90 (4:4:4 on JPEG), orientation baked, no EXIF/GPS; the Workers engine re-encodes through the Images binding; a pure last-pass stripper (`metadata-strip.ts`) removes EXIF/XMP/IPTC/text chunks and keeps ICC. Fails closed. The receipt (size, sha256) describes the stored bytes; variants thumb/card/full derive from them. Verification documents and certificates stay exactly as uploaded.
- Video worker: constant-quality H.264 (CRF 22 under each rendition's max rate), 30 fps cap, 360/720/1080p HLS, 4 s segments (720p already existed). The original is deleted ONLY after verification (objects at their sizes, playlists, clean decode of a rendition's first segment with expected video/audio codecs, poster); a failed check retries with the original intact, a missing poster keeps the original.
- Migration `20261121090001`: `media_storage_attest` image cap 10 MiB, video 100 MiB trigger on new rows, `marketplace_rejected_images_purge()` (rejected images enter the removal lifecycle after 2 days; row forgotten after confirmed deletion), called by `scripts/media-storage.mjs cleanup --execute`.
- Validation: `tsc --noEmit` clean; vitest (affected areas and full run, see PR); eslint clean on changed areas (4 pre-existing warnings); pgTAP `139_media_policy_caps_and_rejected_purge_test.sql` 17/17 on the scratch database; backend `pytest` (incl. real-ffmpeg tests) and `ruff` in a Linux container; docs link check 0 broken.
- Unfinished / needs the owner: delta E acceptance on real marble/wood/decor samples (the Workers Images binding gives no chroma/ICC control) and throttled-network playback acceptance; avatars and organization images kept at 3 MB; rejected purge only exists for Marketplace images (other namespaces have no moderation state); the portfolio copy `limitsDocuments` still says large photos are shrunk automatically (copy cleanup belongs to PR 3); new-product page queue still takes images only (PR 7).
- Conflicts to expect: PR 1 (R2 only) edits `media.ts`, `media-policy.ts` and `media.test.ts`.

## 2026-11-12 - Account identity Phase 1 final safety review: media forward-fix (v1.7, PR #179 and PR #170)

- Scope: local isolated stack, scripts, tests, docs, CI, read-only hosted aggregates. No merge, hosted write, backup, restore, deploy or migration.
- Designed and tested a media forward-fix (`scripts/hosted-db/forward-fix/media-restore-previous.sql`, sha256 `4f0f4ce33ed49ca85555756ff7186a33da6d3b6cca17f391da9bc4daf735f270`): restores the pre-`20261110090001` trigger function, switch and rollback, drops `media_migration_target_key`; **guard** refuses once a switched object holds an ids-only key (the previous rollback cannot undo such a row). Local proof on an isolated 207-migration stack (CLI 2.110.0, own ports): media migration rewrites no row (digests), catalog diff = exactly 4 functions, forward-fix returns the fingerprint to the pre-media state exactly, grants 754 then 753/753, definitions md5-equal (and equal to hosted Acceptance's today), pgTAP 126 31 assertions, 167 offline tests. Not proven: live hosted media rows beyond structure and aggregates (18 rows, ledger empty), `db push` path for the fix, concurrency.
- Correction: earlier entries and docs said function-only migrations "cannot lose or alter data" / "no behaviour change". Precisely: they rewrite no stored row (media proven by digests) but they change runtime behaviour (M1's three functions; the media trigger function and switch/rollback semantics). Docs fixed (runbook section 3, P1-EVIDENCE 8.2 row, master plan v1.7, RUNTIME_STATE).
- Gate (PR #179): both forward-fixes pinned; `media` no longer needs `--backup-label`; the pinned snapshot is accepted only as an optional historical reference. Fresh restore-tested backup stays mandatory before M2, M3, Auth cleanup, audit redaction, Track C media copy, Production.
- Merge triggers of #170/#179: only `ci.yml` runs on `main` (dry-run); no workflow runs `supabase db push`; neither PR matches a deploy path filter or adds a migration. Owner dashboard checks (Supabase GitHub integration, Cloudflare Pages Git) stay OPEN.
- CI infrastructure: #179 failed across reruns because apt could not resolve the Ubuntu mirror (playwright --with-deps, ffmpeg, age); fixed in `ci.yml` by pinning (ubuntu-24.04, Playwright image digest, ffmpeg image digest, age via go install), no test weakened; final head `27f6c38c7e44227e3bda04100325c85d6aa1efca`, 7 of 7 checks pass incl. pgTAP 126 (P1-EVIDENCE 8.6).
- Next: owner decision to mark #179/#170 ready and merge (after the dashboard checks), then read-only preflight `media`, GO-M, merge #171, preflight `m1`, GO-M1.

## 2026-11-11 - Account identity Phase 1 backup evidence reconciliation (v1.6, docs + scripts, PR #170 and PR #179)

- Scope: read-only hosted verification, local script and documentation changes, CI. No merge, hosted write, backup, restore, deploy or migration.
- Corrected: the newest restore-verified Acceptance snapshot is `aladdin-acceptance-20261108T094450Z` (backup run 42468447400 PASS, restore run 42469078723 PASS; 167 tables, 2584 rows, 203 migrations, 9 R2 files, sha256 `ea38cefd53f67b2bdd1e18027173e3e3faccdff37cd4812c0a7797172583d67d`). Earlier entries named `...T060819Z` and credited it with run 42469078723; both wrong. Superseded.
- Verified read-only: the snapshot objects exist (`.tar.age` 6,063,850 bytes = backup log, plus manifest, media inventory and a weekly copy); the bucket has no lock rule; the snapshot is a historical reference, not a current recovery point (203 vs 207 migrations; writes until 2026-11-10 14:13Z not covered; restore into 207 schema untested). `app.backup_environment` has 1 row, initialized 2026-11-11 12:29:19Z (audit `backup.environment_initialized`); `backup_runs` 0; schedules off; scheduled "success" runs are plan-only.
- Decision applied (owner instruction): the function-only M1 needs no redundant fresh backup; recovery is the tested forward-fix. Scripts (PR #179 `9ba06a57`): `acceptance-gate.mjs` pins the forward-fix sha256 and `RESTORE_VERIFIED_SNAPSHOTS`; `acceptance-apply.sh --plan m1` needs no `--backup-label`; `media` and `media+m1` require the pinned snapshot label; history, permission, fingerprint, catalog-diff gates unchanged. 159 offline tests pass (8 new). Fresh restore-tested backup stays mandatory before M2, M3, Auth metadata cleanup, audit-log redaction, Production.
- Docs: master plan v1.6, RUNTIME_STATE, P1-EVIDENCE 8.2 and 8.3, P1-ACCEPTANCE-RUNBOOK sections 0, 3, 4, 6, 10, old dry-run runbook references, README. Link check: 0 broken of 1664.
- Recommended sequence (each an owner approval): merge #179 and #170; read-only preflight `media`; GO-M apply `media` (207 to 208) before #171 merges; merge #171; preflight `m1`; GO-M1 apply `m1` (208 to 209); then #173, deploy, smoke.
- Open: legal sign-off (age attestation), Auth `identity_data` copies, audit-log redaction execution, M2/M3, #128/#129 HOLD, dashboard integration checks (Supabase GitHub, Cloudflare Pages Git), media forward-fix untested.

## 2026-11-11 - Account identity Phase 1 Acceptance preflight (v1.5, docs + scripts, PR #170 and draft PR #179)

- Scope: read-only hosted reads and local work only. Acceptance `nxossqhdfltcqdwvbewi` re-read: **207 applied, latest `20261107090006`, no gaps**; the only repo migration not applied is `20261110090001` (media ids-only keys); M1 `20261110090002` (#171) is next. Production list the same. Hosted Acceptance catalog (12 fingerprint sections) and function permissions (753, one aggregate hash) are identical to a clean local replay of the 207 migrations.
- Local dry run (pinned CLI 2.110.0, isolated stack, no prune): M1 as the only extra migration changes exactly `my_registration_state`, `app.profile_completion`, `admin_users_directory` and nothing else; grants unchanged; pgTAP 125 + 8 modified tests PASS (439 tests, seeds loaded). Forward-fix SQL restoring the previous definitions proven. The media migration changes exactly its four media functions.
- Scripts re-pinned in draft PR #179 (plans `media`, `m1`, `media+m1`, catalog fingerprint/diff; 151 offline tests pass). Never run against a hosted project with a write.
- Found: the only restore-verified Acceptance snapshot (2026-11-08) predates the 2026-11-07 migrations (stale); backup schedules are off; the Admin console path is not initialized. Supabase has no branches; no Workers Builds git triggers on four Workers; Vercel team has no projects.
- Docs: new `P1-ACCEPTANCE-RUNBOOK.md`, master plan v1.5 (3.12), P1-EVIDENCE section 8, README. Owner decision D1 (media first vs both) flagged. No hosted write, deploy, merge, dispatch or secret; no checkbox ticked.
- Next: owner GO for a fresh Acceptance backup plus restore test (the first hosted action), decision D1, then the apply steps in the runbook.

## 2026-11-11 - Account identity Phase 1 release-candidate docs (v1.4, docs only, PR #170)

- Scope: documentation only. Merged `origin/main` `66a0f0ab` into the #170 branch (clean). Master plan v1.4: combined release PR strategy (#173 contains every commit of #171 and #172, verified with `git rev-list`; #172 superseded and never merged alone; #171 first as the DB-only step, then #173, then close #172, owner actions not executed), verified merge/deploy triggers, release order per environment, gates (a)-(g) all OPEN, new 3.11 Acceptance checklist (all unticked, authorization marked). Updated P1-EVIDENCE section 7 (per exact SHA), P1-PR-CONFLICT-MATRIX, README index, RUNTIME_STATE.
- Verified from the repository: no workflow in `.github/workflows` runs `db push`, `migration up` or a production deploy on push to `main`; `cloudflare-production.yml` is `workflow_dispatch` only, `main` only, environment-gated. `git merge-tree` of #173 against `main` is conflict-free. #173 vs `main`: 109 files, +28983/-2013, of which +27279 is `supabase/permissions/20261110090002.json`; the only migration is `20261110090002`.
- **Unverified / open:** Cloudflare dashboard Git builds, Supabase GitHub integration/branching and Vercel linkage (not visible from the repo; owner checks). The hosted-db scripts still pin the 2026-11-08 state (203 applied) and must be re-pinned before M1. Nothing merged, applied or deployed.

## 2026-11-11 - Account identity Phase 1 PR-0 sync with new main and the PR stack (docs only, PR #170)

- Scope: documentation only. Merged `main` `d95bb416`; M1 renamed to `20261110090002` (main took `20261110090001` for media ids-only keys; M2/M3 labels unchanged). Added master plan 3.10 (stack #171 -> #172 -> #173, merge order, M1-before-app and old-app-gone-before-M3 rules, CI-trigger caveats: no `pull_request` CI on a PR conflicting with `main`, workflows only for base `main` or `integration/**`) and gates (a)-(e) recorded as OPEN and not executed. Evidence table with SHAs in P1-EVIDENCE section 7. No hosted action, no merge, no checkbox newly ticked.
- Verification: `python scripts/check_doc_links.py` and the other `docs` job steps run locally (see the PR).

## 2026-11-10 - Account identity Phase 1 PR-0 follow-up (W2): sync with PR-1, local proofs, findings (docs only, draft PR #170)

- Scope: documentation and local experiments only. Synced the migration design, impact inventory and master plan (now v1.2) with the real M1 (PR #171, `20261110090002`: function revisions only; `pending_registrations`, `pending_registration_save/consume` and `admin_user_detail` untouched; M2/M3 deferrals stated). Recorded #128/#129 as HOLD with the relabel rule (`>= 20261112...`). Added [P1-AUDIT-LOG-REDACTION-DESIGN.md](account-identity/P1-AUDIT-LOG-REDACTION-DESIGN.md) with draft SQL, pgTAP-style tests and a harness under `account-identity/drafts/` (outside `supabase/migrations`), [P1-AUTH-METADATA-SCRUB.md](account-identity/P1-AUTH-METADATA-SCRUB.md), [P1-COMPAT-MATRIX.md](account-identity/P1-COMPAT-MATRIX.md), [P1-EVIDENCE.md](account-identity/P1-EVIDENCE.md). Age attestation is worded as a PROPOSED INTERIM requirement pending legal approval everywhere.
- Evidence (local stack only; no hosted resource touched, no SQL write to `auth.*`, throwaway users deleted): audit redaction proof 39 of 39 pass; pgTAP 125 pre-M1 8 fail by design, post-M1 56 of 56; Auth experiments E1-E10; the 13 local permission-gate deviations reproduced on `main` and explained as a CLI 3.0.0 / image 17.11 artifact (the repo-pinned CLI 2.110.0 passes `753` locally and in CI run `42848064753`).
- Findings: (1) `updateUserById` removes `birth_date` from `raw_user_meta_data` but nothing supported removes it from `auth.identities.identity_data` (created by public email `signUp` `options.data`): owner decision. (2) M3 as designed would leave `admin_user_detail`, `admin_users_directory`, `pending_registration_save` reading dropped columns (PL/pgSQL does not block the drop): design corrected. (3) NEW app on a pre-M1 database loops users without a username: M1 must precede the app release. (4) An age-attestation stored as a consent needs an enum migration (`consent_type` is `{terms, privacy, pilot}`). (5) 13 functions keep `service_role` EXECUTE from newer image defaults (local only; observation).
- Validation: `python scripts/check_doc_links.py`, tracked-file, `.pen` and conflict-marker checks (the CI `docs` job) run locally; results in the PR.
- **Unfinished / unverified:** nothing applied or deployed; every hosted figure is the 2026-11-10 subagent-reported read-only audit; owner decisions pending (audit_log execution per environment, `identity_data`, age attestation and its storage, #128/#129 hold, `DROP INDEX CONCURRENTLY`); hosted GoTrue behaviour assumed to match local v2.197.0 (inferred from matching counts); M2/M3 SQL not written.

## 2026-11-10 - Account identity Phase 1 PR-0: master plan v1.1, impact inventory, migration design, PR matrix (docs only, draft PR)

- Scope: documentation only. Added [master plan v1.1](../architecture/ACCOUNT_IDENTITY_LIFECYCLE_MASTER_PLAN.md) (decisions D-18..D-23, corrected 2026-11-10 baseline, stranding / audit_log / age-gate findings, open-PR matrix, M1-M3 plan, risks, blockers; no checkbox ticked), [account-identity/](account-identity/README.md) with the impact inventory, migration design and PR conflict matrix.
- Facts come from read-only subagent audits of `main` `1b00ff4` and the hosted Production and Acceptance projects (both 207 migrations ending `20261107090006`); this session touched no hosted resource, ran no SQL, changed no code or migration, deployed and merged nothing.
- Follow-ups not done here: `CLAUDE.md` lines 46-47 and `PRODUCT.md` 65-66 change with the app work; ADR-0025/0026, DECISION_LOG and frontend/admin docs get annotations then.
- Validation: `python scripts/check_doc_links.py`, tracked-file, `.pen` and conflict-marker checks (the CI `docs` job steps) run locally; results in the PR description.
- **Unfinished / unverified:** audit findings are subagent-reported and need reviewer verification; owner decisions pending (audit_log redaction, #128/#129 fate and relabel, legal sign-off on age attestation, `identities.identity_data` cleanup); PR-1 (M1) and PR-2..PR-5 not started.

## 2026-11-05 — Showroom social and website links in business onboarding (draft PR)

- Scope: owner-approved design [showroom-social-links-onboarding.md](../frontend/showroom-social-links-onboarding.md). A showroom needs at least one valid Facebook, Instagram, TikTok or website link to leave step 1 of `/onboarding/business`; existing showrooms are not blocked and get one profile-completion item. Branch `feat/showroom-social-links-20261105`, not pushed, no PR, nothing applied to Acceptance or Production.
- Database: migrations `20261107090001` (columns, `app.social_link_valid`, `business_draft_save_v3` / `business_draft_submit_v3`) and `20261107090002` (`organization_social_links_set`, audit action `organization.social_links_changed` with a count only, profile-completion item, admin detail). Expand-only; v2 RPCs untouched.
- Frontend: validator `lib/onboarding/social-links.ts`, links card in step 1, server action, Settings edit, completion item, admin display with an "unverified" label (website label now translated).
- Decisions and deviations (also in the design doc): the validator is executable by `authenticated` only because CHECK constraints run as the writing role; v3 save replaces all four links so every client save sends all four; a showroom cannot clear its last link in Settings; choosing the type after step 1 sends the person back to step 1; Facebook `profile.php?id=` loses its id (no query rule); deploy migrations before the frontend; rollback = revert the frontend, the migrations may stay.
- Defect found by the browser journey and fixed: collapsed link panels used `hidden` plus Tailwind `flex`, so the inputs were visible while collapsed (jsdom cannot see it). Fixed with a `hidden` class, covered by a class assertion and the journey.
- Older E2E specs `showroom-auth` and `account-workspace-model` gained one link step (a showroom now needs one). `business-registration-mandatory` showroom cases use a helper that never filled the showroom phone and activity, so they were already stale before this change; not touched.
- Validation (Windows, local only): `tsc --noEmit` clean; ESLint on the 29 changed files 0 errors and 1 existing warning (`isWithinDescriptionLimit` unused import, also on main); full ESLint 0 errors / 59 warnings; full Vitest 4462 passed, 4 failed, 38 skipped, the 4 being the known Windows items (`redis-guards` x2 path separators; `public-image-variants` and `image-processing` timeouts under load, both pass alone, 21/21); `next build --webpack` passed; pgTAP on a private stack (`aladdin_sociallinks`, fresh `db reset`) 145 files / 6499 tests PASS; migration policy PASS (29/29 script tests); permission gate logic via the module exports on that container: 695 exact contracts PASS and both migrations atomic; business-phone parity 0 mismatches; Playwright `showroom-social-links.spec.ts` 6 passed (desktop and mobile) against the private local stack (Cloudflare Turnstile test keys).
- Fix wave after the whole-branch review (same branch, local): links are now stored and copied for a showroom only (`business_draft_save_v3` stores NULL links for another type, `business_draft_submit_v3` copies only for a showroom, the server action ignores them and the wizard sends blanks); `organization_links` is flagged while ANY managed showroom has no link (mirrors the address rule); a partial invalid link while typing is no longer an assertive alert (after a blocked Next it still is); Arabic uses one phrase for social media and the Settings hint reads "Keep at least one link." Re-run: pgTAP 145 files / 6513 tests PASS, migration policy PASS, permission contracts 695 exact PASS (migrations edited in place, contract JSON unaffected), touched Vitest folders 1146 passed, tsc clean, ESLint 0 errors.
- **Unfinished:** draft PR opened 2026-11-07 (owner approved push); owner approval still needed before any hosted apply. Migrations were renumbered to `20261107090001` and `20261107090002` because `20261105090001` is already used by the Admin staff invitations migration on the PR #137 branch; the permission contract files follow the same versions, and whichever branch merges second must rebase its contract chain. Follow-up for a separate issue: `service_role` cannot UPDATE `business_creation_drafts` because the existing check `business_draft_contact_shape` calls `app.business_address_word_count` without an execute grant (pre-existing).

## 2026-11-05 — Persistent Showroom shell (sidebar no longer reloads between /showroom and /b2b)

- Owner report: choosing a sidebar item reloaded the whole shell, and a link low in the list sent the sidebar back to the top. Owner asked for the sidebar to stay fixed and only the body to change, for every account if the cause is shared.
- Root cause (read from the code, then confirmed in the production build's layout tree): the Showroom sidebar links into two route trees, `/showroom/*` (`app/showroom/(app)`) and `/b2b/*` (`app/b2b`). Each tree had its own layout drawing the same `ShowroomFrame`. Next keeps a layout mounted only while the segment that owns it stays on screen, so crossing between the trees unmounted the shell and mounted a new one (sidebar scroll lost, header menus remounted, frame queries repeated). Moves inside one tree were never affected.
- Fix ([ADR-0025](../decisions/ADR-0025-persistent-showroom-shell.md)):
  - new `(workspace)` route group (no URL change) holding both trees: `git mv app/b2b app/(workspace)/b2b` and `git mv app/showroom/(app) app/(workspace)/showroom` (79 files, history kept); `app/showroom` keeps only `sign-in`, `sign-up` and its Arabic i18n layout;
  - `(workspace)/layout.tsx` draws the shell once via `ShowroomDealerFrame` for a `showroom_dealer` organization (the one type shown the same shell on both trees); other callers pass through;
  - `(workspace)/b2b/layout.tsx`: dealer now passes through (no second shell); every other org type, the redirects and the account-safe notice are unchanged;
  - `(workspace)/showroom/layout.tsx`: access guard (`requireShowroomContext`); non-dealer types eligible for the suite are still framed here exactly as before;
  - `loadRequestWorkspaceContext` (`server/queries/request-workspace.ts`): request-scoped `React.cache` over the work-context read; used by the `/b2b` layout, the group frame and `requireShowroomContext`, so one request reads membership data once instead of up to three times. Server actions are untouched.
- Other accounts (checked, not changed): Supplier/Manufacturer/Importer/Engineer under `/b2b` (one workspace layout), Installer/Personal under `/home` (one layout) and Admin under `/admin` (one layout) already keep their shell while navigating inside their own tree.
- Tests: new `dealer-frame.test.tsx` (frames a dealer exactly once; never frames other types; no active org passes through; context read once; `/showroom` layout does not nest a second shell for a dealer and still frames the four other eligible types), new `persistent-shell.test.ts` (both trees live in the group and nowhere else; every sidebar destination is served from the group), `b2b/layout.test.tsx` extended (dealer passes through; every other type keeps the workspace shell), `complete-profile-card.test.tsx` taught that a route group adds no URL segment (it looked for `app/b2b/settings`). New Playwright spec `e2e/showroom-persistent-shell.spec.ts` (same `<nav>` element and scroll position across `/showroom` → `/b2b` → `/showroom`).
- Validation (local, Windows): `tsc --noEmit` clean; ESLint clean on every changed file; `next build --webpack` compiled, type-checked and generated all routes with the same URLs (`/showroom/sign-in`, `/showroom/sign-up` still public); the build output shows `/showroom/home` and `/b2b/rfqs` both loaded under `(workspace)/layout`; focused tests 49 files / 712 passed; full Vitest 4356 passed, 5 failed: 1 caused by this move (fixed above), 2 Windows path-separator failures in `redis-guards.test.ts` (`app\api\health` vs `app/api/health`, unrelated, Linux CI unaffected), 2 image-quality tests that hit the 5 s timeout under full-suite load and pass alone (3508 ms / 6138 ms).
- **Unfinished / not verified:** the browser behavior was NOT exercised against a running app (no seeded session available here); the Playwright spec has not been run. Run it, and the manual steps in the PR, before merging. No migration, no hosted change, no deploy.

## 2026-11-02 — B2 preparation: B1 integrated into #127, legacy-table cleanup tracked and CI-guarded, Production release plan and Admin-settings plan (no hosted change)

**Owner decisions applied:** keep the atomic global send budget (conservative accounting) but make it **Admin-configurable without a deploy**; drop the legacy table as a tracked mandatory follow-up, never editing migration history; Production runs `OTP_ENVIRONMENT=production`, `OTP_RECIPIENT_MODE=open`, no allowlist, delivery OFF until the cutover, no Send-SMS-hook secret, isolated D1, token and secrets; #116 is contained but stays open until the final combined PR merges.

**Done:** RF-001 tracked in `docs/operations/RELEASE_FOLLOWUPS.md` with GitHub issue #135, `scripts/release-followups-guard.mjs` (+10 tests, runs in CI `migration-policy`, hard backstop `2026-12-31`), the read-only `supabase/proposals/readiness_check_legacy_phone_challenges.sql` (hosted baseline: Production has no legacy table, Acceptance has it empty with R2 switches OFF), and the proposal header annotated (body untouched). New plans: [Production release plan](../security/WHATSAPP_OTP_PRODUCTION_RELEASE_PLAN.md) (proposed initial budget 150 per 24 h, 70 % / 90 %) and [Admin settings plan](../security/WHATSAPP_OTP_ADMIN_SETTINGS_PLAN.md) (D1-resident settings, signed admin endpoint, existing admin permission and audit infrastructure, one dependent PR). **Validation:** guard tests 10/10, all `scripts/*.test.mjs` pass, inspector test 32/32. The B2 CI results are recorded in the PR. **Unchanged and untouched:** Production, Acceptance, Meta, secrets, main, every existing PR.

## 2026-11-02 — B1 reconciliation (isolated branch, unpushed): #116's newer commits merged into the R2 integration, global send budget ported to the Worker

**Goal:** release blocker B1 from the Production readiness audit. `origin/claude/registration-resume` (#116) had four commits (`e18112c8`, `db4a3b65`, `8142d3ce`, `cd91b834`) that the #127 head did not contain and that conflicted in ten files. Report: [B1 reconciliation report](../security/B1_REGISTRATION_RECONCILIATION_REPORT.md).

**Done (branch `recon/b1-116-into-r2-20261102`, worktree `D:/projects/aladdin-b1-recon`, base `6a0ecd1b`, **not pushed**):** `4ef14522` merge keeping the R2 side of every conflict (the four commits harden the pre-R2 sign-up path that R2 replaced; legacy migration `20261102090001`, its contract, pgTAP, concurrency script and generated types removed; no migration history edited); `c83cd597` ports the one protection with no R2 equivalent, the **global rolling-24h send budget**, to the delivery Worker (`OTP_DAILY_SEND_LIMIT`, one atomic D1 claim statement, fail closed with `503 budget_unconfigured`, `503 budget_exhausted` before Meta, preflight `daily_send_limit`); `800770c2` gives the local rig and the app-to-Worker contract test the now-required setting.

**Validation:** Worker `tsc` clean and `npm test` 73/73 (incl. a real-SQL 12-parallel-claims test); config guard PASS; frontend focused tests 9 files / 108 tests pass; ESLint clean on the changed test; `inspect-auth-security.test.mjs` 32/32. Frontend `tsc` shows one pre-existing unrelated error (`edge/media-worker` cannot find `postgres`; its `node_modules` is not installed in any local worktree). **Not run locally:** pgTAP / RLS replay / RC2 upgrade path, phone E2E and R1 matrix, Worker E2E rig, two local-integration suites, Auth CAPTCHA and Showroom E2E (CI, blocker B2).

**Migration inventory (nothing applied):** 199 repo migrations, identical to the #127 head's set; Production has 193 applied (identical to `main`); outstanding for Production in order: `20261028090001`, `20261028090003`, `20261029090001`, `20261029090002`, `20261030090001`, `20261030090002`.

**Open:** owner decisions on the Production budget value and whether failed Meta calls count; the unused legacy challenge table stays until Phase 4; the Acceptance Worker (`4d41419c`) does not have the budget yet; B2 to B7 unchanged. Production, Acceptance, Meta, secrets and every existing PR untouched.

## 2026-11-02 — WhatsApp OTP Phase C pilot CLOSED on Acceptance: real OTP delivered, end-to-end sign-up verified (Meta code 10 root cause found)

**Goal:** finish the Acceptance pilot (Phase C, PR #127): one real WhatsApp OTP from the Worker, then an end-to-end sign-up; restore everything OFF after each window.

**Result:** **PASS.** Worker send from sender `1458603463983505` (template `aladdin_otp`, `ar`) was accepted by Meta (D1 rows `4a4c8f09`, `12fa1887` = `accepted`) and the owner **confirmed the message arrived on the phone**. In the second run the owner's code was verified: one grant created and consumed, `auth.users` 13 → 14, the pilot profile has `phone_verified_at` set, and the app moved to `/onboarding/business`. Acceptance only; Production, PR merge and Auth providers untouched.

**Root cause of every earlier failure (Meta HTTP 400, code 10):** the System User token lacked the **granular** `whatsapp_business_messaging` permission for the WhatsApp Account that owns the sender. Meta's own message, captured by an owner-run direct terminal send (hidden-prompt script, no Cloudflare): *"(#10) You do not have WhatsApp granular permission for sending messages on behalf of this WhatsApp Business Account"* (fbtrace `A4MC8Ag__rFa_DF-8e2qAuZ`). Granular targets are fixed when a token is generated, so the fix was: assign that WhatsApp Account to the System User with full control, generate a **new** token (`whatsapp_business_messaging` + `whatsapp_business_management`), and replace the `WHATSAPP_ACCESS_TOKEN` Secrets Store secret (same secret id, modified 2026-11-02 13:29Z). Not the cause: display name, PIN, template, recipient, app development mode, Cloudflare, Worker code. Reads (GET sender/template) always succeeded with the same token, which is why they proved nothing about sending.

**Failed attempts, for the support record (all Meta code 10 unless noted):** `POST /messages` 2026-11-01T18:40:01Z sender `…5492` (fbtrace `Aja9vzNUZ_avwl_Y3P7UYBc`); `POST /register` with a `pin` 2026-11-02 ~09:20Z code **100** (`AL38GCHKxtVHiLdO_Gv3gqn`; the MCP register tool then reported `already_registered`, and this account model takes no PIN); `POST /messages` 2026-11-02T11:21:17Z sender `…5492` after phone-number manage rights were added (`A-lmk0XztSRNLb6XzGll9Tv`); `POST /messages` 2026-11-02T12:56Z new sender `…3505`, new token, new template (`Ae10YyJ2u0ic2wC78svijXS`). Four failed D1 rows plus two `accepted`.

**What changed:** (1) Gate 1 diagnostics (`31b1d7ff`, Worker code unchanged since): sanitized failure log line (status, Meta code/subcode, fbtrace) and a bounded 8 KB error-body reader; 67/67 tests. (2) Sender switched from `1415528588305492` (+20 10 37755339) to `1458603463983505` (+20 10 37453532); committed as `bb4cf537` (`wrangler.jsonc`, `scripts/check-preview-config.mjs`, README); config guard PASS, `tsc` clean, 67/67 tests. (3) A new approved `aladdin_otp` (`ar`, AUTHENTICATION, Copy Code, TTL 300 s, id `1156235113510312`) now exists on that sender's Messaging Account; the old sender's template was left untouched. (4) Worker versions: `4d41419c` = sender `…3505`, delivery OFF (**active**); `56a4ffe6` = same, delivery ON (inactive, used only inside the windows); `ee92d71a` = previous OFF build, old sender.

**Method that worked (reusable):** owner-run dead-man (270 s) and window (240 s) controller that flips the Worker version and closes on the first new D1 row; log tail; hidden-prompt direct-send and Secrets-Store scripts so tokens never appear in chat, arguments or logs; isolated nonce-protected `wrangler dev --remote` Worker for read-only token checks. Pitfall: the controller refuses to open a window if the D1 journal has a row outside its baseline, so update the baseline after every attempt.

**Hosted state after the pilot (verified):** Worker `4d41419c` 100%, `WHATSAPP_DELIVERY_ENABLED=false`; DB `false|false|off`, limits `5 / 6 / 60 s`, IP 20, daily 10; frontend `c97050e6` with `PHONE_OTP_DELIVERY=off` and both `PHONE_*_ENABLED=false`; no processes or listeners left. The throwaway Acceptance test account (username `pilotwa1106`, Supplier, phone-verified) **still exists**; deleting it is an owner decision.

**Not verified / open:** Meta delivery receipts (no webhook callback configured, app `Aladdin OTP` unpublished) so "delivered" rests on the owner's confirmation; the approved display name "Aladdin" is still pending activation on the old sender (the new sender shows `name_status=PENDING_REVIEW`); the old sender has not been retried with the new token; PR #127 is unmerged and Production has no WhatsApp OTP; Meta's error message is still not logged by the Worker (a sanitized `error.message` could be added with approval); the docs `WHATSAPP_OTP_ACCEPTANCE_ACTIVATION.md` and Phase C plan still describe the old sender as a dated snapshot.

**Validation:** Worker `npm test` 67/67, `tsc --noEmit` clean, `scripts/check-preview-config.mjs` PASS; hosted state re-read after each window; documentation-link validation not re-run for this docs-only entry.

## 2026-11-01 — WhatsApp OTP Phase C preparation interrupted by an accidental sign-up; restored to OFF (no message)

**Done:** pushed the Phase B docs commit `53525515` to draft PR #127; applied the pilot limits (`1 / 1 / '1 hour'`, originals `5 / 6 / '1 minute'`); owner ran the signed preflight (PASS, delivery OFF); C3 switched the DB and frontend ON with Worker delivery OFF; the owner's accidental *Create Account* at 14:47:04Z produced one `delivery_failed` challenge; all switches restored OFF at 14:50Z.

**Evidence and findings:** see the incident section of the [Phase C plan](../security/WHATSAPP_OTP_PHASE_C_PILOT_PLAN.md#preparation-incident-and-findings--2026-11-01-c4-attempt-no-message-sent) (F1 resend countdown, F2 "code sent" wording, F3 read-only C4). No code changed.

**Hosted state:** Worker unchanged (`6eb9364d`, delivery `false`); no message; Production, Auth providers and `main` untouched; C5 not approved. Earliest repeat of C3/C4: after 15:47:04Z.

## 2026-11-01 — WhatsApp OTP Phase B executed and closed on Acceptance; Phase C prepared (no real message)

**Goal:** execute the approved Phase B (dormant migrations, integrated preview build, one failing-by-design dry run), return to a fully OFF state, and prepare Phase C for separate approval.

**Done:** B0 fresh read-only inspection (197/199, only the two target migrations missing, project identity matched) using the Supabase CLI token read in a child process from Windows Credential Manager (never printed). Owner linked the CLI and ran the dry run and the plain `db push`; 199/199 afterwards, authority objects present, switches `false|false|off`, no change to Auth settings, the 13 disputed function rights, alias census or phone flags, new RPCs `service_role`-only. B4 workflow run 41310152606 on `b29a3169`; B5 seven `PHONE_*` secrets (new HMAC keyring and cookie secret generated and piped without display; signing secret entered by the owner). B6 UI checks by the owner. B7 switches/flags ON, B8 owner sign-up reached the code screen (plus one owner-requested resend): 2 challenges both `delivery_failed`, 0 grants, `auth.users` 13 → 13, D1 journal 0 rows, no message. B9 everything OFF again and verified.

**Evidence:** [Phase B results](../security/WHATSAPP_OTP_PHASE_A_CLOSURE_AND_PHASE_B_PLAN.md#phase-b--actual-results-closed) and [JSON](evidence/whatsapp-otp/phase-b-results-20261101.json).

**Findings:** the Worker has no per-recipient quota (a new `delivery_id` per start/resend); the database limits are the throttle, and the Phase B challenges count toward `signup_phone_hourly` for an hour. Config-limit changes are not written to the audit log (only the three switches are). Phone accounts are alias-domain Auth users; `phone_signup_attach` sets `profiles.phone_verified_at`.

**Not verified / open:** hosted authentication paths were not exercised; the Worker 503 is inferred; app-flag secret values cannot be read back. Phase C is prepared in [WHATSAPP_OTP_PHASE_C_PILOT_PLAN.md](../security/WHATSAPP_OTP_PHASE_C_PILOT_PLAN.md) and not approved.

**Hosted state:** two migrations applied to Acceptance; frontend preview redeployed with secrets; Worker, Production, Auth providers and `main` unchanged; no merge; no real WhatsApp message.

**Validation:** docs-only commit; internal links checked (see commit).

## 2026-11-01 — WhatsApp OTP Phase A closed; Acceptance Phase B prepared (no hosted writes)

**Goal:** close the isolated Acceptance WhatsApp OTP Worker phase with deployment and rollback evidence, then prepare a read-only, approval-ready Phase B for the Acceptance app/database without changing hosted state.

**Phase A evidence:** Worker `aladdin-whatsapp-otp-preview` active version `6eb9364d-aa89-4e30-9005-a516ac0cd29f` (100%), code version `3e02b69b-865f-4eb1-854a-d22f7359a8dd`; the two later versions are secret-only changes. Bindings: `IDEMPOTENCY_DB` → D1 `da65d5e4-8344-4078-9c2d-8a4bb4907f79`; `OTP_SIGNING_SECRET` and `WHATSAPP_ACCESS_TOKEN` → Secrets Store `acfaa67f391e499db6fde398022f50ce`; `OTP_ALLOWED_RECIPIENTS` present. Vars: `OTP_ENVIRONMENT=acceptance`, `OTP_RECIPIENT_MODE=allowlist`, `WHATSAPP_DELIVERY_ENABLED=false`, Graph `v25.0`, template `aladdin_otp`, language `ar`, sender `1415528588305492`. Only trigger is the `workers.dev` URL; `routes: []`; zero routes on the `aladdindecore.com` zone; no custom domain. Signed preflight: `ok:true`, all five bindings/allowlist checks true, `delivery_enabled:false`, `environment:acceptance`, `allowlist_entries:1`. Rollback: `6dffc68b` (previous secret state) or `3e02b69b` (code, then re-apply signing secret and allowlist).

**Read-only Acceptance inspection:** project `nxossqhdfltcqdwvbewi`; 197 applied / 199 repo; latest `20261029090002`; only `20261030090001` and `20261030090002` missing; no applied-not-in-repo; no out-of-order; `plain_push_possible:true`. Auth phone provider OFF, Send SMS hook OFF, before-user-created hook OFF, CAPTCHA ON, Google/Facebook ON. Alias users 0; profiles with phone 4 / verified 0; legacy challenge table approx. 0 rows; authority objects absent. The 13 disputed functions keep `service_role:false`, `anon:false`, `authenticated:true`. The general `permission_diff` shows 108 paired type-qualification renderings, not an EXECUTE delta.

**Local rehearsal:** rebuilt the isolated stack `aladdin_r2acc` to the exact 197-version history, then ran `supabase/tests/r2/acceptance_order_rehearsal.sh`: pre-state matched, plain `db push` (no `--include-all`, no repair) applied exactly the two in order, existing email and phone-alias accounts/passwords/profiles/old history rows unchanged, switches `false|false|off`, alias guard deferred/inert, a new alias sign-up still allowed at `off`, second push up to date. **PASS.**

**Files:** new [Phase A closure and Phase B plan](../security/WHATSAPP_OTP_PHASE_A_CLOSURE_AND_PHASE_B_PLAN.md); updated [activation steps](../security/WHATSAPP_OTP_ACCEPTANCE_ACTIVATION.md), [RUNTIME_STATE](RUNTIME_STATE.md), [implementation log](WHATSAPP_OTP_IMPLEMENTATION_LOG.md); corrected `supabase/tests/r2/acceptance_order_rehearsal.sh` and added the `R2_HOLD_BACK` rehearsal option to `supabase/tests/r2/stack.sh`.

**Hosted state:** no Supabase migration, Auth configuration, frontend deploy, Worker delivery change, WhatsApp message, merge or Production change was made. Phase B is blocked on explicit owner approval; Phase C needs a separate approval for one real message.

**Next:** owner reviews and approves Phase B only, then the sequence in the plan runs with delivery still OFF; Phase C remains separate.

## 2026-10-26 — Owner Sales delegation capabilities (Stage 6 finding, Option A)

## 2026-10-28 — WhatsApp OTP security hardening on Draft PR #114

**Changes:** Added D1 atomic webhook-id claim journal (SHA-256 event hashes only, no OTP or phone storage), no-retry provider semantics, fail-closed DB failure handling and mandatory Acceptance phone allowlist. Added migration SQL and GitHub security test workflow. Kept Meta Token in owner-created Cloudflare Secrets Store and sender ID as non-secret preview var.

**Evidence:** Dedicated `WhatsApp OTP Transport CI` workflow run #2 `40684963776` succeeded for TypeScript and mocked test suite; no live D1/Meta verification performed. Full project CI remains unverified.

**Hosted state:** Acceptance & Production Supabase unchanged; no Send SMS Hook; no Cloudflare D1 provisioned, no Worker deployed; delivery flag stays false; no messages sent in this work session.

**Next gate:** Owner-provisioned isolated Acceptance D1 (no Production), migration applied and bind configured, real D1 replay tests, identity strategy review. Owner approval required for any deployment, Hook activation or live send.


## 2026-10-28 — WhatsApp OTP transport preparation (draft, unmerged)

**Goal:** Prepare Supabase Auth → signed HTTP Hook → isolated Cloudflare transport → Meta WhatsApp without altering existing auth flows or production.

**Read-only inventory:** Verified Production and Acceptance Supabase projects and Cloudflare frontend/backend preview workers. GitHub connected repo `hmohamed080/aladdin`. Current General = Email + Password with Email OTP; installer/showroom Phone + Password uses synthetic alias and Supabase Phone Auth off.

**Changes (feature branch only):** Created `feat/whatsapp-otp-transport-20261028`. Added isolated `edge/whatsapp-otp-worker/` (signature verification, bounded validation, Arabic Meta Copy Code send, delivery OFF) and proposed ADR-0025.

**Validation:** Local Worker prototype `tsc --noEmit` PASS and 7 mock tests PASS; GitHub branch full CI not yet run. No real provider sends during preparation.

**Open gates:** Meta System User credential, verified phone identity/enrollment plan, durable replay/idempotency, QA auth rate limits/CAPTCHA, English template as needed, Preview deployment approval, hosted Hook activation approval. **No Production modifications, no Hook enabled.**


- Finding (Stage 6 Step 2, Acceptance): a showroom owner created by `app.organization_create_owned` holds `org.manage` and the pilot `sales.opportunity.*` keys but not `sales.read/write/assign/manage`, so `membership_set_capabilities` (no-escalation) refuses the Sales Rep and Sales Manager presets (`frontend/src/lib/org/roles.ts`).
- Owner decision 2026-10-26: permanent product fix, no one-off DB grant.
- Migration `20261026090001_owner_sales_delegation_capabilities.sql`:
  - helpers `app.owner_sales_delegation_capabilities()` and `app.owner_sales_delegation_org_types()` (showroom_dealer, supplier, manufacturer, importer; design_office and contractor_company excluded while their accounts are Coming Soon);
  - both live overloads of `app.organization_create_owned` re-created from `pg_get_functiondef` plus one block;
  - DB-owner-only, insert-only, audited `app.owner_sales_delegation_backfill()`, run once with a post-condition.
- Unchanged: `membership_set_capabilities`, `app.membership_grant_sales`, `app.can_manage_sales`, RLS, branch access, the Consumer Coming Soon rule.
- Tests: new `114_owner_sales_delegation_test.sql` (34). `22_business_onboarding_test.sql` owner key count 27 → 31 (intended).
- Validation (isolated local stack `aladdin_stage6`, fresh `db reset`): pgTAP 142 files / 6324 tests PASS; migration policy PASS; migration script tests 29/29; frontend `src/lib/org`, `src/lib/nav`, `src/server/actions`, `src/server/queries` 1104 pass.
- **Unfinished:** not applied to Acceptance or Production; the rollout needs the owner's approval.

## 2026-10-26 — Cloudflare Production config (Phase D, code only)

- Owner GO (2026-10-26 09:52Z) limited to a draft PR from `main` `61c9fd3` fixing the Production config gaps of the 26 Oct runbook. No deploy, secret, DNS, zone or account change was made.
- `frontend/wrangler.jsonc` `production`: `BACKEND` service binding to `aladdin-backend-production` (without it `/api/backend/*` answered 503, `backend-proxy.ts`); `TURNSTILE_ALLOWED_HOSTNAMES` = apex + `www`; `R2_STORAGE_ENABLED`, `R2_PRODUCTION_WRITES_APPROVED`, `REDIS_CACHE_ENABLED` = `"false"` explicitly (first cutover: Supabase Storage, no Redis); `secrets.required` = service-role key, Turnstile secret, grant secret.
- New `frontend/scripts/check-cloudflare-production.mjs` (+ `production-config.test.ts`): checks both production Wrangler envs (no public address, binding, Turnstile pin, flags off, required secrets, no acceptance/preview reference) and, with `--live-values`, refuses any build value that is not the live project (`kkpkgjrweysgvhvkhzun`), a secret key or a Cloudflare test site key.
- New `.github/workflows/cloudflare-production.yml`: `workflow_dispatch` on `main` only, environment `cloudflare-production`, stages `check` → `backend` → `frontend`; uploads only when `CLOUDFLARE_PRODUCTION_ENABLED == 'true'`; no defaults for any value; the frontend stage refuses to run until `aladdin-backend-production` exists; no routes.
- Docs: RUNTIME_STATE, cloudflare-frontend guide, credentials checklist §6, cutover plan stage 8.
- Validation: `tsc --noEmit` clean; `pnpm lint` 0 errors (59 existing warnings); new tests 10/10; production dry-run bundle on Linux with the live URL and a placeholder anon key (nothing uploaded): 5.1 MiB gzip, bindings include `BACKEND (aladdin-backend-production)`; `actionlint` (with shellcheck) clean. The Windows run of `redis-guards.test.ts` fails on path separators only (pre-existing, not touched); CI runs on Linux.
- **Unfinished:** the workflow cannot run before merge (manual workflows run from the default branch), the GitHub environment does not exist yet, and every deploy stage needs its own owner GO.

## 2026-10-25 (run 3 follow-up) — Rehearsal restore now reproduces Production's ACLs exactly

- Owner's Windows run 3 (`--resume-backup`, commit `04234d9`) failed on ACLs only; backup checksums unchanged before and after. Root causes, each confirmed against Production's fingerprint hashes from that run:
  - the local image starts with default privileges for `postgres` in `public` that give anon/authenticated/service_role UPDATE on new sequences; Production lacks them (default_acl 708 vs 643 chars). New `local-default-privileges-reset.sql` clears postgres's non-owner defaults in public/app inside the restore transaction, before `schema.sql`, so the dump's own ALTER DEFAULT PRIVILEGES define them;
  - the same leftover gave `public.job_review_moderations_seq_seq` an explicit ACL, while on Production it is NULL (table_acl 12544 vs 12458); fixed by the same reset;
  - the `04234d9` local-only-role cleanup used blanket `REVOKE ALL ON ALL ...`, which turned NULL ACLs into explicit ones; it now revokes only entries the role actually holds, object by object.
- With both Production traits mirrored, the self-test source matches Production's default_acl (`c864e7c4…`/643) and table_acl (`f4f72287…`/12458) hashes exactly; self-test and `--resume-backup` on its backup both PASS.
- Still open: after the push, `functions` differs from the 191 baseline with the same length (run 2 and run 3). The restore reproduces Production's functions exactly, and the local 165 replay hashes `13671b0c…` vs Production `72375f89…`, so Production carries a function body/flag drift that the 26 migrations do not replace. New `schema-detail.sql` + `local-noseed-detail.txt` (names, hashes, privileges only) make the report name the exact functions and flag CRLF bodies.
- Run 4 on Windows (`1f3638c`): restore **exact** (all 15 categories equal Production). The function drift is CRLF line endings in 9 Production function bodies (app.can_participate, app.conversation_parties, app.mandatory_registration_business_type, public.job_application_reject, job_assignment_cancel, job_assignment_complete, job_progress_add, mark_conversation_read, open_conversation); with CRs removed each equals the baseline, and flags/search_path/ACLs are identical. The rehearsal now accepts exactly that case (CR-only body difference, already present right after the restore, nothing else changed) and still fails on anything else; self-test models one CRLF function and passes, negative tests fail as expected.
- **Unfinished:** owner rerun on Windows (run 5). Optional later cleanup: re-create the 9 functions without CRs on Production in a reviewed migration (owner decision).

## 2026-10-25 (later) — Rehearsal: 6-column migration history, `--resume-backup`, fail-closed backup validation

The owner's Windows run (`10223cc`) passed the Auth/Storage preflight but failed the restore: Production's `supabase_migrations.schema_migrations` has 6 columns (`version`, `statements`, `name`, `created_by`, `idempotency_key`, `rollback`), and the script created only 3. Fixes in `production-rehearsal.sh`:
- **History table:** the local `supabase_migrations` tables are now built from the backup's own COPY column lists. A column with no known type fails closed.
- **`--resume-backup <folder>`:** reuses an earlier backup without any link, password or query. The earlier folder is only read, and results go to a new `-resumed-*` folder.
- **Fail-closed validation before any stack starts:**
  - SHA256SUMS verification and the exact four-file list;
  - the saved checksum copy is identical;
  - every metadata file is present: fingerprints (all categories), row counts, Auth/Storage columns with markers, parameter grants, three version pins and migration history;
  - per-table row counts counted from `data.sql` equal Production's counts;
  - the history in `data.sql` equals `history-production.txt`;
  - `backup-meta.txt` (new; baseline SHA and manifest) is checked when present.
- **Unchanged:** the checksums are re-verified after the rehearsal, the git fetch falls back offline to the pinned commit, and the Git Bash fixes are kept.

Local evidence:
- The self-test with a 6-column source history passes.
- `--resume-backup` on a copy without `backup-meta.txt` passes with no source database running, and the backup files stay byte-identical.
- A tampered copy (edited schema.sql, missing columns file, edited history) fails validation, listing all four problems, before any stack starts.

## 2026-10-25 — Production rehearsal: restore blocked by older local Auth/Storage, fixed by pinning hosted versions

The owner's Windows run of `production-rehearsal.sh` failed during the restore, one Auth/Storage error at a time (first four missing Auth tables, then `auth.one_time_tokens.expires_at` with 61 rows). **Root cause:** `supabase start` used the CLI 2.110.0 default images (gotrue v2.193.0, storage-api v1.66.4, postgres 17.6.1.143). Production runs newer services: Auth has 82 migrations up to `20260831180000`, Storage has 74 migrations up to `revoke-grants-to-unused-operations`, and Postgres is 17.6.1.155. The script stopped the stack from inheriting the `link` version pins when it deleted `supabase/.temp` before starting it.

Complete Production versus old-local diff (read-only Production column inventory):
- **Missing tables:** `auth.mfa_recovery_code_sets`, `auth.mfa_recovery_codes`, `auth.scim_tokens`, `auth.scim_users`.
- **Missing columns:** `auth.one_time_tokens.expires_at`; `storage.buckets.lifecycle_configuration`, `lifecycle_configuration_generation`, `versioning_status`; `storage.objects.archived_at`, `is_delete_marker`, `is_versioned`.
- **No type or nullability differences.** The only local-only tables are `storage.iceberg_*`, which the dump already excludes.

**Fix (no local schema patching):**
- The script copies the `gotrue-version`, `storage-version` and `postgres-version` pins that `supabase link` writes into the throwaway stack before `supabase start`.
- Before restoring anything, it compares every Auth/Storage column (type and nullability), every COPY column in the backup, and the Auth/Storage migration markers against the local stack. Any difference stops the run with one complete report.
- The backup is made read-only after its checksum and re-verified at the end.
- `seed_files` is created only if the backup has it.
- "Rehearsal passed" now means a faithful restore. There is no compatibility mode.

Matching images: gotrue v2.197.0 (Auth migrations end at `20260831180000`); storage-api v1.79.0 to v1.80.2 (Storage ends at `0073-revoke-grants-to-unused-operations`; v1.81.0+ adds `0074`).

**Local evidence (test mode):**
- Source: a pinned stack (gotrue v2.197.0, storage v1.80.2, pg 17.6.1.155) with Production's 165 migrations, 3 users, 9 one-time tokens (all with `expires_at`), sessions, refresh tokens and 3 storage objects.
- **PASS:** Auth/Storage identical (markers 82/74 on both sides), restore exact with every row count equal, 26 applied, schema equals the baseline, backup unchanged.
- **Negative run with the default images:** FAIL before restoring, listing exactly the 4 tables and 7 columns above. Its columns match the read-only Production inventory except the excluded iceberg tables.
- Note: the pinned Postgres image refuses the CLI's local non-SSL connection unless the test URL carries `?sslmode=disable`. This affects test mode only.

## 2026-10-24 — Installer work and Next 16.4.3 rebuilt on the consolidated stack (replaces PR #102)

Branch `claude/project-thread-724t0d` from PR #101 (`506ec9b`, = #97 + privilege fix). PR #102 (`chore/next-16`) was built on `integration/approved-features-20261019`, which forked from an old #97 point: it lacked 34 stack commits, used the retired 2026101x migration versions, edited the already-applied `20261020090001`, and numbered its Installer migrations `20261021090000..09`, colliding with the stack's `20261021090001..15` already on Acceptance. This branch: merges `main` (#96; same conflict resolutions as the integration branch), ports `9cc8eb8`, `5f18086`, `5dc6779` and `ec0b082`, renumbers the Installer migrations to `20261024090002..11`, drops the no-op #96/#88 reconcile migration and the edit to `20261020090001`, and carries the integration's permission contracts under the new versions. The Redis guard test now allows `REDIS_CACHE_ENABLED` only in the workers.dev preview (owner choice 2026-10-24).

Validation (cloud sandbox): typecheck clean; lint 0 errors (58 warnings); Vitest 4,307 passed; permission gate upgrade replay passes every migration through `20261024090011`; fresh `db reset` + 688 exact function contracts; pgTAP 141 files / 6,290 tests pass; installer phone-change and last-owner concurrency proofs pass; migration policy clean against `main`. Not run: Playwright E2E, Cloudflare build.

Hosted: Acceptance `nxossqhdfltcqdwvbewi` got `20261024090001` applied on 2026-10-24 (owner approved). Re-check: fingerprint matches the 181-migration local baseline except the expected `roles` row (`media_edge_worker`); advisors unchanged in kind. **Acceptance GO.** The Installer migrations `20261024090002..11` are not applied anywhere hosted. Production `kkpkgjrweysgvhvkhzun` untouched (165 migrations, latest `20261020090001`).

## 2026-10-24 — Video transcode: originals larger than the Container disk

Branch `claude/cf-video-large-2ibvgs` (local, from `claude/cloudflare-workers-2ibvgs`). This is code and docs only, with nothing deployed. Details: [video-transcode-cloudflare-containers.md](../architecture/video-transcode-cloudflare-containers.md#does-a-long-video-fit).

**Changes in `backend/app/workers/video_transcode.py`:**
- Finished HLS segments are uploaded to the revision prefix while ffmpeg runs, then deleted locally. Playlists are still uploaded last.
- An original larger than the free disk minus 1 GiB is read from R2 through a presigned GET URL for that one object. The URL lives as long as the run's own timeout plus 5 min, at most 7 days. The input allows only `https,tls,tcp` and the forced demuxer, with reconnect flags, and the URL is redacted from logs.
- An original that fits is still read from local disk only.
- The ceiling moves from ≈ 7.5 GB to R2's 5 TiB object limit and a 7-day wall time per job.
- **Bug found and fixed** while testing against SeaweedFS: an expired URL or network error during ffprobe was rejected as `invalid_media`. It is now a retry.

**Validation:**
- `uv run pytest`: 118 passed, 3 skipped (Redis).
- `ruff check` and `ruff format --check` are clean.
- A real ffmpeg transcode over local HTTP Range passed, and so did a real S3 API run on SeaweedFS.

**Unfinished:** real R2 and Container tests, the bookworm image (ffmpeg 5.1), a multi-GB original, and a mid-transcode connection drop.

## 2026-10-22 — Consolidated database baseline, tested backup/restore, Production rehearsal

Branch `claude/project-thread-lz98jd` (from `claude/cloudflare-workers-2ibvgs`, PR #97 head). Details: [database-baseline-2026-10-22.md](database-baseline-2026-10-22.md).

- Main's `20261020090001_registration_data_sync` failed on the PR stack, because `admin_users_account_type` had already rewritten `admin_users_list`. The 15 PR-only migrations moved to `20261021090001`..`15` (order kept) so a fresh replay matches `db push` onto main. Main's file is untouched. `admin_users_account_type` keeps `registered_account`.
- Contracts for main's 3 new functions. The permission gate accepts `CASE ... END`.
- Local: 5,791/5,791 pgTAP (two resets); upgrade gate 17/17 atomic; lint 0 errors; phone parity 0 mismatches; 3 concurrency proofs; fresh and upgrade fingerprints equal.
- Found that a `db dump` restore drops the `storage.objects` policies, the auth trigger and the `media_edge` membership, and widens anon/authenticated grants. Added `scripts/hosted-db/security-tail.sql`. With it, the restore is exact (fingerprint, 145 tables of row counts, 5,791 pgTAP on the restored copy).
- `production-rehearsal.sh` was tested in its local test mode on a Production-like copy. Restore exact, 15 applied, schema equal to the baseline, rows only added where expected.

Unfinished / needs the owner: approval and an owner-run backup for the Acceptance rebuild; the Production rehearsal run (read-only); Hyperdrive and real Cloudflare tests (token and allowed domains still missing). Not touched: any hosted database.

## 2026-10-22 — R2 audit, credentials checklist, DNS export, 15-stage cutover plan

Branch `claude/cf-r2-cutover-2ibvgs` (local, from PR #97). Docs only. Every hosted call was read-only:
- Cloudflare MCP: `r2_buckets_list`, `r2_bucket_get`, `workers_list`, `workers_get_worker`, `hyperdrive_configs_list`;
- Vercel MCP: `get_domain` and `get_records` for team `aladdin8`.

There were no Supabase calls, and no change to Cloudflare, Vercel, GitHub or DNS.

- `docs/operations/r2/`:
  - the bucket audit;
  - CORS (PUT only, private bucket, ETag exposed) for acceptance and production;
  - lifecycle rules: `pending/` deleted after 2 days, multipart aborted after 7 days;
  - the requirement map to code and tests, with what still needs real R2.
- `docs/operations/cloudflare-credentials-checklist.md`: every name per environment, token scopes, setup locations, and what already exists.
- `docs/operations/dns-records-aladdindecore-2026-10-22.md`: 11 records, a BIND snippet, proxying flags.
- `docs/operations/cloudflare-frontend-cutover-plan.md`: rewritten to the owner's 15 stages, each with entry and exit criteria, rollback and approval gate.

Findings:
- **No DMARC record.**
- **CAA lacks `ssl.com`.**
- **The registrar is not Vercel** and was not identified.
- **No Hyperdrive and no media Worker exist.**
- **The public acceptance bucket is unused by code.**
- **FastAPI off Vercel needs an explicit `APP_ENV`**: unset means `local`.
- **R2 bucket settings are not readable through the MCP tools.**

Validation: `python3 scripts/check_doc_links.py`; the JSON files parse.

Unfinished: everything in the plan; it needs the owner's approval stage by stage.

## 2026-10-24 — Installer profile completion: one rule on three surfaces, E2E, local checkpoint

Branch `integration/approved-features-20261019`: HEAD `9cc8eb87` plus one local checkpoint commit. Base `origin/main` is `a9723a01` (fetched 2026-10-24); the branch is 89 commits ahead, 0 behind. **Nothing pushed, no hosted write, no deploy.** The branch's configured upstream is `origin/claude/media-backend-continuation-2ibvgs` (PR #91): never run a bare `git push` from it.

- **Approved Installer profile.** `/home/profile` is the approved "Complete your profile" page on real data (`installer-profile-page.tsx`, `saveInstallerProfileAction`). Migration `20261024090000_installer_profile_completion` redefines `app.profile_completion` so an Installer counts the four shared items (username, photo, phone, confirmed name) plus the five the page asks for: experience, specialties, availability, a primary governorate/city and at least one portfolio project (9 items). Every other persona is unchanged. The dashboard banner, `/home/profile` and `/settings/profile` read the same figure. An Installer's `/home/settings` is the installer settings page and does not show completion.
- **Polish in the same checkpoint.** Sidebar highlight, mobile top bar with bell and avatar, points page rewards, dark-mode Settings, service-area names on the public profile (`/p/<profiles.id>`; the user id deliberately 404s), `showroom-invite.png` height now matches its CSS size, test ids on the banner and the page percent, `.next-perf/` and `.next-review/` ignored by git and ESLint.
- **Removed as temporary:** the `NEXT_LOCAL_DIST_DIR` block in `next.config.ts` and the build-generated edits to `next-env.d.ts` and `tsconfig.json`.

### Verification (all on this working tree)

- typecheck pass; `pnpm lint` 0 errors, 8 warnings; Vitest 336 files, 4,297 passed, 38 skipped, 0 failed. The one timing-sensitive Cloudflare Images test ("steps quality down…", 2.8 s alone, 5 s limit) can time out when the suite runs under heavy load; it passes alone and is unrelated.
- pgTAP: all 140 files, 6,284 tests, on a fresh isolated stack (`supabase start` from a copied `supabase/` with other ports, deleted afterwards). On the long-lived local dev DB 32 files fail only because it holds dev data (74 users), so never use it as the pgTAP result.
- Migration policy (as CI runs it) passes; guard unit tests 29/29; the permission gate's own functions, run read-only against a DB with the new migration, report the 163 reviewed migrations unchanged, atomic form OK and all 688 function contracts exact. No new `supabase/permissions/*.json` is needed.
- E2E, isolated stack, production build of the working tree, desktop: new `installer-profile-completion.spec.ts` passes on desktop and mobile; `profile-completion.spec.ts` 10/12.

### E2E changes (derived, not re-numbered)

- New spec registers a fresh installer by phone, fills `/home/profile` through its real controls, adds a portfolio project and a photo, and after every step compares the banner, the page and the Settings card with a per-item count taken from the raw tables (not from `my_profile_completion()`), including the card's missing list. At 100% the banner and the card are correctly absent.
- `profile-completion.spec.ts`: the generic-card tests now register a **Sales Team** member (card still drawn for non-installers). The 25% / 38% / 50% figures stay because the rule gives Sales 4 shared + headline, years, about and an activity = 8 items (migration `20260924090003` seeds `sales_rep` and `sales_manager`). The two Tradespeople tests now check the approved Installer page. Fixed stale locators: the phone country control is a listbox button (not a `<select>`), and an avatar replacement is a different `?key=` URL on the same `/api/media/avatar` path.
- Still red and untouched by this diff: the two showroom-owner tests (`/b2b/settings` redirects to `/showroom/settings`, which has no `identity-card` or `activity-selector` there).

### Not done / owner decisions

- Hosted DB: this migration and the stack's ~26 unapplied migrations are not applied anywhere hosted. Push, PR and deploy wait for the owner.
- Port to `origin/main` (assessed, not attempted): `main` lacks PR #96's three commits that the stack also lacks, so merging the stack conflicts in four files; migration `20261020090001` differs between `main` and this branch and one copy must win (edits a merged migration). Details in RUNTIME_STATE.md.
- Favicon: none exists (`/favicon.ico` 404 on every page); needs a brand asset, separate change.
- Concurrency, Storage-API and media-exposure scripts were not run: none touches an RPC or table this diff changes.
- Node on this machine was upgraded to 24.22.1 (nvm); the dev server on :3210 still runs on the old process (about 6.7 GB RAM), restart it.

## 2026-10-20 — Cloudflare Workers frontend (ADR-0021), lead

Branch `claude/cloudflare-workers-2ibvgs` (from the video branch, PR #94 head). OpenNext 1.20.12 + wrangler 4.151.2, Next 15.5.28. `pnpm cf:build` (Edge middleware for Workers only), `cloudflare/worker.ts` (`/api/backend` proxy to `BACKEND_ORIGIN`, `/_next/image` cache, HSTS), `wrangler.jsonc` local/preview/production envs, `playwright.workers.config.ts`, CI job `frontend-cloudflare`, manual preview workflow. Merged: Redis REST (`claude/cf-redis-2ibvgs`), image engine seam (`claude/cf-media-runtime-2ibvgs`), perf report (`claude/cf-perf-2ibvgs`, sharp-lazy commit dropped). Fixed: middleware redirects now carry refreshed session cookies; duplicate reads on `/home` and `/showroom/home`. vinext 1.2.1 trialled and rejected for production (beta, Vite).

Unfinished: workers.dev preview and its E2E (needs a Cloudflare token and the migrated acceptance project); Workers Paid approval; DNS move and cutover.

## 2026-10-20 — Workers media runtime: image engine seam (sharp on Node, Images binding on Workers)

Branch `claude/cf-media-runtime-2ibvgs` (from `claude/cloudflare-workers-2ibvgs`). No hosted call. Findings and design: [cloudflare-workers-runtime-notes.md](../architecture/cloudflare-workers-runtime-notes.md).

- Before: in the Workers build, 38 of 163 routes returned 500 at module load because `media.ts` imported sharp statically. Upload finalize was unreachable.
- `server/storage/image-processing/`: one `ImageProcessor` interface. Node uses sharp. Workers uses `env.IMAGES`: container check, `info()`, then one thumb transform as the full decode, reused as the thumb variant (3 transforms per R2 upload). Error 9422 fails the upload, logs `media.images_quota_exceeded` and is counted in `/api/health` `imageMetrics`. The engine is swapped at build time (`ALADDIN_BUILD_TARGET=workers` from `open-next.config.ts`, `next.config.ts` module replacement, separate webpack cache). The CI sharp check now looks at the bundled code only and requires the Images engine.
- Verified: Vitest 4,063 pass / 38 skipped; typecheck clean; lint 0 errors; `scripts/media-storage.test.mjs` 15/15; Node → Workers → Node build sequence (sharp in Node, absent from the Worker); `wrangler deploy --dry-run` bundle clean. On base `82d23c7`, `playwright.workers-media.config.ts` passed 3/3 under `wrangler dev`: large JPEG, EXIF JPEG, video multipart.

Unfinished / needs the owner: E2E not re-run after rebasing onto `bdfab08`, because the local Docker daemon (Supabase, S3 stand-in) went down mid-session. Images plan (Free 5,000/month) and a quota alert. Behaviour only checkable on real Cloudflare (quality, 9422, decoder leniency) is listed in the notes.

## 2026-10-20 — Redis on Cloudflare Workers: Upstash REST transport (ADR-0019 revision)

Branch `claude/cf-redis-2ibvgs` (from `claude/cloudflare-workers-2ibvgs`). `withRedis` callers now use a small command interface with two transports: TCP (`@redis/client`, unchanged for Vercel/Node) and Upstash REST over `fetch` (`REDIS_REST_URL`/`REDIS_REST_TOKEN`; it wins when set). On Workers with only `REDIS_URL`, TCP is refused and Redis counts as unavailable, because in `workerd` a connection reused across requests hangs (`Cannot perform I/O on behalf of a different request`). Evidence and reasoning: ADR-0019 "Workers runtime". The usage clock now starts on first use, because the Workers clock reads 0 during module init.

Validation: `vitest run src/server/cache` 38 pass (24 without `REDIS_TEST_URL`); with `REDIS_TEST_URL` against local Redis (db 0, db 5, and a password-protected instance) all pass; typecheck clean; eslint clean on the touched paths. Real `redis.ts`/`rate-limit.ts` ran in `wrangler dev` against a scratch REST shim.

Not verified: real Upstash from Cloudflare's edge; the full OpenNext app build with Redis enabled.

## 2026-10-20 — Workers (OpenNext) vs Node performance

Branch `claude/cf-perf-2ibvgs` (from `claude/cloudflare-workers-2ibvgs`). Report: `docs/operations/performance-cloudflare-2026-10-20.md`. Same routes, workloads and local Supabase on `wrangler dev` (workerd) and `next start`. Precondition fix `51bf389`: the top-level `sharp` import made every route that imports `server/storage/media.ts` return 500 in workerd. sharp now loads on use. The lead may drop this commit in favour of the Images-binding branch. Results: lab CWV passes on both (Landing LCP regresses on Workers because `/_next/image` is uncached). Server CPU is about the same on both runtimes, and every page, the Server Action, sign-in and refresh use 15–77 ms CPU (over the Workers Free 10 ms limit). The bundle is 5.9 MB gzip (over the Free 3 MB limit), so Workers Paid is required. The isolate live heap is about 96 MB of 128 MB. Workers makes one extra PostgREST request on `/home` and `/showroom/home` (fetch memoization). Hashed `_next/static` is served with `max-age=0`. A middleware redirect drops refreshed cookies (on both runtimes). Vercel is unreachable from the sandbox. Harness: `server-latency.mjs` gained `--cpu-pids`, `--catalog-action`, and the sign-in replay and refresh targets; `run-ab.sh`/`summarize.mjs` gained `A_LABEL`/`B_LABEL`.

Unfinished: none of the fixes listed in the report are implemented. The isolate memory and CPU figures must be confirmed on a real Workers preview.

## 2026-10-19 — Landing mobile LCP under 2.5 s

Branch `claude/landing-lcp-2ibvgs` (from `claude/video-r2-2ibvgs`). It fixes the one failing page in `performance-2026-10-19.md`. Header logo: `sizes="80px"`, no `priority`, lazy (it was fetched at 1920 px, 104 KB, and preloaded). Footer logo: `sizes="80px"` too. Hero image: `fetchPriority="high"` added to `priority`, and `sizes` capped at 2560 px. Mobile still selects the same 1200 w file, so it looks the same. Fonts: preload only the Latin faces of Readex, Archivo and Reem Kufi (≈ 86 KB, down from 160 KB). The Arabic faces and JetBrains Mono load on use. Arabic pages start their two Arabic faces from an inline `document.fonts.load` script in `<head>`. i18n: `context.tsx` (`useI18n`, new `I18nMessagesProvider`) no longer imports a catalog. The catalog-backed `I18nProvider` moved to `lib/i18n/provider.tsx`, and every layout import was updated. `/` and `/preview/landing` send only the `nav` namespace of the current locale. The bilingual catalog chunk (141 KB) is gone from the Landing page. `landing-messages.test.tsx` checks that the slice renders exactly like the full catalog in en and ar.

Mobile median of 5, interleaved, load 1.5–2.3. Landing en: LCP 3028 → 2148 ms. Landing ar: 2824 → 2184 ms. CLS 0 on both. Transfer: 747 → 481 KB. Auth: 1312 → 1080 ms. Home: 1060 → 1076 ms (noise). Not done: AVIF (it would change encoding app-wide). The mobile hero is drawn `object-fit: cover` wider than the viewport, so a fully "correct" `sizes` would pick a much heavier file. `100vw` stays as a weight cap.

## 2026-10-19 — Image uploads: no cap on originals, ceilings on derivatives

Branch `claude/image-uploads-2ibvgs` (from `claude/video-r2-2ibvgs`, to be merged into it). Owner rule: a picked photo is never refused for its size. `lib/media/resize-image.ts` now always prepares the upload to the namespace's unchanged server cap (avatar/organization 3 MiB, portfolio/product/request 5 MiB, certificate image 10 MiB): header read without decoding, reduced-size decode above 24 MP with an orientation check, quality then long-edge steps, alpha kept, typed failure with a translated "could not be prepared on this device" message. Client-side source caps removed (avatar, organization, product pick, request validation, portfolio `MAX_SOURCE_FACTOR`, installer preview). Server caps, SQL and sharp's 25 MP limit unchanged. Documented in `docs/database/professional-asset-storage.md` §16, with the remaining limits (25 MP server decode on the derivative, browser canvas limits, Supabase Free 50 MB on the rollback path, documents 10 MiB).

Not verified: real-browser behaviour on very large photos (unit tests mock canvas and `createImageBitmap`); purchase-request images still have no browser upload UI.

## 2026-10-19 — Redis (PR #92), video on R2 + HLS (video PR), palette (PR #93)

Branches: `claude/redis-cache-2ibvgs` (draft #92, base #91's branch), `claude/video-r2-2ibvgs` (stacked on #92), `claude/brand-palette-2ibvgs` (draft #93, base main). No hosted change, no paid service.

Done:
- **Redis (ADR-0019)**: optional, fail-open; reference vocabularies cached 600 s, per-user rate limits (media upload/read, video parts), Python job locks. Never authorization or bytes. Local benchmark: trades 4.48 → 0.47 ms p50, categories 3.53 → 0.39 ms.
- **Video (ADR-0020)**: migration `20261019150000_media_videos` (pgTAP `103_*` 88 checks), browser → R2 multipart (resume, retry, progress), `backend/app/workers/video_transcode.py` (ffmpeg HLS fMP4 + poster, `--once/--loop/--purge`, `boto3` in the `video-worker` uv group), Worker `/v/` with a Postgres decision per segment, players lazy (poster only until play). Portfolio manager, public profile, product edit and catalog pages wired; all behind `VIDEO_ENABLED=false`.
- **Isolated E2E** (`frontend/playwright.video.config.ts`, SeaweedFS as R2 stand-in, Worker handler on local HTTPS): R2 photo upload/edge retrieval/delete, rollback with R2 off, and video upload/transcode/play/seek/publish/revoke/delete/purge on desktop and mobile. It caught three bugs, fixed: origin check compared against the bind address, `video_upload_begin` needed `p_product_id` sent explicitly, and the public profile crashed because the player used the client i18n hook.
- **Palette**: tokens remapped to #071A2D/#D8C7A6/#F2E9D8/#B96F52 with an AA contrast test; colors.json and DESIGN.md synced.

Validation: Vitest 3,995 pass / 24 skipped; typecheck clean; lint 0 errors; Worker 41; backend pytest 74 (incl. real ffmpeg); pgTAP 128 files / 5,693; permission gate 626 PASS; Playwright video config 5/5 + rollback 1/1.

Unfinished / needs the owner:
- Real R2 untested from here (no network path); run `r2.live.test.ts` against the disposable acceptance buckets after approval.
- Transcode host not chosen (paid; options in ADR-0020). R2 CORS + abort-multipart lifecycle rule, `VIDEO_ROUTES`, `VIDEO_ALLOWED_ORIGINS`, migration — all need approval.
- Managed Redis not created (Upstash Free recommended in ADR-0019).
- The test browser cannot decode H.264, so in-browser playback was verified with VP9 (`--test-codec`, local only); check H.264 playback in Chrome/Safari on a preview.

## 2026-10-19 — Redis: Upstash readiness, fail-safe rate limits, usage monitoring (ADR-0019 Revision 2)

Branch `claude/redis-cache-2ibvgs` (draft PR #92). No hosted call: Upstash is unreachable from the sandbox; everything was tested against local Redis 7.0 and a local TLS proxy.

Done:
- **Upstash-ready client** (`frontend/src/server/cache/redis.ts`): RESP2 with no client-info or maintenance handshake, so a connection costs 1 command, not 4. `MONITOR` showed `HELLO 3` plus three `CLIENT` commands before. No PING interval and no auto-reconnect (lazy reopen). One retry on a connection idle for 30 s or more. The breaker opens on a connect failure or two failed commands. Backend `app.coordination` likewise: redis-py `protocol=2`, `driver_info=None`, no health-check PING, client closed after the job; `redis>=8.1`.
- **Fail-safe limits** (`rate-limit.ts`): a per-instance memory window when Redis is off or down, and a local block after a Redis refusal (no more commands spent). The result now carries `source` and has no `skipped` outcome; any test mock returning `{ outcome: "skipped" }` should return `allowed`.
- **Monitoring**: command/connect counters, monthly projection, `cache.redis_budget` warnings at 50%/80% of `REDIS_MONTHLY_COMMAND_BUDGET`, and `cacheMetrics` in `/api/health`, which no longer PINGs on every probe.
- **Caching**: re-measured with `pg_stat_statements` over 252 page loads. No new cache is justified: the costly per-page reads are entitlement or authorization. Empty vocabularies are now cached for 300 s.
- Docs: [upstash-setup.md](../guides/upstash-setup.md), ADR-0019 Revision 2, DECISION_LOG. The guide covers the existing database `alert-bedbug-148148`, Vercel over `rediss://`, REST-only read checks from the cloud environment, a command estimate and the exhaustion risks. REST transport judged not worth adding.
- Validation: Vitest full suite 3,965 pass / 24 skipped (with `REDIS_TEST_URL`). Four timing tests in `installer-work-production` and `public-image-variants` failed under machine load and pass alone (49/49). Cache tests 24/24 against local Redis and over a local TLS proxy (an untrusted certificate is refused); typecheck clean; lint 0 errors (7 existing warnings); backend pytest 53 pass, ruff clean; production build plus an end-to-end limiter, outage and health run on port 3304.

Unfinished / needs the owner:
- Check the existing database's plan and region, then set `REDIS_URL` in Vercel Preview, then Production (guide steps 1–4). No live Upstash check run: hosted calls are out of scope for this session.
- `my_organization_application_slot()` costs ~13 ms locally on every B2B page and evaluates `app.application_slot` twice: a SQL fix, not done here.
- Pay-as-you-go needs approval once traffic passes about 1,500 page views a day with images still proxied.

## 2026-10-19 — Session revocation coverage and backend production configuration (PR #91)

Branch `claude/media-backend-continuation-2ibvgs`. No hosted write, deploy or merge.

- **Backend config:** `backend/app/config.py` derives the environment from `VERCEL_ENV` when `APP_ENV` is unset or `local` (Production → `production`, Preview → `staging`, unknown → `production`). Required when deployed: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (the only values a deployed route reads); service-role key, `DATABASE_URL` and the legacy JWT secret are no longer required. A missing variable no longer raises at import: health answers 503 `misconfigured` with the names, `require_configured` makes every authenticated endpoint answer 503. Names per environment: `vercel-environment-variables.md` (removed; see [ADR-0024](../decisions/ADR-0024-vercel-retired.md)). ADR-0009 revised, runbook superseded lines updated.
- **Revocation audit:** real gaps were Storage API (bucket policies only; BV documents and request images are read, signed, uploaded and deleted with the caller's token) and Realtime postgres_changes (`leads`, `follow_up_tasks`; `realtime.apply_rls` checks RLS only). Fixed by migration `20261019163000` (restrictive `app.jwt_session_is_live()` policies; `authenticated` granted EXECUTE on the helper; permission contract `20261019163000.json`), pgTAP `103_*` (23), `47_*` and `102_*` updated. Already covered: PostgREST (hook), Server Actions and route handlers (every service-role use follows a caller-scoped RPC through the hook; admin-client calls follow network `getUser()`), media Worker (`media_edge_authorize`), FastAPI (`require_active_principal` → `my_account_status`).
- **Cost:** helper 30–70 µs warm, evaluated once per statement (InitPlan, plan unchanged).

Unfinished / needs the owner: set `SUPABASE_URL` and `SUPABASE_ANON_KEY` for Preview and Production; approve the migration with the others. Merging the video branch needs its `20261019150000.json` contract to include this grant (or this contract to include the video functions), whichever lands second.

## 2026-10-19 — Media and backend continuation of PRs #88/#89 (stacked branch)

Branch `claude/media-backend-continuation-2ibvgs`, stacked on PR #89 after merging PR #88's last three commits into it locally (conflicts only in this log and RUNTIME_STATE; HEAD side kept). `main` (`bd0de0a`, includes PR #90 legal pages) was audited and is untouched. No hosted write, deploy, merge, DNS or billing change.

Done:
- **Historical media purge** (owner: delete, do not migrate): migration `20261019120000`, pgTAP `100_*` (51), backend job `app/workers/historical_media_purge.py` (dry run default, `--confirm-project`), rehearsed locally against the real Storage API; certificates untouched.
- **Backend integration**: the FastAPI service was a health-only scaffold with no caller. Added `app/auth` (JWKS verification, suspension and session guard) and made it the home of media jobs. `pyjwt[crypto]` declared (was transitive).
- **Worker**: content-addressed edge byte cache after DB authorization; `media.aladdindecore.com` via Pages + CNAME (Option B) or a Cloudflare zone (Option A); local workerd E2E for Mode C and Mode P incl. revocation.
- **Sessions**: migration `20261019140000` makes the PostgREST pre-request hook refuse signed-out, banned and deleted sessions on the next request (pgTAP `102_*`, real PostgREST check); middleware sends such sessions to Sign In; backend guard matches.
- **Performance**: `vercel.json` `regions: ["cdg1"]` (functions were in iad1, database in Paris); RLS InitPlan for 20 platform-staff policies (migration `20261019130000`, pgTAP `101_*`; 212 ms to 0.75 ms locally, staging measured 260 ms mean); landing role atlas 1.46 MB PNG to 40 kB WebP (mobile LCP 12.5 s to 4.1–5.3 s, desktop 2.3 s to 0.9 s, page weight 2.1 MB to 0.72 MB).
- **ADR-0018 Revision 2**, ARCHITECTURE_GUIDE, professional-asset-storage §15, backend/AGENTS.md.

Validation: pgTAP 127 files / 5,604 pass after `supabase db reset` (177 migrations); permission gate 609 PASS; Vitest 3,942 pass / 24 skipped; typecheck clean; lint 0 errors (7 existing warnings); backend pytest 48, ruff clean; Worker 30 pass / 1 skipped; Playwright desktop `pr89-media` 2/2, `pr88-admin-showroom` 10/10, `sidebar-mode-sync` 3/3 (with `E2E_STUB_TURNSTILE=1`; Create Account specs cannot run here because Siteverify is unreachable).

Tried and dropped: lazy per-locale message catalogs (first-load JS median 272 to 131 kB) broke the admin users type filter under E2E; not shipped. Both catalogs (~140 kB gzipped) still ship on every page; a per-locale route segment is the safer way.

Unfinished / needs the owner:
- Approvals: hosted migrations (PR #88 four + #89 six + three here), R2 activation, Worker/Pages + Hyperdrive, DNS CNAME, Workers Paid, Production purge run, merges, deploys.
- Brand palette: only Showroom V2 and installer surfaces use #071A2D/#D8C7A6/#F2E9D8/#B96F52; landing, auth, `/b2b`, admin, home, settings use the older Aperture tokens (`src/styles/tokens.css`, 89 off-palette hex). A token-layer remap is a visible change on every page and needs design sign-off.
- Backend Production `APP_ENV` is unset (reports `local`, fail-fast secret check skipped).
- React #418 (intermittent route-sweep hydration error from 2026-10-01/18) not reproduced in 36 production loads here; still open.

## 2026-10-18 — WP0: R2 media delivery documentation (ADR-0018 proposed)

Branch `local/wp-docs` from `local/r2-rc2-snapshot` (same head as draft PR #89, `26edd40`). Docs only: no code, migration, push or hosted change.

Covers the R2 work on PR #89:
- the private R2 store;
- the ticketed `media-edge` Worker, with Postgres authorization on every request through Hyperdrive (caching off);
- WebP variants (320/768/1600);
- migration tooling with an egress budget;
- local JWT session reads;
- the app proxy fallback while `MEDIA_EDGE_DELIVERY_ENABLED=false`.

Sources: `/mnt/project-files/showroom-admin/r2-delivery-architecture.md` (plan WP0–WP10), `/mnt/project-files/showroom-admin/supabase-usage-audit.md`, `edge/media-worker/README.md`, [media-monitoring.md](media-monitoring.md), [auth-session-reads.md](../frontend/auth-session-reads.md), migrations `20261018100000`–`100003` and `20261019100000`, and the branch git log.

Written:
- [ADR-0018](../decisions/ADR-0018-r2-edge-media-delivery.md) (**Proposed**, needs owner approval), plus its row in [DECISION_LOG](../decisions/DECISION_LOG.md);
- a Media Storage & Delivery section in [ARCHITECTURE_GUIDE](../architecture/ARCHITECTURE_GUIDE.md);
- the current state in [RUNTIME_STATE](RUNTIME_STATE.md);
- an R2 section in [professional-asset-storage.md](../database/professional-asset-storage.md);
- a correction in [auth-session-reads.md](../frontend/auth-session-reads.md): `/api/media` calls Auth `getUser` on every private read again since `26edd40`.

`PRODUCT_DIRECTION_GUIDE.md` is unchanged. It says nothing about media privacy that the R2 work contradicts.

Validation: `python3 scripts/check_doc_links.py` reports 0 broken internal links.

Unfinished:
- **Variant backfill.** `scripts/media-variants.mjs` is not written yet. It must generate thumb/card/full for migrated media from the R2 copies, so that it spends no Supabase egress.
- **Revocation canary.** A scheduled staging probe: upload or publish, fetch 200, delete or unpublish, then expect 404 on the next request through both the app route and the Worker. It also needs a canary account and CI secrets. Planned as a canary mode in `supabase/tests/public_media_exposure_test.mjs`.
- **Hosted steps.** None done: the Worker login role, Hyperdrive, the private bucket, the zone and domain, Workers Paid, the ticket-key secrets, the Vercel env vars, and running the media migrations on hosted projects. Before the Worker role exists, check pg_net `EXECUTE` for `PUBLIC`/`anon` on the hosted projects and revoke it.
- **Owner decisions:**
  - **D1 (closed 2026-10-19):** the owner chose immediate revocation, so Mode C stays and Mode B (WP10) is dropped.
  - **D3:** egress timing for the bulk copy (wait for the cycle reset or upgrade to Pro; about 0.29 GB is left).
  - **D2:** should product images and organization logos become public? The recommendation is that both stay private.
  - **D4:** the media domain.
  - **D5:** Workers Paid ($5/month).
  - Lowering hosted `jwt_expiry` (recommended 1800 s).
  - Re-enabling the Production `db_pre_request` hook (`20260930100005`).

## 2026-10-18 — WP8: fewer Supabase Auth requests per page (local JWT verification)

Branch `local/wp-auth` from PR #89 head `ee96b48`. Middleware now reads the session with `auth.getClaims()` (local ES256 verification, same cookie refresh) instead of `auth.getUser()`; `/admin/**` keeps `getUser()`. The `my_account_status` suspension redirect is unchanged except that router prefetches skip it. The matcher skips `/api/media/*`, `/p/media/*` and more static extensions. `server/auth/session.ts` adds `getSessionIdentity()` / `readSessionIdentity(client)` (`cache()`d claims) and makes `getCurrentUser()` a `cache()`d network `getUser()`. Read-only loaders use the claims helper; admin and account-settings pages share one `getCurrentUser()`; Server Actions and auth flows are untouched. Estimated Auth `/user` calls: `/home` 8 → 0, `/b2b/*` 3 → 0, `/admin/users` 3 → 2, private image 2 → 0. Security argument and residual window (revoked, not suspended, session until `exp` ≤ 3600 s on non-admin pages): [auth-session-reads.md](../frontend/auth-session-reads.md).

Validation: `pnpm typecheck` clean; `pnpm lint` 0 errors (7 pre-existing warnings); `pnpm test` 307 files, 3,889 passed, 24 skipped (baseline 3,860); `pnpm build` passed. No hosted change, no DB reset.

Open: owner decision on lowering hosted `jwt_expiry` to 1800 s; re-enable the Production `db_pre_request` hook (`20260930100005`); move `server/queries/profile-identity.ts` `loadMyIdentity` to `getCurrentUser()` (media-owned file).

## 2026-10-18 — Admin users/staff, Offers, secondary phone, R2 integration rehearsal

Branch `claude/showroom-v2-admin-verification-vdrldz` (PR #88). `20261018090000_admin_users_account_type.sql`: `app.user_account_type` derives one of the nine public accounts (effective persona, else earliest owned organization type, else the onboarding choice) or `none`; new `admin_users_directory` filters on it, `admin_users_list` stays as a delegating wrapper. `/admin/users` shows a User Type column and filter; `/admin/staff` search and empty copy fixed. Offers and My Offers routes re-enabled (all audiences are feed-ready).

`20261018090001_secondary_phone_reservations.sql`: one unverified secondary phone per account (E.164, global uniqueness under a per-number advisory lock, 7 days + one 7-day renewal, no auto-renew), active reservation blocks primary claims by other accounts (profiles trigger), expiry/cancel starts a 30-day cooldown that blocks secondary claims only, conversion to primary starts none. Current-password receipt (single-use, 60 s, bound to user/operation/number; 5 wrong in 15 min = 15-min lock). Support override `admin_phone_cooldown_override` needs `phones.cooldown_override` and a reason, written to an immutable table and audit. pgTAP 98 (69 checks) and a 19-way race script.

R2: device worktree `.worktrees/r2-rc2-integration` snapshotted untouched (D:\projects\_claude-r2-snapshot-20261018) and merged locally with main + PR #88; contracts regenerated from the real Postgres 17 inventory, all 551 reviewed R2 entries unchanged. Real local Supabase: pgTAP 5,447 pass, permission gate pass, Vitest 3,860 pass. The legacy HTTP storage harness (not in CI) already fails 19 checks on main and 29 with R2, the extra 10 by design (finalize needs backend attestation, direct reads denied). Not pushed: needs the owner's choice of branch.

Open: owner decision on Supabase Pro vs egress code fixes (see `/mnt/project-files/showroom-admin/supabase-usage-audit.md`); R2 push/branch; browser E2E; hosted migrations.

## 2026-10-17 — Business verification (the Verified badge), separate from organization approval

Branch `claude/showroom-v2-admin-verification-vdrldz` from `main` @ `9d9a1b6`. Migrations `20261017160000_business_verification_type.sql` (enum value `business`) and `20261017160001_business_verification.sql`: private bucket `business-verification-documents`, document/submission tables (RLS on, no table grants), owner RPCs (`business_verification_document_request_upload/confirm/remove`, `business_verification_submit`, `my_business_verification`) and Admin RPCs (`business_verification_queue/detail/start_review/request_info/approve/reject`), every decision with a mandatory reason, audited and notified. New permission `verification.approve` (super_admin + administrator; delegable to custom roles); `organizations.business_verified_at` is the badge source; `is_verified` keeps its activation meaning for every gate, and only display outputs were rewritten. No backfill (owner Decision B, 2026-10-18): existing organizations lose the badge until their documents are approved; a check constraint pairs `business_verified_at` with an approved `business_verification_id`. `verification.approve` does not grant organization activation: the application review keeps its Administrator gate.

Frontend: `/showroom/verification` (owner upload, drafts, submit/resubmit, status, reasons, history), `/admin/business-verification` (queue, filters, pagination) and `/[id]` (evidence by round, previous requests, Admin Notes, start / request information / approve / reject). Documents stream through `/business-verification/file/<org>/<file>` as the caller (storage policy decides). Settings and the Admin organization detail now show the badge from `business_verified_at`. Classic `/admin/verifications` excludes the business type.

Validation: typecheck clean; lint 0 errors; Vitest 294 files, all passing (one i18n whitelist added for file-format names); production build passed; pgTAP on a local Postgres 16 with a Supabase shim: 109/117 files, the same 8 shim-only failures as untouched `main`; new file 96 (72 checks) passes. Not run: browser journeys and screenshots (no Supabase stack here: Docker image pulls are rate-limited), E2E. No hosted write, deploy or merge.

Open: owner decisions on the badge backfill, Offers/My Offers re-enable, invitation revoke/hashing, purchase-request UI, Points/staff-invite Preview buttons; the 30-day phone cooldown was not found in code or docs; hosted GoTrue CAPTCHA gap stays with the Auth owner.

## 2026-10-20 — Registration data: saved, editable, and visible to Admin

Branch `fix/registration-account-sync` from `main` @ `bd0de0a`; worktree `D:/projects/aladdin-wt-registration-sync`. Audited every field of the Showroom and Installer sign-ups against Settings and the Admin Dashboard. Found and fixed: (1) business contact stored twice (`organizations.contact_*` vs `organization_contacts`) with no editor for the registered values; (2) legal name and branch governorate/city had no edit path; (3) Admin showed no account type for a new Installer (declared persona vs `primary_account_type`) and could not read activities; (4) the registration review step hid phone, e-mail, activity and description. Migration `20261020090001_registration_data_sync.sql`, pgTAP 87 (43/43; 82, 91, 92, 93, 22, 71, 86 still green on the scratch DB), new Settings contact / legal-name / location UI, Admin Registration-details card. Details: `docs/frontend/registration-data-sync.md`.

Follow-up same day: real-browser run of both sign-ups (see doc), Installer phone re-key with current password, Installer header refreshed through layout revalidation, Admin organizations list shows phone and city. pgTAP 87 now 45/45.

Open: not pushed, migration not applied to any hosted database. pgTAP 60 fails on the scratch DB for an unrelated avatar-storage reason (also fails without this migration).

## 2026-10-19 — React #418 hydration mismatches: dates pinned to Egypt time

Branch `claude/hydration-418-2ibvgs` from `main` @ `bd0de0a`. **Cause found and fixed:** the shared format layer (`lib/ui/format.ts`) formatted dates in the RUNTIME's zone, so a Client Component rendered "13:30" on the UTC server and "16:30" in a Cairo browser (`formatDateTime`/`formatTime`/`formatAdminDate*` always; `formatDate` only for instants 21:00-24:00 UTC, hence "intermittent"). All date formatters now use `DISPLAY_TIME_ZONE = "Africa/Cairo"`; chat "same day" uses the same calendar; the job card's relative "posted" age re-renders after mount (same pattern as `AvailabilityControl`). Server-rendered dates now also show Egypt time instead of UTC.

Evidence (local prod build, server `TZ=UTC`, Chromium `timezoneId=Africa/Cairo`, ar-EG + en-US, 10 seeded users, 1,046 loads, 121 routes): text-type #418 **34 -> 0** loads (RFQ/quotation/order/lead detail pages). Unit: `format.test.ts` asserts identical output under UTC, Cairo and Los Angeles.

Open: a separate, rare **HTML-type** #418 (4 and 6 loads per 1,046, mostly the Admin shell at `/admin`, also `/home/profile/edit`, `/b2b/suppliers`) is NOT fixed and not root-caused. It does not reproduce in `next dev` (126 loads) or with a DOM mutation recorder attached (0/752), and the recovered DOM matches the server HTML, so it looks like a timing race rather than different markup. Also noted, not changed: `follow-up-edit-form.tsx` builds its `datetime-local` default from the runtime zone (server UTC vs browser), and several components still format numbers with a bare `ar-EG` tag (identical in Node 22 and Chromium 141 today).

## 2026-10-18 — Terms of Service published

Branch `claude/auth-oauth-email-g90ajg` restarted from `main` @ `9d9a1b6` after PR #87 merged. `/legal/terms` renders the real bilingual Terms through `LegalDocumentView`; per-document updated dates. See [legal-pages.md](../frontend/legal-pages.md).

## 2026-10-17 — Google, Facebook and email on the Showroom/Installer entry pages

Branch `claude/auth-oauth-email-g90ajg` from `main` @ `282210b`. The four entry pages now offer Google/Facebook (rendered only when enabled in Supabase Auth) and a Phone | Email switch; phone flows unchanged. New RPC `account_entry_allowed` (migration `20261017134139`, pgTAP 91). See [entry-auth-methods.md](../frontend/entry-auth-methods.md).

Migration applied to hosted `aladdin-staging` (version `20261017134139`; file renamed to match). Owner configured Google/Facebook in Supabase. Added the published Privacy Policy (`/legal/privacy`) and Data Deletion Instructions (`/legal/data-deletion`) for Meta review, contact `info@aladdindecore.com` ([legal-pages.md](../frontend/legal-pages.md)).

Open: no in-app account deletion (deletion is by email request, handled manually within 30 days); pgTAP and E2E not run here (no Docker).

## 2026-10-17 — Admin Core dashboard integrated onto latest main

Merged `feature/admin-core-user-org-operations-redacted` into `main` @ `8bde19c`. Conflicts: `supabase/`, generated types and these memory files took `main` (Admin migrations already landed via #74; the Admin pgTAP copies 65–70 dropped, main has them as 80–85). `ConfirmDialog` keeps main's labelled icon trigger and `defaultOpen` and gains `triggerIconOnly` for the Admin row actions. Landing and mandatory business setup now use `loadIsAdminStaff` (`admin_my_access`), since `loadPlatformRole` was retired by Admin RBAC.

Promotion: `app/admin/preview/*` moved onto `app/admin/*`, replacing the classic dashboard, users, organizations and audit pages; the preview layout's palette index became `server/queries/admin-palette.ts`; the console rail is now the single nav (tabs removed). `/admin/verifications` kept. Main's organization contact phone/email added to the new organization detail. Admin raw `<select>`s moved to the shared `Select` and the row menu to `FloatingMenu` to satisfy main's lint rule and menu-surface test.

Open: E2E specs that asserted the classic Admin pages (`pilot-uat-round-1`, `personal-sales-readiness`) were not run here; the React #418 Preview blocker recorded on 2026-10-01 was not re-checked.

## 2026-10-15 — PR84 definitive functional acceptance passed

## 2026-10-17 — Approved local RC2 R2 integration

The owner authorized a dedicated integration branch based on exact RC2 main8bde19c4 and163 migrations. Original R2 worktree is preserved. Scope includes forward-only schema/permission reconciliation, actual-byte receipts, mixed providers and private application delivery for existing personal media plus RC2 product images and organization logos; preserve every current tenant/audience/org.manage/ordering rule. No hosted resource, cleanup, deployment, push or merge is authorized. Both R2 flagsfalse. Architecture: [ADR-0017](../decisions/ADR-0017-rc2-private-media-integration.md). Integration in progress; acceptance results must be recorded before completion.


Exact committed8be67ba6: isolated GitHub functional run38697762123PASS24/24(0fail,0skip,58.7s), application CI38697762134and fullDB38697762167SUCCESS. All110versions/sixfeatureversions/old+v2RPCs verified; own runner teardown succeeded. Artifacts contain migration hashes and six desktop/mobile screenshots. No uncommitted CAPTCHA files included. Harness corrections preserve last-admin guards, use Node24 and settled action/UI assertions plus counter11; no product code/security weakening, no skipped tests/retries.

Effective live alias and production target both dpl_6F4cLptBtEtR5LwF7mQAneigsc83/projectaladdin-staging/Node24/mainc7963c9. Supabase URLSensitiveSecret cannot be read back; Production and Preview share the configured entry, effective ref/isolation unconfirmed. Protected kkpkg as potentiallylive, read-only0/6versions/old9+submit1/no v2. No hosted mutations/settings/deploy. Full environment map and release gate document exact blockers, staging prerequisites, backup/rollback and beta restrictions; owner has not accepted account-throttle gap. Original14/external7 remain untouched. Local Docker control/API unavailable; no global/shared restart or cleanup. PR staysDraft, do notmerge/deploy/removeworktree. Documentation follow-up changes no tested application/harness.
## 2026-10-15 — PR84 isolated CI functional acceptance fallback

Read-only local diagnostics: Docker version/ps and API65521 timeout; frontend3342HTTP200. Host CPU100%, free RAM~3.3GiB/31.9GiB, disk D free~444GiB. Backend log tail contains repeated context-deadline failures; exact VM root cause unconfirmed. No Docker/global/shared restart, resets or volume deletion. Prior4failed browser cases remain unclassified pending reliable CI reproduction; do not claim functional acceptance.

Added PR84-only GitHub Actions job checking out exact PR head, pinned CLI temporary stack/aladdin_pr84_ci/API65521, complete migration reset only ephemeral runner, six versions/old+v2 contracts, synthetic desktop/mobile journeys, sanitized logs/screenshots and own-stack cleanup. No uncommitted CAPTCHA files enter checkout. Harness now chooses approved local/CI container, bounded Docker calls, fresh fixture phones, correct3342theme cookie; expanded journey requires activity/phone/location and saved-identity edit. No tests skipped or product checks weakened. Native hosted CAPTCHA/settings unchanged. Existing workflows untouched. Production/staging gate still blocked until functional CI passes and database identities/isolation/coordination are confirmed.
## 2026-10-14 — PR84 functional release priority and approved isolated acceptance

Owner approved Compose aladdin_pr84_acceptance (fresh keys, independent internal/ingress networks and database/storage volumes), API65521/app3342 in the existing worktree. Replayed110migrations/three synthetic seeds; all6feature versions recorded, old9argument RPC plus v2=13 coexist. Focused DB90–94:167/167pass. Task-owned spec lint and frontend TypeScript pass. App source/config unchanged from4e5bfdbd; external7 and original14 hashes preserved.

Acceptance remains blocked: initial gateway port issue corrected on only the own API; intermediate7desktop cases passed including real registration/login, app throttle and Installer signup. Final launcher corrected Tailwind cwd/fresh independent cache. Final functional attempt3pass/4fail/17not completed when local API stalled and Docker version/inspect/exec timed out; own E2E stopped, no Docker/shared restart. No current-head full journey acceptance claimed. Independent read-only screenshots/checks recorded separately. Own3342 kept running; resource cleanup requires approval. No staging/production deployment, hosted setting/schema mutation, merge or worktree removal. PR84stillDraft/current CI green. Conditional beta/public gates and production prerequisites in docs/security/showroom-functional-release-readiness.md; production Supabase ref remains unconfirmed. Native CAPTCHA coordination and aggregate-account protection remain unresolved.
# Agent Work Log

## 2026-10-14 — PR84 final local read-only acceptance and Free decision proposal

Scope: current head4e5bfdbd remains Draft; owner required proof of exclusive runtime ownership before mutation tests and explicit approval before another local stack. No migration, reset, restart, service termination, hosted configuration change, merge/deploy, commit or push in this review. Seven external CAPTCHA paths remain hash-identical and unstaged.

Read-only evidence: preview3341/Auth63321/PostgREST63321 HTTP200; six showroom containers healthy/responding, projectaladdin_showroom_auth with this worktree label and own DBvolume. Ledger records onlysecurity085731of6; originalsave13args and no save_v2/submit_v2. Current application invokesv2. PriorcleanDBhasv2butnohistoryledger/sharescontainer. Dedicatedports do not prove ownership; activeClaudeprocesses and captcha_app_iso stack64331/64332underClaude185fc8db...found. No request was sent to an unidentified session.

Executed read-only browser checks: desktop/mobile sign-in/up4passed/0failed, no overflow/pageerrors, correctlogo/password fields. All non-GETrequests blocked, no fixtures/bucket deletion/form submissions. Screenshots/results D:/projects/pr84-current-head-ui/. Full functional browser journeys not executed. GitHub finalheadCI/RLS remaingreen, earlier3847DBtests twice/9058paritycases not recast as browser acceptance.

VercelMCP403; authorizedCLI proved livecustomdomain maps to Vercelprojectaladdin-staging/productiontarget. ProductionSupabaseURLvalue not returned; publicauthbundlesnoURL, so productionref/config/impact stillunconfirmed. AccessibleSupabase staging/R2acceptance not relabeledproduction. FreshstagingSELECTs:0featureversions,2address-missingactiveverifiedshowrooms/6publishedproducts/3orders/0verificationrows. No PII or secrets printed.

Deliverable: [Free rollout and isolation proposal](../security/showroom-auth-free-rollout-proposal.md), Proposedonly. Clarifies native/token150per5min/IPincludespassword/refresh vs otherrequestbucket30; appbudgets15minsignin10phone30IP/signup5phone10IP; single-verifier/separatetokens; safealert/log/costgates; explicitlackaggregatecrossIPguarantee. ProposednewComposealaddin_pr84_acceptance, loopback65521/65522/65524/app3342, ownvolumes/network/currentworktree andindependentNextoutputs, no creation untilapproval. Stopforownerdecision and CAPTCHAhand-off/productionreference; strictselfhostGoTrueingressproof remainsunimplemented.

# 2026-10-14 — PR #84 independent blocker fixes under concurrent CAPTCHA work

Final acceptance addendum: corrected0c348382 GitHub CI passed. Supabase92files/3847tests passed twice after clean resets;9058countryparitycases/245countries/hashmatch/0mismatches; threeconcurrency checks passed. Frontend2864passed13skipped/build/typecheck/lint; backend/docs/policy passed. Spec review0new findings. Standards generator overwrite finding fixed with exclusive creation and print-only mode; executed EEXIST/unchanged-file/exact-output verification passed. Final follow-up limited to generator safety/ADR and verified reports. Provider account-budget architecture remains unapproved; local Docker runtime and parallel CAPTCHA browser journeys remain separate limitations. External sevenpath hashes preserved, explicit stageddiff reviewed, samefeaturebranch/PRDraft, no merge/deploy/restart/cleanup.

Purpose: resolve additive migration compatibility, authoritative business-phone validation and expired/revoked historical seller authorization while retaining Draft status and no paid/hosted authentication changes.

Safety: inventoried existing worktrees and tracked/untracked changes read-only. Unexpected CAPTCHA/environment/E2E changes are externally owned; seven paths are hashed outside the repository and excluded from edits/staging. Only the already owned business validation/actions/types, pending migrations, database regressions, CI parity step and task documentation are changed. No global staging, resets, stashes, branch creation, service restarts or original-directory edits.

Implementation: retain deployed nine-argument save and submit; add v2 RPC names. Generate 245 private country plans from existing pinned max metadata; apply canonical E.164/number-type checks at database write boundary. Separate current legacy approval from optional-address exception; test expiry/revocation/suspension without unpublishing products. ADR-0016 records provenance and maintenance.

Executed validation: migration-policy zero failures/exemptions; typecheck passed; focused Vitest three files59passed/0failed. All migrations/seeds replayed into a new empty local acceptance database. Full DB CLI timed out; Docker control API500 prevents completion and parity rerun. Earlier 9,058-case parity identified transport-limit differences; application/expected cases now explicitly reject >15digits, acceptance rerun remains required. Full old-head GitHub results are historical, not new-head acceptance.

Read-only hosted review: staging Free, native CAPTCHA off, no hooks, signups/signins30/5min/IP, refresh150/5min/IP, token verification30/5min/IP, forwarding off. Acceptance dashboard required login and remains unverified. Separate security options report covers direct origins, distributed attacks, costs and identity migration; no approved lower-cost provider-level guarantee yet. Pending: fresh CI full DB/parity, any failures, task-only browser acceptance after concurrency/runtime resolution, architectural decision. PR remains Draft; no merge/deploy/cleanup.


## 2026-10-14 — Final Showroom security and approved legacy rollout

**Purpose/current decision:** UI approved; owner authorized commit/push/draft PR, preserving original checkout. Address optional onboarding, mandatory approval/activation/new selling; captured old products/orders continue for historical approved businesses. [ADR-0015](../decisions/ADR-0015-showroom-address-selling-rollout.md).

**Scope/implementation:** Existing shared Installer/Showroom auth, canonical routes and transactional business wizard extended; four forward-only local migrations, private auditable historical exceptions and server/DB selling guards. Original14baseline hashes unchanged; no additional worktree, no hosted writes, no merge/deployment.

**Verification:** pnpm typecheck passed; pnpm lint0errors/1pre-existing warning; Vitest full2793pass/13skip and finalfocused232pass; nextbuild passed; Chromium Playwright24pass/0fail; sequential local pgTAP90/91/92 116pass. Earlier fullDB90files3794pass; latest fullDB90files3615executed21failed in6files with aborted plans due retained browser fixtures/seed-only assumptions, not concealed or fixed by audit deletion. Native-auth account-quota diagnostic failed coverage (HTTP400 reached credential verification after app quota exhausted). All original reference PNG hashes match. Local preview3341 retained; API63321/DB63322 only. Relative documentation links checked during packaging.

**Consequences/deferred:** Draft PR blocked for merge/deployment by native Supabase per-account quota gap; connected organization Free cannot use paid password verification hook without separate decision. Hosted policy and production legacy impact unverified. Staging2affectedshowrooms/6products IDs in feature report. Full seed-only DB suite needs pristine disposable acceptance environment. Contacts unverified; vector brand master/OAuth/recovery deferred. [Report](../frontend/showroom-business-onboarding.md).

## 2026-10-14 — Showroom onboarding review updates

**Purpose/current decision:** Product owner extended the authorized Showroom task to business wizard Steps 1–2, then made the detailed address optional (250 words) and description max 250 characters.

**Implementation/scope:** Extended the existing draft RPCs, existing activity catalogue/assignments, organization contacts and primary-branch address; reused country-specific phone validation and existing branch/profile-completion UI. No new authentication/onboarding implementation or production changes.

**Verification:** tsc --noEmit and scoped ESLint passed; focused frontend 149 tests passed; full local Supabase suite 89 files / 3761 assertions passed. Desktop/mobile browser navigation and screenshots verified; no overflow. Original 14 baseline files unchanged.

**Consequences/deferred:** Unverified contacts never change login identifiers. Organization approval remains pending_verification. UI feedback and final PR packaging pending; local dev server stays on 3341, dedicated database API 63321. [Full report](../frontend/showroom-business-onboarding.md).


## Session — 2026-10-10: migration-first staging deployment safety

- Worktree: `C:/Users/scorp/.codex/worktrees/staging-deployment-safety/aladdin`; branch `chore/staging-deployment-safety`, base `236dd48` (PR #74 merged). Not pushed; no PR yet.
- **Incident this answers:** after PR #73 merged, Vercel promoted `main` while staging lacked 13 migrations, so every authenticated installer page threw (`app/home/layout.tsx` -> `job_opportunities_page` -> PGRST202). Cookies were a red herring. The staging database was then brought current (14 migrations, authorised) and the ten Admin migrations that shared staging had recorded were reconciled into `main` (PR #74).
- **Added:** `scripts/migration-history-guard.mjs` (classifies `supabase migration list --output-format json`: pending / remote-only drift / out-of-order / malformed; cross-checks `db push --dry-run`), `scripts/migration-policy.mjs` + the `migration-policy` job in `ci.yml` (review aid for destructive migrations; expand/contract; applied migrations immutable), `scripts/vercel-deploy.mjs` (exact-SHA READY deployment selection, live `autoAssignCustomDomains` check), `.github/workflows/deploy-staging.yml` (link -> plan -> migrate -> verify -> find -> promote -> smoke; plan-only unless `STAGING_PROMOTION_ENABLED=true`), `frontend/e2e-staging/` smoke + `playwright.staging-smoke.config.ts`, `app/error.tsx` + `app/global-error.tsx` (shared `components/error/error-recovery.tsx`), and the runbook section "Migration-first deployment".
- **Decisions:** Node `.mjs` + `node:test` (no new dependency; the deploy job already needs Node); Vercel CLI pinned (`59.26.0`); actions pinned by full SHA in the new workflow; no automatic rollback in v1 (database forward-only, previous app not assumed compatible); one master switch plus a live Vercel-setting check so nothing can migrate-and-promote before the owner has configured it.
- **Verified locally:** 45 script tests; 11 boundary tests; the smoke spec against the isolated stack's review app (6/6 pass; with `job_opportunities_page` hidden it fails on `/home` with HTTP 500, i.e. it catches the incident); the guard against live staging (read-only). Nothing was written to staging.
- **Concurrency hardening (final review fix):** the head of `main` is re-checked by one helper (`scripts/main-head-check.mjs`, full-SHA, fail-closed) at the initial step, immediately before `db push`, and immediately before `vercel promote`; a superseded run writes nothing further and never rolls the database back. Workflow-condition tests prove no write can run after its own check says superseded (verified by mutation: gating `migrate`/`promote`/`smoke` on an earlier check, or comparing a prefix, makes them fail).
- **Owner actions still required before the workflow may write:** GitHub `staging` Environment (secrets, variables, branch restriction), two smoke accounts, Vercel *Auto-assign Custom Production Domains* OFF, a plan-mode dry run, then `STAGING_PROMOTION_ENABLED=true`, and `migration-policy` as a required check. See the runbook.
- **Open:** the optional informational `db diff` drift report is documented as a follow-up; the 66 baseline Chromium E2E failures that also fail on clean `main` still need their own triage.

---

## Session — 2026-10-11: required legal name + complete Egypt location for business creation

- Branch `fix/business-onboarding-required-data`, base `ec247ee` (after PR #76). Not pushed; independent of PR #75.
- **Product decisions:** the legal / registered business name is REQUIRED for every business (the mandatory first one and `/business/new`); location is stored on the PRIMARY BRANCH, not the organization; all 27 governorates with a city/markaz-level catalogue and Other / أخرى as a UI control only.
- **Findings that shaped it:** the draft's governorate/city were never carried onto the organization or branch; nothing validated governorate/city (any text up to 80 chars); two location vocabularies exist (installer `location-data.ts`, 27 governorates, DB-backed and parity-tested; and the 4-governorate persona vocabulary used by consumer/professional/referral flows). Business now uses the installer one; the persona callers are untouched (follow-up).
- **Migrations:** `20261011090001_expand_egypt_place_catalogue.sql` (+293 cities, additive, 86 -> 379; every one a unit of the OFFICIAL CAPMAS Administrative Units Guide, January 2023), `20261011090002_business_legal_name_primary_branch_location.sql` (`organizations.legal_name`, `branches.governorate_key/city_key/city_custom_name`, `business_creation_drafts.city_custom_name`, `app.normalize_business_location`, `app.legacy_business_city`, branch guard trigger, `app.organization_create_owned` + `business_draft_save` extended, `business_draft_submit` requires legal name and a complete location) and `20261011090003_referral_organization_legal_name_and_branch_location.sql`. The PR #76 registered-type lock is carried over unchanged.
- **Source and provenance:** the PDF text layer misdecodes Arabic, so the 27 per-governorate statements were read from rendered pages; totals re-derived (175 markaz, 231 cities) match the directory. citypopulation.de was used only for English labels (66 places have none and show their Arabic name; opaque `place-<hash>` keys). Two earlier-list units (Zamalek, Turah) are not in the 2023 directory and were not added; four existing entries not in the directory are kept for compatibility. Full per-key audit: `docs/database/egypt-place-catalogue-provenance.json` (+ a vitest that keeps it, the TS catalogue and the SQL in step).
- **Referral approval is a second (and third) organization writer:** `showroom_referral_approve` and `network_referral_approve` could create an organization with `legal_name = NULL`. Creating a NEW organization from a referral now requires an Admin-CONFIRMED legal name (`p_legal_name`; no fallback to the legal name the referrer typed, which the Admin form only prefills), refused with `22023` before anything is written otherwise. The referral's location goes to the primary branch without ever dropping a city: canonical -> `city_key`, any other valid text -> `city_custom_name`, Other never stored, governorate-only only when no city was supplied; a city of another governorate / unknown governorate / city without governorate is refused until the Admin corrects it (optional branch governorate + city fields on the approve form). Linking, provenance, Sales-never-Owner membership, Points and idempotency are unchanged.
- **Historical drafts:** every one of the 15 city values the old Business wizard could store has an explicit outcome (catalogue city or kept as the person's typed city; "shibin" is "Shibin El Kom", a Monufia city, so it is preserved as text); a non-empty stored location never becomes empty (pgTAP `88`, table-driven unit test, E2E resume/sign-out/save/branch).
- Not applied to any hosted project.

---

## Session — 2026-10-10: mandatory first business for a business registration

- Worktree `C:/Users/scorp/.codex/worktrees/business-registration-gate/aladdin`, branch `fix/business-registration-mandatory-onboarding`, base `236dd48`. Not pushed, no PR yet; independent of PR #75.
- **Defect (seen on staging):** a newly registered Showroom verified its email, became `access_ready` with zero organizations and landed on `/home`'s "You don't have a workspace yet - Add business". Root cause: Increment 7 (`20260924090007`) removed organization setup from `my_registration_state()` on purpose, `resolveActiveLanding` derives the landing from work contexts (none -> `/home`), and `/onboarding/business` was documented as an optional in-app action. The old E2E (`registration-persona.spec.ts`, four business types) asserted that behaviour.
- **Fix (routing/resume in the application layer; the type lock also at the database boundary):** `lib/onboarding/mandatory-business-setup.ts` (pure rule: business track + approved org type + no personal workspace + no membership + no completed business draft + not platform staff - mirroring `app.can_create_or_complete_business` path B so it cannot trap anyone), `server/queries/business-setup.ts` (derives it from `onboarding_progress`, `my_workspaces()`, `business_creation_drafts`; one cheap read for everyone else), `resolveActiveLanding` -> `/onboarding/business`, guards in the `/home` and `/b2b` layouts, the registered type locked in `/onboarding/business` and in `saveBusiness`, AND in the database by migration `20261010090001_business_registration_type_lock.sql`: `app.mandatory_registration_business_type(uid)` returns the registered type only while the caller is a first-business registrant (same semantics as the gate), and `business_draft_save` / `business_draft_submit` reject a different type with `22023` (new draft, update of an open draft, stale draft at submit; the `business_save` / `business_submit` wrappers inherit it; no signature change, not a lock on later businesses; pgTAP `86`). Creating the organization, the owner membership and the active-context cookie were already correct (`business_draft_submit` -> `app.organization_create_owned`, `submitBusiness`).
- **Unchanged by design:** installer, sales (personal persona, no fake organization), invited employees, Engineer/persona + business coexistence, a second business via `/business/new`, Coming Soon types (not enabled).
- Product guide updated (the "business choices" bullet now states the mandatory first business).

---
## Session - 2026-10-14: Showroom V2 Business Description and the 250-character description rule

- Purpose: add the missing Business Description to Showroom Settings and apply one 250-character limit to user-authored description fields, enforced beyond the frontend, without touching legacy data. Part of the ongoing V2 alignment; no new milestone.
- Findings: `organizations` had no description column; the registration description lived only on the draft and was never copied to the organization; the draft and bio RPCs silently truncated at 1000; `profiles.bio` had a direct client UPDATE grant; product/offer validators already enforced 250.
- Built: migration `20261025090001_organization_description_250.sql` (additive: `organizations.description` CHECK <= 250, `organization_description_set` RPC with live `org.manage` and audit, one counting rule, reject-not-truncate in the draft/bio/portfolio RPCs, legacy-safe direct-write trigger on six columns, draft description copied on submit); Settings field with live counter; registration, professional bio, portfolio and legacy product inputs moved to the counted textarea (no silent `maxLength` cut); shared `lib/text/description-limit`.
- Records: [reference alignment section 10](../frontend/showroom-v2-reference-alignment.md), [inventory](../frontend/showroom-v2-release-inventory.md), [release plan](showroom-v2-release-plan.md) (now 44 migrations).
- Validation: fresh `supabase db reset --local` then pgTAP 85 files / 3732 tests pass (new test 84: 36 assertions); Vitest 219 files / 2673 tests; tsc and eslint clean on touched files; browser `v2-description` DS-1..DS-3, `v2-settings` S-1..S-4, regression b/c/g/h pass. pgTAP on a database that still holds e2e seed data fails 8 files on row counts (pollution; passes after a reset).
- Pending: production audit query for existing over-250 values (documented), decision on jobs/projects/referral descriptions, whether the description should ever be public or moderated, all earlier V2 blockers.

## Session - 2026-10-13 (later): Showroom V2 reference alignment and Settings corrections

- Purpose: the exact Home reference image became available; align Home to it, keep KPI customization, apply the approved Settings corrections (remove business language/timezone, add a Showroom profile image, explain/hide the technical slug), audit personal-data privacy, rename the workspace-switcher actions. No deployment.
- Built: Home per reference (five cards with real period-over-period trend, six-product grid, quotations with thumbnails, category donut); quick actions/benefits/active-RFQ/needs-attention removed from Home only; migrations `20261024090001` (two KPI keys) and `20261024090002` (business profile image); Settings changes; switcher labels; privacy pgTAP.
- Records: [reference alignment](../frontend/showroom-v2-reference-alignment.md), [inventory](../frontend/showroom-v2-release-inventory.md), [release plan](showroom-v2-release-plan.md).
- Validation: fresh `supabase db reset --local` then pgTAP 84 files / 3696 tests pass; Vitest and browser specs reported in the final report.
- Findings: `cairo-ceramics` is the public handle `organizations.slug` (protected identity field); no personal data reaches public business identity; four privacy decisions left open (listed professional profiles, colleague roster, manager view, platform-support access). Pre-existing unused column `logo_media_id` is now the image pointer.
- Pending: user visual approval of Home vs reference, hosted validation, Admin review UI, route decision.

## Session - 2026-10-13: Showroom V2 Home, Settings, converged shell and release plan

- Purpose: user declared `/preview/showroom-suite-v2` the design authority and widened the target to the COMPLETE Showroom account (not only Home and Settings). Inventory, convergence, Home V2, Settings V2, evidence and release plan; no push/PR/merge/deploy.
- Built: V2 Home (six KPI cards, discover rail, incoming quotations, purchasing by category, active Direct RFQs, quick actions), sectioned V2 Settings reusing the governance/account backend, one Showroom frame shared by `/preview/showroom-suite-v2/*` and `/b2b/*` for `showroom_dealer`, placeholder-free navigation (only Shared Purchase Requests hidden), Chat panel and branch switcher mounted in the V2 frame, Direct RFQ label correction. No migrations.
- Records: [inventory](../frontend/showroom-v2-release-inventory.md), [Home data map](../frontend/showroom-v2-home-data-map.md), [release plan](showroom-v2-release-plan.md). Screenshots: `docs/frontend/screenshots/v2-release/`.
- Validation: tsc clean; Vitest 215 files / 2649 tests; real-browser `e2e/regression/a..i` all pass (h now through V2 Settings); `e2e/audit/v2-*.spec.ts` pass (Home, sidebar destinations, Settings sections, staff scope, pending org, empty/multi-branch org, chat, Direct RFQ -> quotation -> order).
- Findings: local PostgREST hangs 60 s on SQLSTATE 40001 (stale quotation version) - verify on hosted; seeded owner lacks `conversation.participate`; older default Playwright harness targets another DB container and was not run.
- Pending: user visual approval; hosted staging validation; Admin review path for identity/branch requests; canonical route decision; untested transitions (order execution, invitations, personal profile saves).

## Session — 2026-10-06: showroom full-stack Phase 0 isolation and audit

- Purpose: user changed showroom from frontend-only preview to phased backend-backed implementation without production-route changes.
- Created `feature/showroom-fullstack-v2` in `D:/projects/aladdin-wt-showroom-fullstack-v2` from fetched main `a33aa018f0d2d308f9b14d235c4e4ad97b5ef1de`, after inspecting status/branches/all worktrees. Left dirty source and concurrent auth/installer/admin work untouched.
- Recorded [source map, backend gaps and continuation](../frontend/showroom-fullstack-v2.md). Reuse organizations/memberships, canonical commerce/orders, KPI persistence, referrals, CRM/jobs/points. No parallel identity model or DB mutation.
- Validation evidence: Git isolation inspected; Docker container inventory succeeded read-only after sandbox permission retry. Port 3023 unavailable. Application lint/typecheck/tests/build and DB reset/pgTAP not run because this checkpoint changes documentation only; they remain mandatory for implemented phases.
- Pending: Phase 1–10, isolated database runtime, browser parity and all implementation validation. No routes or migrations added, no preview files ported, no push/PR/deploy.
- Documentation validation: `python scripts/check_doc_links.py` passed (1004 internal links, 123 Markdown files, zero broken); `git diff --check` passed.

## Session — 2026-10-05: isolated installer settings preview

- Worktree: `C:/Users/scorp/.codex/worktrees/installer-experience-pr-clean/aladdin`; branch `feature/installer-experience-pr-clean`, base `e7e7c50`.
- Added `/preview/installer-settings`, reference-style four numbered sections, AR/EN and responsive layouts. Reuses installer shell and shared controls/PhoneField.
- User explicitly resolved the palette conflict: use only sand `#D8C7A6`, clay `#B96F52`, cream `#F2E9D8`, navy `#071A2D` in this route-scoped preview. No global token or other-page redesign is approved.
- Form save and switches are local only. Security/suspend/delete actions show honest preview-only feedback. Settings preview navigation uses Next Link; production destination remains `/home/settings`.
- Validation: typecheck passed; lint passed with one existing sidebar-shell hook warning; full frontend suite passed (160 files, 1876 tests). Desktop/mobile visual verification caught shared Intl country-name hydration drift; PhoneField is client-rendered only on this preview. No production/auth/DB edits, push, deploy or PR.
- Pending: user visual review. No promotion authorized.

Append-only log of substantive agent/contributor sessions. **Newest entry first.** Each entry is a point-in-time record — it is not edited after the session it describes (later corrections go in a new entry). For durable decisions, see the [ADRs](../decisions/).

---

## Session — Installer Batch 1B: database-scale Jobs paging, Overall Match, shared overlay

**Date:** 2026-10-07 · **Branch:** `feature/installer-production-jobs-work` (HEAD `e21f0fd`; everything below is UNCOMMITTED, no PR, final Playwright E2E not run, Batch 2 not started) · isolated Supabase stack only.

- **Why:** the board's `open_job_opportunities` view sits on a SECURITY DEFINER set-returning function Postgres cannot inline, so every page built the whole discoverable set first (215 ms Newest / 3.3 s Nearest at 50 k jobs, page 20 = page 1). Full write-up, plans and limits: `docs/database/overall-match-and-job-paging.md`.
- **Database (migrations `20261007090001`–`06`):** `trade_specialties` / `user_trade_specialties` / `jobs.required_specialty_id` (schema only — NO specialty names seeded); `user_service_areas` (canonical multi-governorate, synced both ways with onboarding); `user_availability_windows`; `jobs.governorate_key` / `city_key` (existing catalogue, deterministic backfill, new/edited jobs choose from it, `job_update` without a place keeps it); `app.job_match_rows` (+ single-job wrapper) = THE Overall Match (50/20/15/15 with stable reason codes) replacing Match V1 and its two SQL copies; `public.job_matches`; `public.job_opportunities_page` / `_total` (filters + sort + row-value keyset cursor + LIMIT in ONE statement over partial indexes; Near me / Best match segmented by tier). Measured flat 5–10 ms at 5 k / 25 k / 50 k.
- **pgTAP:** `68`/`72`/`73` (V1, view-based) replaced by `74` (match), `75` (paging vs an independent oracle, concurrency, filters, cursor refusal, discoverability), `76` (specialties, service areas, windows, canonical location); guard tests `40`/`41`/`42` allow-lists updated for the new readers. 74 files / 2 909 tests, three runs (incl. two clean resets).
- **Frontend:** `@floating-ui/react-dom` 2.1.9 (approved) behind ONE shared `FloatingMenu` (portal + fixed + flip/shift/size/autoUpdate; carries the `.installer-surface` theme scope across the portal; Escape/outside/Tab/arrow keys/type-ahead) and `ListboxSelect` / `CountryPicker`; ~20 hand-rolled menus migrated; Overall Match badge + breakdown (cards, dashboard, job detail) from the database's own columns; real Dashboard saved heart; job form (catalogue location pickers + optional specialty); service-areas editor, availability windows, specialties under trades; Grid default audit (3 views, all Grid).
- **Left as-is on purpose:** the installer sidebar's hover-driven mode menu (already a fixed body portal). The ~60 native `<Select>`s that were left here were migrated in the follow-up session below.
- **Cross-browser:** Chromium in this session; Chromium and WebKit in the follow-up below. Firefox will not launch on this machine.
- **Open:** specialty catalogue (product-approved names), `e2e/installer-jobs-work.spec.ts` untouched and not run, My Work still linear in one installer's own history (documented), types-generation CLI vs postgres-meta version.

---

## Session — Installer Batch 1B follow-up: availability tri-state, website-wide Select, clean migrations, dynamic-SQL review

**Date:** 2026-10-07 · same branch, still UNCOMMITTED, no PR, final Playwright E2E not run, Batch 2 not started.

- **Availability is three-state** (available / unavailable / NOT DECLARED). `profiles.availability_updated_at` is the declaration marker; the stamp trigger now also fires on the first explicit write (`BEFORE UPDATE OF available_for_work … WHEN changed OR never declared`), so a first "unavailable" is recorded. Overall Match reads the three-way state: NOT DECLARED gives `availability_points` NULL / `availability_not_declared` (no points, never "unavailable"); the UI says "Not specified", links to where it is set, and the percentage is points earned out of 100. **The UNKNOWN scoring rule is provisional pending product confirmation** (alternative: re-scale over 85). Frontend derives the state in one place (`lib/profile/availability-state.ts`); the badge and control are three-state.
- **Every owned dropdown is the shared system.** `Select` (59 call sites / 31 components) is rebuilt on `ListboxSelect` + `FloatingMenu` with a hidden native `<select>` as the form-value carrier; the `appearance: base-select` workaround is deleted. A real-browser pass found and fixed one real bug (a disabled "Choose…" placeholder that is the current value stranded keyboard focus). Docs: `docs/frontend/dropdowns-and-selects.md`.
- **Migrations squashed (uncommitted chain only).** The V1 match (`job_match_scores`, `caller_service_location`, `caller_trade_keys`), the `open_job_opportunities_ranked` view and an interim `caller_has_service_location` were created and then dropped by `20261007090005`; they are removed from `…090003` (now `place_catalogue`) and `…090006` (now `my_work_paging`), and the retire block is gone. Proven schema-identical (`pg_dump` of `public` + `app`, 22 696 lines, differs only by pg_dump's random `\restrict` token). Committed history is untouched.
- **Dynamic SQL reviewed.** Every interpolated item classified (zero unsafe); the LIMIT is now a bind parameter; free-text inputs are length-bounded; pgTAP `77` (61 tests) enforces structure and hostile values. No performance change (5.8–6.9 ms per page at 50 000 open jobs).
- **Cross-browser:** Chromium and WebKit exercised; Firefox is downloaded but will not launch on this machine (Windows side-by-side error), so it is unverified.
- **Search is indexed (follow-up, same day).** Free-text search was a leading-wildcard `ILIKE` read over the whole open set (~415 ms at 50 000 jobs). `pg_trgm` was already enabled; added two partial trigram GIN indexes on open jobs (`ix_jobs_open_title_trgm`, `ix_jobs_open_description_trgm`) and expressed the organization-name branch as a bound `uuid[]` of matching organization ids so one `BitmapOr` can combine all three. Semantics unchanged (pgTAP proves equality with the original expression). Rare / no-result / Arabic-rare searches are now 0.5–0.9 ms at 50 000 jobs (was 400–460 ms). Exact counts of very broad terms stay O(matches). pgTAP `77` grew to 81 tests. **Product decisions recorded:** unknown availability is NOT re-scaled (max 85 until declared); Firefox is blocked by this machine and must be verified in CI or elsewhere.
- **Newest + publication integrity (follow-up, same day).** Governorate dropdown capped at the shared 256 px (`FloatingMenu` now has a real `maxHeight`; the sizing middleware's inline max-height was overriding the class). Newest verified as `published_at DESC, id DESC` in the code, the database and the UI (cursor chain, ties, edited-old-job, search + filters). Found that `published_at` could be NULL on an open job (it then sorted first and broke Oldest and the cursor); closed with `20261007090007`: a CHECK for open / awarded / closed / completed, an immutability guard (published_at can be set once, NULL → value, and is then neither cleared nor changed; cancelled is legal before and after publication), an inline created_at backfill (0 rows locally; no helper function left in the schema). pgTAP `78`, `79`.
- **Open:** the product-approved specialty catalogue (no names seeded anywhere); Firefox verification in CI / another machine.

## Session — Post-rollout cleanup of canonical password auth

**Date:** 2026-09-28 · **Branch:** `chore/post-auth-rollout-cleanup` (from `main` @ `233b738`) · PR to `main`; not merged; nothing deployed; hosted Supabase/Cloudflare/Vercel untouched; no migration.

- **Context:** PR #66 merged; Production smoke tests passed for General (Email + Password) and Installer (Phone + Password).
- **Code comments:** "isolated preview" / "this preview" / "unreviewed preview" wording in canonical auth code (`app/auth/*`, `features/auth-password-preview/*`, `server/actions/auth-password-preview.ts`, `server/actions/registration.ts`, `lib/supabase/{admin-server,recovery-grant}.ts`, `lib/env`, i18n namespace headers) now says "canonical password auth". File/module names, the `AUTH_PASSWORD_PREVIEW_GRANT_SECRET` env var and the `aladdin_pw_preview_password_set` flag are kept (hosted config + stored data).
- **User-visible copy:** `/home/settings` and `/b2b/settings` told email accounts "Aladdin has no passwords… nothing to reset" (EN + AR). Replaced with email + password copy; unit + E2E assertions updated. No logic change.
- **Docs:** current-policy "passwordless" lines in ~20 supporting docs marked *Superseded by the canonical password-auth rollout on 2026-09-28*; `installer-phone-auth.md` no longer calls installers "the exception to the passwordless model"; `.env.example` documents the auth secrets as required. Earlier entries in this log that describe the passwordless model are history and are superseded by this rollout.
- **Audit (no deletion):** route table + legacy-code classification in `docs/frontend/auth-password-preview.md §Post-rollout audit`. Dead: legacy `features/auth/sign-in-form.tsx`, `features/auth/sign-up-form.tsx`, `requestSignUpOtp` / `verifySignUpOtp`, `auth.passwordless`. Compatibility: `/auth/recovery`, `/auth/verify`, `/preview/auth-password/migrate`; `/preview/auth-password/change-password` is the only authenticated change-password flow.
- **Open:** `DESIGN.md` (§ passwordless line) and `design/COMPONENT_INVENTORY.md` (OTP field row) still state the passwordless rule — left untouched because any edit there is a design-system PATCH release (`design/GOVERNANCE.md`: version bump + CHANGELOG + tokens); do it through that process. Delete category-C code in a dedicated PR; remove legacy redirects after ≥ 90 days; move change-password into Settings (product decision); remove the old Supabase preview Redirect URL once in-flight recovery emails have expired.

---

## Session — PR #66: main merged in; installer phone link kept on canonical `/auth/sign-in`

**Date:** 2026-09-28 · **Branch:** `feature/canonical-password-auth` (PR #66) · Not merged to `main`; nothing deployed; hosted Supabase/Vercel untouched.

- **Merge:** `origin/main` @ `52bee52` (PR #67, installer phone + password auth) merged into the branch. Conflicts: this log and `RUNTIME_STATE.md` (both sides kept, newest first); `app/auth/sign-in/page.tsx` (resolved to `PasswordSignInForm`, then fixed below).
- **Installer entry kept:** `PasswordSignInForm` gains the secondary link «صنايعي أو فني؟ سجل الدخول برقم الهاتف» / "Installer or technician? Sign in with your phone number" → `/installer/sign-in` (reuses `auth.installerPhoneSignIn`; Arabic copy updated). `app/auth/sign-in/installer-sign-in-href.ts` forwards `?next=` only when `sanitizeNext` accepts it unchanged; otherwise the plain link. Installer routes, actions, alias model, sign-out routing and redirects unchanged. "Tradespeople & Technicians" stays selectable in `/auth/sign-up`.
- **Validation:** typecheck ✓ · lint 0 errors (1 pre-existing warning) · unit 148 files / 1839 ✓ · `next build` ✓ · Playwright desktop against local Supabase: `installer-phone-auth` 12 passed + 2 failed only in the spec's `docker exec … -F '|'` helper under Windows `cmd.exe` (UI steps passed; the same DB assertions verified manually) · `auth-password-preview` 21/22 — the failing refresh test (pre-existing in `ef2a69f`) re-fills the form without the now-required Full Name.

---

## Session — Approved installer previews preserved on a clean promotion branch

**Date:** 2026-09-28 · **Branch:** `feature/installer-experience-promotion` · Based on `origin/main` `52bee525d1e705a9272308e127dc61048475c3a0` · No production installer route changed; nothing deployed or merged.

- **Preservation:** isolated the approved installer preview presentation in a separate Git worktree so the unrelated dirty password-auth/Supabase changes on `feature/auth-password-preview` remained untouched. The approved installer commits were already durable, so no additional safety snapshot commit was required.
- **Scope:** preserved `/preview/installer-dashboard`, `/preview/installer-job-opportunities`, `/preview/installer-my-work`, `/preview/installer-network`, `/preview/installer-reviews`, and `/preview/installer-account`, including the shared installer shell/sidebar/topbar/search, fixtures, tests, approved assets and their provenance records.
- **Main reconciliation:** retained the latest `origin/main` auth test hooks in `installer-topbar.tsx` while carrying forward the approved preview presentation. Explicitly excluded the old `/installer-job-opportunities` production route and all password-auth, Supabase, backend, admin, supplier, and unrelated application changes.
- **Validation:** frontend typecheck ✓ · lint 0 errors (one pre-existing `sidebar-shell.tsx` hook warning) · targeted installer tests 22/22 ✓ · production build ✓ · documentation links and final diff checks recorded after this entry.
- **Browser QA:** all six preview routes loaded from the clean worktree in Arabic RTL with the approved installer sidebar and topbar/search, meaningful content, no broken images, no Next error overlay, and 0 console errors.

---

## Session — mask_email audit decision; phone accounts kept out of the email password-migration flow

**Date:** 2026-09-28 · **Branch:** `claude/vigilant-cori-471vck` · Not merged; no PR; nothing deployed; hosted Supabase not inspected or touched.

- **QA:** all 35 E2E failures on this branch reproduce identically on `origin/main` `e6c75d3` (same test, same failing line; desktop + mobile, with the local DB reset to the base migrations): stale legacy-wizard waits, the mobile workspace-switcher selector, a stale sign-out selector, the installer-dashboard hidden-name selector, and Turnstile blocked in the sandbox. Not fixed here (out of scope).
- **Audit → decision:** `app.mask_email` (the only change in `20260927090001`) and `userFacingEmail()` cover different paths — SQL RPCs vs. `auth.getUser()` — and stay together. Migration SQL unchanged (function definition md5 identical); header + `COMMENT ON` wording now say Installer/Technician phone authentication. pgTAP `64` also pins the four callers' response shapes and checks `org_members_list` end to end.
- **Exposure fixed:** `/preview/auth-password/migrate` passed the raw alias to a client component (runtime-confirmed). `redirectPhoneLoginAccount` in `server/actions/auth-password-preview.ts` now runs in `migrationEligibility`, `requestMigrationCode`, `completeMigration` and `changePassword`: alias accounts go to `/home/settings` (app access) or `/onboarding`. Chosen because no account/security or password destination exists, `/home/settings` is the canonical personal account page (it already hides the alias), and it enforces the same onboarding gate — no loop.
- **Settings copy:** `/home/settings` and `/b2b/settings` said "Aladdin has no passwords… one-time code" to phone + password accounts too (now the redirect target). The page picks `signInMethod` on the server (`isCraftsmanLoginAlias`); phone accounts see phone + password copy and no "change it from your profile" hint. Found: a profile phone edit does not change a phone account's sign-in number (documented as a limitation, not changed).
- **Documented, not built:** raw auth identifiers are internal; future phone-OTP/social accounts may have no usable email.
- **Validation:** typecheck ✓ · lint 0 errors · unit 1788/1788 · pgTAP `64` 13/13 · Playwright installer-phone-auth 24/24, account-registration 13 + 1 skipped (by design), password-preview migration 4/4 (the other 26 preview tests are Turnstile-blocked in this sandbox, identical on `origin/main`).

---

## Session — Installer phone + password routes promoted to permanent

**Date:** 2026-09-27 · **Branch:** `claude/vigilant-cori-471vck` · Not merged; no PR; nothing deployed; hosted Supabase untouched; no schema/migration change.

- **Naming:** `installer` is canonical (DB persona `installer_technician`, "Installer/Technician Pilot", `installer-dashboard`/`installer-home`); `craftsman` only existed in the temporary code. Routes `/installer/sign-up`, `/installer/sign-in`; code in `features/installer-phone-auth`, `server/actions/installer-phone-auth.ts`, assets `public/installer-auth/`. Kept on purpose: `temporaryCraftsman` i18n keys, `Craftsman*` identifiers, alias domain and stored `registration_source` value.
- **Compatibility:** `/temporary/craftsman/{sign-up,sign-in}` → 308 to `/installer/*` (`next.config.ts`), query kept. No duplicate pages.
- **Entry points:** production/local homepage installer audience tile → `/installer/sign-up`; staging homepage installers role dialog → `/installer/sign-up`; all other roles unchanged. Shared `/auth/sign-in` gains a secondary link "صنايعي؟ سجّل الدخول برقم الهاتف" forwarding an explicit, re-validated `next`.
- **Session rules:** `signOut` sends a phone-alias account to `/installer/sign-in` (identity read before sign-out), every other account to `/auth/sign-in`. Protected-route redirects unchanged (`/auth/sign-in?next=…`) — no route is installer-only, so no guessing. Middleware bounces signed-in visitors off `/installer/sign-*` like `/auth/*`. Installer sign-in applies the exact `verifyEmailOtp` `next` rule.
- **Docs:** feature doc → `docs/frontend/installer-phone-auth.md` (stub left at the old path for historical links); PRODUCT_DIRECTION_GUIDE + ARCHITECTURE_GUIDE record the permanent, role-specific exception.
- **Validation:** typecheck ✓ · lint 0 errors · unit 1781/1781 · build ✓ · Playwright: installer-phone-auth, account-registration, registration-persona all green (desktop + mobile). Also ran shared/individual/business onboarding, account-workspace-model, installer-dashboard, recovery-replay: 35 failures, all pre-existing — the same 15 desktop failures reproduce identically on the unmodified base (stashed comparison), plus the known installer-dashboard mobile selector issue.

---

## Session — Temporary craftsman auth: visual calibration to the reference proportions

**Date:** 2026-09-27 · **Branch:** `claude/vigilant-cori-471vck` · Visual-only; no auth/validation/database/consent/legal/route change; not merged; no PR; nothing deployed.

- Desktop recalibrated to measured reference geometry at 1440 (card ≈ 250px from the right edge, max 540px; headline ≈ 112px from the left, 48px; benefit type/tiles reduced; artwork at natural cover scale — the lowest the supplied image can sit without uncovering the top — slid so the craftsman sits between headline and card).
- 1024–1279: breakpoint-specific composition (artwork repositioned, columns narrowed) so the card no longer covers the craftsman's face.
- Mobile: compact reference rhythm on a subtle cool Lapis-tinted surface (no gradient/card/shadow), 64px fields, 56px CTA; tablet+ sizes unchanged.
- "نسيت كلمة المرور؟" NOT restored: the only existing recovery flows (`/auth/recovery`, `/preview/auth-password/forgot-password`) are email-based and cannot reach phone/alias accounts — reported for a product decision.
- Validation: typecheck ✓ · lint 0 errors · unit 1759/1759 · clean build ✓ · Playwright craftsman + account-registration + registration-persona 37 passed / 1 skipped (by design) · no horizontal overflow at 390×844, 430×932, 768×1024, 1024×768, 1440×900.

---

## Session — Temporary craftsman auth: final visual refinement

**Date:** 2026-09-27 · **Branch:** `claude/vigilant-cori-471vck` · Visual-only; no auth/validation/database/consent/legal change; not merged; no PR; nothing deployed.

- Supplied chart tile replaces the stand-in (stand-in code removed). Desktop/tablet corner logo removed (mobile branding kept).
- Desktop card enlarged (580px max, 72px fields, 64px CTA, 42px heading, more internal spacing); left content scaled up (headline to 68px, lede, benefit titles/bodies, 76px tiles, 30px row gap). A 1024–1279 step keeps the same composition one size smaller.
- Mobile: the intro tint flows into the white form area as one surface (no floating card); compact illustration; taller fields; more space around consent and above the CTA; link separated.
- Validation: typecheck ✓ · lint 0 errors · unit 1759/1759 · clean build ✓ · Playwright craftsman + account-registration + registration-persona 37 passed / 1 skipped (by design) · no horizontal overflow at 390×844, 430×932, 768×1024, 1024×768, 1440×900.

---

## Session — Temporary craftsman auth: final visual pass with the approved assets

**Date:** 2026-09-27 · **Branch:** `claude/vigilant-cori-471vck` · Not merged; no PR; nothing deployed; hosted untouched; no database or legal change.

- Replaced the interim generated artwork with the supplied assets (desktop worksite hero, two mobile illustrations, three benefit tiles split from the supplied sheet). Generated SVGs deleted. No supplied chart tile — stand-in kept and flagged.
- Desktop matched to the reference's hierarchy: headline + benefits flush to the outer (left) edge over the sky with larger type and spacing, icons at the outer edge, the artwork's craftsman between text and card, card at the inline start. Tablet: the scene as a photo header with the card rising over it. Mobile: logo + supplied illustration intro, full-width raised form sheet filling the screen, generous group spacing; sign-in heading on mobile is "مرحبًا بعودتك" (desktop card keeps "تسجيل الدخول").
- Validation: typecheck ✓ · lint 0 errors · unit 1759/1759 · build ✓ · Playwright craftsman + account-registration + registration-persona 37 passed / 1 skipped (by design) · no horizontal overflow at 390×844, 430×932, 768×1024, 1440×900.
- Still open for separate decisions: migration `20260927090001` (mask_email) vs. app-level filtering; the hidden `pilot` consent receipt; placeholder Terms/Privacy pages.

---

## Session — Temporary craftsman auth: UI revision to the approved composition

**Date:** 2026-09-27 · **Branch:** `claude/vigilant-cori-471vck` · Not merged; no PR; nothing deployed; hosted untouched.

- **UI:** rebuilt the page shell (`craftsman-auth.module.css`, tokens only) to the approved composition — desktop: worksite backdrop, card at inline start, craftsman standing on the bottom edge, headline + benefits at inline end, lapis/navy/lumen bands; tablet: card + figure below; mobile: illustrated header (brand, craftsman in a halo, badges, bands) with the form on a raised sheet. Dashed placeholder removed. Interim original SVG artwork (`public/temporary/craftsman/`) behind replaceable slots.
- **Typography:** headings moved from Reem Kufi at tight line-height (clipped marks) to Readex Pro bold at 1.35–1.45; the page brand uses the shared emblem with the name in Readex (the shared wordmark is `leading-none`). Radii stay on the 14px token.
- **Copy:** pilot sentence removed from consent ("أوافق على شروط الخدمة وسياسة الخصوصية."); password hint/error "يجب أن تتكون كلمة المرور من 10 أحرف على الأقل". The `pilot` receipt is still recorded (DB requirement) — flagged.
- **Migration `20260927090001` review requested:** analysis reported; migration unchanged pending decision.
- **Validation:** typecheck ✓ · lint 0 errors · unit 1759/1759 · build ✓ · Playwright craftsman 12/12 (desktop + mobile), account-registration + registration-persona 25 passed / 1 skipped (by design) · no horizontal overflow at 1440/834/390.

---

## Session — Temporary craftsman phone + password auth (Option B)

**Date:** 2026-09-27 · **Branch:** `claude/vigilant-cori-471vck` · **Base:** `main` @ `e6c75d3`. No PR. Nothing deployed; hosted Supabase untouched.

- **What:** TEMPORARY entry point for installer/technician accounts: `/temporary/craftsman/sign-up` (name, phone, password, consent, Turnstile; no OTP/email/username/role) and `/temporary/craftsman/sign-in` (phone + password). Creates an ordinary `professional / installer_technician` account through the existing RPCs and lands on `/home`. Product-owner approved (Option B); recorded in PRODUCT_DIRECTION_GUIDE / ARCHITECTURE_GUIDE change history. Full design: [temporary craftsman auth](../frontend/temporary-craftsman-auth.md).
- **Identity:** canonical E.164 via `toCanonicalPhone` → internal undeliverable login alias `p<digits>@craftsman-login.aladdin.invalid` on the existing Supabase email identity (`email_confirm: true`, `app_metadata.registration_source = temporary_craftsman_password_flow`). No schema change to any table. Alias hidden via `userFacingEmail()` (identity menu, `/home/settings`, `/b2b/settings`, onboarding contact) and `app.mask_email` (migration `20260927090001`).
- **Initialization (as the user, under RLS):** `record_consent` ×3 → `onboarding_select_account_type(professional, installer_technician)` → `profile_set_phone` → `profile_set_username('craftsman.<8 random>')` (retried) → must be `access_ready`. Any failure after `createUser` signs out and deletes the user (cascade verified).
- **Security:** GoTrue bcrypt only; 10-char policy + weak-password rejection; Turnstile on sign-up; generic sign-in failure; logs carry step + error code only. Duplicate phone disclosed by product decision. Forgot password hidden (recovery is email-based).
- **Validation:** pgTAP 2452/2452 (65 files, clean start) · typecheck ✓ · lint 0 errors (1 pre-existing warning) · unit 1759/1759 · `next build` ✓ · Playwright against local Supabase with `E2E_TURNSTILE_STUB=1` + local Siteverify stand-in (challenges.cloudflare.com is blocked here): `temporary-craftsman-auth` 12/12 (desktop + mobile), `account-registration` 14/14, `registration-persona` 12/12, `installer-dashboard` desktop ✓, mobile ✗ — **pre-existing**, reproduced on unmodified `e6c75d3` (first `Hossam` match is the hidden desktop sidebar label).
- **Not done / open:** hosted migration preflight and Vercel secret check (no credentials; `api.supabase.com`/`api.vercel.com` blocked by this environment's network policy); hosted needs `20260924090001`–`…090013` + `20260927090001`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; approved imagery (placeholder slots in `features/temporary-craftsman-auth/assets.ts`); generated username not user-editable (no product UI); password reset for these accounts needs an admin path.

---

## Session — Canonical password auth promotion (`/auth/*`)

**Date:** 2026-09-27 · **Branch:** `feature/canonical-password-auth` · **Base:** `main` @ `e6c75d3`. PR to `main` opened, **not merged**; no deploy; no hosted Supabase / Cloudflare / Vercel change.

- **Routes:** the tested password flow now serves `/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password{,/verify,/reset,/success}`, `/auth/finish-registration` (pages moved with `git mv`; same components/actions). The old `/preview/auth-password/*` URLs are server-side redirect stubs (sign-in forwards `next` only when `sanitizeNext` accepts it unchanged; finish-registration forwards only `reason=username_unavailable`). `migrate` / `change-password` stay under `/preview`; their fallback is `/auth/sign-in`.
- **Recovery path only:** `RECOVERY_FLOW_PATH` → `/auth/forgot-password` (cookie paths + `redirectTo`), `FINISH_REGISTRATION_PATH` → `/auth/finish-registration`. Recovery isolation, grant encryption, CAPTCHA scope and enumeration protections unchanged.
- **Preview banner + `previewBanner` key removed** (AR/EN); no user-visible "preview" wording.
- **Full Name** (first sign-up field, 1–80, server-authoritative) → `signUp()` user metadata `{display_name, locale}` (read by the existing `app.handle_new_user()`); after the OTP it is re-read from the verified user's metadata and confirmed via `profile_set_display_name` (failure logs the code only, never undoes the account). **No migration.**
- **Account type** is one shared `Select` (Coming Soon options disabled, localized "— Coming soon" suffix); server validation unchanged.
- **E2E:** `helpers/auth.ts` `signIn()` is now password-based (`E2E_PASSWORD`, stamped by `global-setup.ts` onto seeded `@example.test` identities with no password — local test DB only); new `registerWithPassword` / `selectAccountType` / `waitForCaptchaToken` helpers; `helpers/fixtures.ts` seeds confirmed accounts for specs whose subject is not registration (legacy onboarding steps, passwordless migration).
- **Validation:** see the PR description (typecheck, lint, unit, build, Playwright CAPTCHA-independent subsets). Turnstile-gated E2E cannot run in this sandbox (`challenges.cloudflare.com` blocked) — must run locally.
- **Open before merge:** add `https://aladdindecore.com/auth/forgot-password/reset` to Supabase Auth Redirect URLs; decide how existing passwordless accounts are told to use Forgot Password (the legacy OTP `/auth/recovery` still signs them in, unlinked); the binding project-memory guides (`CLAUDE.md`, `PRODUCT_DIRECTION_GUIDE.md`, `ARCHITECTURE_GUIDE.md`) still describe passwordless as canonical and need an approved update. Specs still waiting on the removed `/onboarding/profile` step (pre-existing, stale on `main` too) were not rewritten.

---

## Session — Staging-prep: application-scoped CAPTCHA (Cloudflare Siteverify)

**Date:** 2026-09-24 · **Branch:** `claude/tender-bell-h0ec72` · **Base:** `8fcb81c` (unmodified; `main` unmodified). No PR.

- **Security fix:** the preview's Create Account / resend / Forgot Password accepted any non-empty `captchaToken` (Supabase's `[auth.captcha]` is off, so nothing verified it). Now `frontend/src/server/auth/turnstile.ts` verifies every token with Cloudflare Siteverify, fail-closed, before Supabase Auth is called; `TURNSTILE_SECRET_KEY` is server-only. Sign In has no CAPTCHA (invisible widget and `NEXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY` removed). `[auth.captcha]` stays permanently off; canonical passwordless flows untouched.
- Mawan signed off: key `building_and_finishing_supplies_retailer`, EN *Building & finishing supplies retailer*, AR *موان* (already implemented; no migration).
- Validation: typecheck ✓ · lint 0 errors · unit 1700/1700 · build ✓ · pgTAP 2447/2447 · Playwright (no Turnstile): Sign-In-no-CAPTCHA 2/2, missing-token CAPTCHA 4/4, persona/onboarding/registration 37 passed + 1 skipped by design, profile 10/10. Cloudflare unreachable from the sandbox (HTTP 000) — Turnstile-dependent E2E not run here.

---

## Session — Staging-prep: Coming Soon DB enforcement + final trade labels (corrected)

**Date:** 2026-09-24 · **Branch:** `claude/tender-bell-h0ec72` · **Base:** `8fcb81c` (unmodified; `main` unmodified). No PR.

- **`20260924090013_coming_soon_account_types.sql`:** `onboarding_select_account_type` refuses a fresh selection of a Coming Soon type (Personal Account/consumer track, Engineer, Contractor — `app.coming_soon_account_types()`) with 22023 before any write; existing holders of that exact type (selected, declared, completed or canonical) may resume/re-select. Business types and active personas unchanged; no activation/membership change. A vitest parity test fails if the DB list and the frontend `comingSoon` set diverge.
- **Labels (keys unchanged, no data migration):** `foutek_installation` → Futec installation · تركيب فيوتك; `spray_paint_and_foundation` AR → رش دوكو وتأسيس دهانات. All 14 EN/AR labels are pinned by `trade-label.test.ts`; pgTAP `63_…` proves exactly 14 active + 7 inactive, `plastering_and_gypsum` active, `foutek_installation` unrenamed, all 14 selectable by a fresh Tradesperson.
- Tests `21`/`27`/`59`/`60` no longer freshly select a closed type (active type, legacy holder, or asserted refusal).
- Validation: pgTAP 2447/2447 (64 files) · db lint 0 errors · types identical · typecheck ✓ · lint 0 errors · unit 1663/1663 · build ✓ · Playwright (no Turnstile) 47 passed, 1 skipped by design.

---

## Session — Staging-prep: declared-persona lock + final trade labels

**Date:** 2026-09-24 · **Branch:** `claude/tender-bell-h0ec72` · **Base:** `8fcb81c` (unmodified; `main` unmodified). No PR.

- **`20260924090012_lock_declared_persona.sql`:** `individual_save_professional` is a profile-data writer, not an account-type switch. After the unchanged gate and type allow-list it resolves the caller's established persona (declared `prof_concrete_type`, else a professional canonical `primary_account_type`) and raises 42501 before any write if there is none (`select an account type first`) or if `p_concrete_type` differs (`the account type cannot be changed here`). Coming Soon types are unreachable through direct calls; `users.primary_account_type` is never written; signature/ACL/types unchanged. Persona selection stays with `onboarding_select_account_type`.
- Tests: new `61_declared_persona_lock_test.sql` (26); fixtures in `11`/`25` carry the declared persona; `39` §D selects the account type through the RPC instead of the track-only bypass.
- Labels: `painting` Painter / decorator · نقاش ودهانات; `spray_paint_and_foundation` Spray painting & surface prep · رش وتأسيس دهانات; `decorative_paints` Decorative finishes · تشطيبات ودهانات ديكورية; `astarji` Wood finishing & polishing (Astarji) · أسترجي وتشطيب أخشاب.
- Validation: pgTAP 2400/2400 (62 files) from clean reset · db lint 0 errors · types identical · typecheck ✓ · lint 0 errors · unit 1646/1646 · build ✓ · Playwright (no Turnstile) 47 passed, 1 skipped by design.

---

## Session — Staging-prep: registration persona assignment, workspace-independent profile settings

**Date:** 2026-09-24 · **Branch:** `claude/tender-bell-h0ec72` · **Base:** `8fcb81c` (`feature/auth-password-staging-prep`, unmodified; `main` unmodified). No PR, no merge, nothing applied to hosted Supabase or hosted Auth.

**Product decisions recorded (product owner, 2026-09-24):**
- **Locality** is removed from the profile-completion percentage *for now* — no locality/city UX or write path exists. `profiles.locality_id` and the locality concept are unchanged; it returns as an item with a real locality UX. (PRODUCT_DIRECTION_GUIDE, *Activation vs. Verification*.)
- **Registration account type is authoritative for personas**: Tradespeople / Sales become the declared persona at verified registration; Sales gets no membership or capability; Showroom/Supplier/Manufacturer/Importer record the intended `org_type` only and create no organization. (PRODUCT_DIRECTION_GUIDE, *Registration account type: persona vs. intended business*.)

**Database — `20260924090011_registration_persona_assignment.sql`:** `onboarding_select_account_type` writes `individual_onboarding.prof_concrete_type` for professional-track choices (never `users.primary_account_type`; never over a different canonical persona or a submitted declaration). New internal `app.effective_persona` (declared ?? canonical) scopes `user_activities_set` and `my_profile_completion()`. Completion asks for `organization_activities` only from `org.manage` holders. Idempotent backfill. `my_registration_state()` untouched.

**Frontend:** `/settings/profile` (AppShell/AppHeader, no workspace prerequisite) renders the existing `IdentityCard`; checklist identity links and the no-workspace terminal point there.

**Tests:** new pgTAP `60_registration_persona_assignment_test.sql` (145 assertions; every active registration type reaches 100% through real RPCs); `59_…` no longer fakes the declared persona. Unit: route guard + link-reachability tests; server-action tests for Coming Soon refusal and server-side staging. E2E: new CAPTCHA-free `registration-persona.spec.ts` (canonical passwordless sign-up + real account-type/username steps); the 7 stale legacy-wizard assertions in `shared-onboarding` / `account-registration` rewritten to the direct-entry contract; `profile-completion.spec.ts` (Turnstile-gated) extended with persona assertions.

**Validation:** `db reset` ✓ · pgTAP **2372/2372 (61 files)** · `db lint` 0 errors (4 pre-existing warnings) · `database.types.ts` regenerated — byte-identical (no public signature change) · typecheck ✓ · lint 0 errors (1 pre-existing warning) · unit **1646/1646** · production build ✓ · Playwright: new `registration-persona` 12/12 and rewritten `shared-onboarding` + `account-registration` 25/25 (1 skipped by design), desktop + mobile. Curated desktop run of 11 registration/onboarding/workspace specs: 38 passed, 44 failed — **18** wait for a Turnstile token (`challenges.cloudflare.com` denied by the sandbox proxy), **21** register through a helper that waits for the removed `/onboarding/profile` wizard step (base `8fcb81c` already routes to `/onboarding/account-type`; this branch does not touch onboarding routing), **5** fail identically on an untouched build of `8fcb81c` (verified in a separate worktree: `account-workspace-model:264`, `pilot-uat-round-1:118/177/240`, `auth-password-preview` "abandon and resume").

**Remaining blockers:** see the final report of this session (registration E2E needs a network where Turnstile loads; legacy-wizard specs; trade label copy review; Mawan key sign-off; hosted Confirm-email unverified; `individual_save_professional` still lets a professional change their own declared type via direct RPC — pre-existing).

---

## Session — Staging-prep: real-DB validation + profile-completion UI

**Date:** 2026-09-24 · **Branch:** `claude/tender-bell-h0ec72` · **Base:** `8fcb81c` (`feature/auth-password-staging-prep`, unmodified).

**Database — validated against a real local Postgres for the first time.** `supabase db reset` (pinned CLI 2.110.0) applies all 70 migrations. The first full `supabase test db` run was red; every failure was root-caused:

- **Real bugs in the staging-prep migrations** (fixed): `ck_audit_action_known` never gained the five new audit actions, so every new write RPC — including `profile_set_username`, the mandatory registration step — raised 23514 (`20260924090009`); `my_profile_completion()` raised 22P02 on its first call (`v_missing || 'key'` resolved as array||array) and could never reach 100% (it required `user_activities` from Tradespeople/contractors/designers, who have no persona activities, and counted `locality`, which nothing can write) — fixed in `20260924090010`.
- **Stale pre-existing pgTAP fixtures** (updated, not weakened): five files asserted registration sub-states Increment 7 removed; seven used trades Increment 3 retired as "any active trade"; one counted storage policies before the avatars bucket existed.
- **New** `59_staging_prep_profile_completion_test.sql` (49 assertions) for what `58_…` did not cover.

Result: **2225/2225 across 60 files, from a clean reset.** `db lint`: 0 errors (warnings are the 3 pre-existing plus one unused-variable style warning in `organization_activities_set`). `database.types.ts` regenerated with `supabase gen types --local` and diffed against the temporary hand-written block: no schema mismatches.

**Frontend.** Registration account type is a 9-card `ChoiceCard` grid. `TradeSelector` no longer silently deletes retired trades on save (whole-set write). Profile completion UI: identity card (explicit display-name confirmation, libphonenumber-js country picker, react-easy-crop avatar with the pending→ready ownership model), `Complete your profile` card driven only by `my_profile_completion()`, persona subtypes on `/home/profile/edit`, org subtypes on `/b2b/settings`, labels for the 14 active trades. Password-registration E2E updated for username + account type; new `profile-completion.spec.ts`.

**Validation:** typecheck ✓ · lint 0 errors (1 pre-existing warning) · unit 1621/1621 ✓ · production build ✓ · Playwright: new profile/9-card specs 10/10 on desktop + mobile. **Not runnable here:** every test that submits registration — the sandbox egress proxy denies `challenges.cloudflare.com` (real Turnstile). `account-registration`/`shared-onboarding` show the same 7 failures on an untouched build of `8fcb81c` (pre-existing, stale legacy-wizard expectations).

**Unfinished / blockers before PR:**
1. Registration-driven E2E (golden path, `username_pending` recovery, direct entry) must run where Turnstile loads.
2. **Design gap (not changed):** account type at registration is intent only, so a new Tradesperson is `access_ready` with `primary_account_type = NULL` — lands on the consumer home, cannot open the professional editor, and `user_trades_set` refuses them.
3. An org-less business account cannot reach any identity-editing surface (`/home/settings` needs a personal workspace, `/b2b` an organization).
4. Dropping `locality` from completion needs product sign-off; the 14 trade labels need copy review.
5. Hosted staging unverified (no credentials): runbook says Confirm email **off**, Architecture B needs it **on**.

---

## Session — Promote the approved installer dashboard and wire production reads

**Date:** 2026-09-20 · **Branch:** `claude/aladdin-craftsman-redesign-0bb1b2` · **Base:** `2393334`.

Promoted the approved `/preview/installer-dashboard` composition into the real
installer account surface at `/home`. The home layout now selects the new shell
only for `installer_technician`; consumers, engineers, designers, contractors,
and salespeople retain their existing personal shell and dashboard. Installer
subroutes keep the same shell, working navigation, workspace switcher, locale,
theme, sidebar preference, account links, and server-action sign-out.

The production dashboard consumes the existing caller-scoped Supabase reads for
open opportunities, assignments, points, reviews, network organizations, and
profile state. No user id crosses the query boundary and no RLS or schema change
was required. Reference-only claims without backend authority were deliberately
not promoted: match percentages, distances, unread messages, referral bonuses,
reward tiers, brands, and training records are replaced by real data or explicit
empty states. Decorative job photography is not described as record media.

Also repaired the shared Playwright OTP helper to type across the canonical
six-box control instead of attempting to fill all six digits into the first
one-character input. Added a production E2E for the Hossam installer identity.

**Validation:** frontend typecheck passes; lint has zero errors and the existing
`sidebar-shell.tsx:160` hook-dependency warning; focused dashboard/navigation
tests pass 49/49; the corrected opacity utility is covered and the full unit
suite passes 1,465/1,465; production Next.js build completed as part of Playwright; the targeted
real-OTP Edge run passes 1/1 against local Supabase and confirms the production
dashboard, real navigation, zero page errors, zero failed application assets,
and no preview-only match/distance/message claims. No database migration was
added. Before deployment, the documented safety gate found staging five existing
`main` migrations behind; a private ACL-restricted snapshot was taken outside Git,
the exact five-migration dry run was reviewed, and staging was pushed to full
parity. All 27 hosted demo identities then passed the repository verifier and the
pre/post business and Storage row counts were identical. Vercel deployment remains
the next step in this session.

---

## Session — Promote landing preview to staging only

**Date:** 2026-09-19 · **Branch:** `codex/landing-staging-promotion` · **Base:** `dc2ec12`.

**Purpose:** Promote the redesigned landing page (currently at `/preview/landing`) to `/` on staging
only, preserving production `/` unchanged. Five supplied videos with thumbnails and metadata added.

**Changes:**
- `frontend/src/app/page.tsx`: staging-only environment switch — when
  `NEXT_PUBLIC_APP_ENV === "staging"`, `/` renders `LandingMotion > LandingHero +
  LandingEcosystem`; production and local render existing LandingV2.
- `frontend/public/preview/landing/videos/`: five video files (`1.mp4`–`5.mp4`)
  with thumbnails (`1.jpg`–`5.jpg`) copied from the supplied downloads.
- `frontend/src/features/landing-preview/landing-video-content.ts`: bilingual
  titles, descriptions, durations, and category labels for all five videos.
- `frontend/src/features/landing-preview/landing-videos.tsx` + `.module.css`:
  new `LandingVideos` component with working `<video>` playback, thumbnail grid,
  play button overlay, duration badge, and a gallery dialog for "View all videos".
- `frontend/src/app/page.test.tsx`: homepage routing tests verifying staging
  renders the preview hero (with `data-landing-preview-part="Header"` and five
  `data-content-slot="video"` slots) while production/local render LandingV2.
- CSS refinements in `globals.css`, `landing-ecosystem.module.css`,
  `landing-footer.module.css`, `landing-hero.module.css`: shared container
  alignment via `--landing-preview-container-max`/`--landing-preview-gutter`,
  hero artwork crop from top, ecosystem/footer padding and typography.
- `landing-details.tsx`: removed "videos" dialog variant (videos now play inline).

**Preserved:** four pre-existing dirty CSS files retained with their changes.

**Validation:** `pnpm --filter @aladdin/frontend typecheck` clean; `pnpm --filter
@aladdin/frontend lint` 0 errors (1 pre-existing `sidebar-shell.tsx` hook warning);
`pnpm --filter @aladdin/frontend test` 1468 passed (124 files); `python
scripts/check_doc_links.py` 982 links, 0 broken.

**Staging-only scope:** production `/` remains on LandingV2; no redirect, no
middleware change, no database change, no deployment. `/preview/landing` remains
available.

---

## Session — Round the visible hero artwork

**Date:** 2026-09-19 · **Base:** `3202456`.

Applied a preview-local rounded clip to the visible image rather than its larger
transparent canvas, removing the remaining angular header-cutout edge. No source
image, content or production stylesheet changed. Edge screenshot inspected at
1488px; 834px overflow check passed. Typecheck and `git diff --check` pass.
The four unrelated dirty CSS files remain preserved. No deployment.

---

## Session — Implement approved aligned preview header

**Date:** 2026-09-19 · **Branch:** `main` · **Base:** `9afac18`.

**Scope:** user approved the cream single-row header mockup. Extracted existing
hero header presentation into preview-local LandingHeader with canonical controls,
the original logo, seven navigation entries, a native FAQ disclosure and a mobile
menu. Existing hero copy/artwork/CTA remain; CSS crops the obsolete upper cutouts.
No production route, global styles or business logic changed. Four pre-existing
dirty CSS files preserved and excluded from this commit.

**Validation:** typecheck passed; lint zero errors with existing sidebar hook
warning; three preview tests passed with the existing simulated-DOM image warning.
Edge screenshots inspected in AR/EN at 1488px and mobile 390px. All desktop header
groups have identical y=64px center. Mobile disclosure opens, selection closes it,
no overflow. FAQ opens and Escape closes it. `git diff --check` passed.

**Deferred:** final visual review and homepage promotion remain separate. Approved
videos/testimonials are still missing; no new hero video added. No push/deployment.

---

## Session — Add preview motion and readable mobile composition

**Date:** 2026-09-19 · **Branch:** `main` · **Base:** `2393334`.

**Request / implementation:** inspected nine frames from the supplied local
Pinterest MP4 (25.386 seconds). Added masked title entrances, once-per-visit
staggered section cards and restrained hover feedback inside the preview wrapper.
Mobile hero now has readable text/navigation/touch controls over the existing
artwork. Browser APIs provide progressive enhancement and preference-change cleanup;
no new dependency or production-route modification. Existing unrelated dirty CSS
is preserved and excluded from the commit.

**Validation:** `pnpm --filter @aladdin/frontend typecheck`, lint (zero errors,
existing sidebar hook warning), focused preview/query tests (10 passed; simulated
DOM image geometry warning). Edge rendered screenshots inspected at 1440 and 390px
in both locales. No horizontal overflow or page errors. English consumer-first
order confirmed. Five card animations observed while scrolling; reduced-motion
produced zero. Documentation references retain their existing valid paths.

**Pending:** approved media/testimonials remain missing and explicitly labelled;
final visual approval and promotion to `/` remain separate user decisions. No push
or deployment. Screenshot evidence is in the session visualization directory.

---

## Session — Bound the preview hero during browser zoom-out

**Date:** 2026-09-19 · **Branch:** `main` · **Base:** `6da26c6`.

**Cause / fix:** the uncapped hero container grew with the CSS viewport, and
its cqw-sized contents grew along with it, cancelling zoom-out. A first 1440px
cap fixed the mismatch but the user requested less desktop whitespace. The final
route-local width module shares a 2560px bound across hero/body/footer, with 24px
body gutters. Process order now stays visually consumer-first left-to-right in
both locales, retaining correct Arabic text direction and illustration identity.
Preserved the four pre-existing dirty CSS files, including the current hero crop.
Only the preview hero and documentation are included in this fix.

**Validation:** live browser at 4096px layout width reproduced hero/body widths
4086/1312 before the correction. At 1753px, the final expanded layout measures
1743px hero / 1695px body, eliminating the narrow column. This tests CSS widths
by zoom-out; browser chrome zoom itself was not automated. At 1440 and 390,
the hero remains fluid (1430 and 380px), without horizontal overflow. Screenshots
confirm centered alignment. Typecheck and five focused tests pass; lint has only
the pre-existing sidebar dependency warning. Production `/` is unchanged by this
session. Missing media/testimonial content and visual approval remain deferred.

## Session — Match the complete reference block in the landing preview

**Date:** 2026-09-17 · **Branch:** `main` · **Base:** `cb7616a` (340 commits).

**Decision / scope:** the user's latest cropped screenshot supersedes the earlier
inspiration-only treatment. Rebuilt the isolated post-hero block as six process
positions, five role cards, five video slots, nine supplied logos, three story
slots, one compact product CTA, and a four-column footer. Navy/gold/cream tokens,
existing fonts/icons, and current terminology remain authoritative. Removed the
old duplicate bands from the preview composition. Production files are unchanged.

**Visual verification:** inspected real-browser full-page captures at 1440px
(Arabic and English), 390px (Arabic), and 834px (English). Compared desktop section
proportions with the 614×675 reference, then adjusted process whitespace, role
headers, video badge position/play treatment, and logo canvas cropping. Desktop
CTA is 144px high and footer approximately 170px; role cards are 248px high,
video thumbnails 16:10, logo boxes 80px high, and story cards 168px minimum.
Mobile has no horizontal overflow and all images load. Current icons replace the
old illustrations; existing product artwork replaces the old purple device art.

**Validation:** typecheck passes; lint has zero errors and the existing
`sidebar-shell.tsx:160` dependency warning. Five focused preview/production hero
tests pass; the DOM test emits a CSS-less next/image size warning, while the live
CTA image has verified nonzero dimensions. Documentation validator checks 981
links with zero broken. `git diff --check` passes. Production homepage, original
landing components, shared styles/components, and artwork have no diff against
`14d8c55`. Database remains at 62 migrations.

**Deferred:** five approved videos with thumbnails/metadata and three approved
testimonials with portraits are missing. Explicit pending slots preserve their
composition without fabricated media, quotes, duration, or partnership claims.
Play/pagination graphics are inert. Footer now uses real support/legal/auth routes
and has no simulated newsletter or generic social links. User review and separate
explicit promotion to `/` are still required; no push/deploy occurred.

## Session continuation — Expand the isolated landing preview

**Date:** 2026-09-17 · **Branch:** `main` · **Base:** `93e2410`.

Added the requested post-hero experience only under the preview route: a
bilingual `LandingEcosystem` section explains the current participants and flow,
adds three role/value cards, and presents the nine user-supplied logo assets in
contained, accessible containers. Navigation now points “How it works” to the
new real anchor. Replaced inherited unsupported hero metrics with qualitative
proof in both locales. The purple references were used for information patterns
only; purple styling, testimonials, fabricated videos/claims, and screenshot
metrics were not adopted. No shared or production file was changed.

Validation: preview focused Vitest passes after the update and typecheck passes;
the earlier full lint result remains zero errors with one pre-existing
`sidebar-shell.tsx` hook warning. Live preview AX/browser verification shows all
new AR content, nine logo images, valid anchors, and HTTP 200 on localhost:3100.

## Session — Isolate the landing redesign from the production homepage

**Date:** 2026-09-17 · **Branch:** `main` · **Starting HEAD:** `14d8c55`.

**Purpose / decision:** establish `/preview/landing` as the only redesign surface.
User explicitly requires `/` to remain unchanged until a separately authorized
promotion after review. Recorded the boundary in
[Landing preview](../frontend/landing-preview.md) before implementation.

**Changes / rationale:** thin Next.js route with private section components,
bilingual copy, CSS Modules, and six copied image assets. This intentional
presentation fork allows iteration without modifying the production composition.
Shared primitives, locale services, and business destinations are consumed
unchanged. Preview metadata requests `noindex, nofollow`; no redirect, global
CSS change, middleware change, database change, or navigation link was added.

**Validation:** `pnpm --filter frontend typecheck` passes; `pnpm --filter frontend
lint` passes with one pre-existing `sidebar-shell.tsx` missing-hook-dependency
warning. Focused Vitest run passes 5/5 (AR/EN full preview rendering, local anchor
targets, isolated image URLs, indexing metadata, and original hero behavior).
Next/Image emits layout warnings in happy-dom, which does not lay out CSS.
Impeccable detector: zero findings. Documentation link checker: 979 links,
zero broken before the memory updates. Browser smoke via installed Edge:
preview HTTP 200/no redirect/noindex in AR/EN at 1440/390, and homepage HTTP 200
with the original hero and no preview hero. `git diff` confirms no production
homepage, shared component/style, middleware, or original asset changes.

**Deferred / consequence:** baseline isolation is ready; a new visual direction
is not approved or promoted. Inherited unverified marketing figures, footer
destinations, newsletter simulation, and responsive/theme/accessibility issues
remain review items. No push or deployment performed. Local review server is
available on port 3100. Schema stays at 62 migration files.

---

## Session — Hana Mansour, the first non-admin account review: audit, then approved fixes

**Date:** 2026-09-07 · **Branches:** `chore/staging-readiness-phase0` (PR #42, merged as `27b8943` before this session started), `fix/hana-account-acceptance` (this session, in review) · **Base:** `main` @ `27b8943` throughout.

Item 2 of the *Staging-to-launch completion order* — non-admin account review, starting with Hana Mansour (owner, Cairo Ceramics Showroom, `showroom_dealer`) rather than Platform Admin. Two phases: a read-only acceptance audit (Phase 1A), then implementation of its approved findings (Phase 1B).

### Phase 1A — the audit

Built a code-derived inventory of every `/b2b` route, nav item, capability gate and data source an owner account reaches (three parallel research passes: route/nav inventory, capability/RLS model, exact seed-data reconciliation), then signed in live as Hana with a single real Email OTP and walked every journey in scope — dashboard, catalogue, purchasing/RFQs, received and outgoing quotations, orders, delivery projects, CRM (customers/leads/follow-ups), shortlist, team/affiliation requests, settings, notifications, account menu, sign-out — plus AR/EN, mobile, and light/dark spot-checks, and live security probes (`/admin` as Hana silently redirects to `/b2b`; a fabricated record id returns a non-disclosing "not found or outside your access" message).

**Verdict: CONDITIONALLY ACCEPTED.** Tenant isolation held up under direct code review (every commerce table's RLS is two-sided on `requester_org_id`/`supplier_org_id` or `requester_org_id`/`executing_org_id`; the two counterparty-affecting RPCs, `decide_quotation` and `org_join_request_approve`/`reject`, both derive their authorizing org id from the row itself rather than trusting a client parameter) and every journey rendered correctly, but the audit found:

- **Two real code defects.** A raw internal membership id (`50000002`) rendered instead of the assigned salesperson's name ("Youssef Amin") on the Customers and Leads tables. The header's single-icon theme toggle showed a label that was consistently the *opposite* of the theme actually applied (verified both directions, reproducibly).
- **A documentation/hosted-reality drift.** `docs/operations/staging-demo-accounts.md` describes Hana's commerce totals as 12 purchase requests / 10 received offers / 7 supplier orders / 2 incoming delivery projects, and her team as "a 4-person team with a pending invitation." Neither matches hosted staging: `supabase/staging/demo-enrichment.sql` permanently layers in a Sara Nabil / Nile Import & Trade counterparty chain that pushes the real hosted totals to 14/12/8/3, and the seed data shows only 2 active memberships (Hana, Youssef Amin) plus one pending employee-initiated **join request** from Karim Adel — not an invitation, and not a 4-person roster.
- **Three quotations sitting on Hana's desk awaiting her decision, not one.** The task that requested the audit named only Fady Riad's (Cairo Sanitary Ware Trading, EGP 132,000); the audit found two more equally live and undecided — Mahmoud Ezzat/Alexandria Glass & Aluminium (EGP 74,800) and Sara Nabil/Nile Import & Trade (EGP 126,000, hosted-only via the enrichment chain).

Full report (route inventory, journey-by-journey results, the counterparty/shared-record map, the findings table, and the Admin Control Requirements this review surfaced) delivered as a standalone file, not committed to the repository.

### Phase 1B — the approved fixes (this session)

**F6 resolved first, before any edit.** The audit's own RFQ-received-as-seller count (6, read live) didn't match the prior research pass's seed-file inventory (5). One read-only hosted query (`select ... from rfqs where supplier_org_id = <Cairo Ceramics>`) found the exact six rows: five from `seed-pilot.sql` (Horizon Contracting ×2, New Cairo Design Studio ×2, Zayed Home Showroom ×1) plus a sixth, `fa500002`, from a `demo-enrichment.sql` block (§5, Delta Interiors Studio ↔ Cairo Ceramics) the prior research pass's grep had missed entirely while focused on the Sara Nabil block (§6). Root cause: an inventory miss, not a hosted anomaly or a query defect — no hosted data was touched to resolve it.

**Documentation and the generator** (`supabase/staging/demo-accounts.toml`, `scripts/build_staging_seed.py`, regenerated `docs/operations/staging-demo-accounts.md`): Hana's `data` field and a new set of bullets under *Hosted verification notes* now state explicitly that the local seed-pilot baseline (12/10/7/2) and the permanently-enriched hosted totals (14/12/8/3) are two deliberately different, both-correct numbers — not drift to reconcile away; that her team is 2 active members plus Karim's pending **join request** (`public.organization_join_requests`, no `token`/`expires_at`, applicant-raised), explicitly distinguished from an org-sent **invitation** (`public.organization_invitations`, the shape behind Nour Hegazy's pending invite elsewhere in the demo world); that all three quotations (Fady Riad, Mahmoud Ezzat, Sara Nabil) are named and protected; and that the sixth received-RFQ is Delta Interiors Studio's still-open request. No new verifier assertions were added — `verify-staging-seed.sql` does not currently assert any global commerce-total or team-size number for Cairo Ceramics that these corrected totals would have broken, so there was nothing brittle to guard against.

**F3, the raw membership id** (`frontend/src/server/queries/sales.ts`): root cause was `listOrgMembers()` joining `memberships → users → profiles(display_name)` directly — `public.profiles` RLS (`profiles_select_self`, `20260802090001_identity_core.sql`) only lets a user read their own row, so a caller's own name resolved fine and every teammate's came back null, falling back to `membership.id.slice(0, 8)`. Fixed by calling `org_members_list` — the existing, already-correct, security-definer read-model built for exactly this (masked identity, gated on `org.members.manage`, already used by the Team/People screen where names *did* render correctly) — instead of the broken direct join. A caller who reaches this helper through a narrower grant (`sales.assign` without `org.members.manage`) now gets an empty list rather than a permission error or a raw id; every existing call site already treats "no member data" as a normal, already-handled state (`memberNames[id] ?? "—"`, or an empty assignment dropdown), so this is a strict improvement with no new UI change required, and doesn't affect Hana's own account (she holds every capability). Same fix covers Customers, Leads, and Follow-ups (which imports the same helper but doesn't currently render it) and the four assignment-dropdown call sites, since they all shared the one broken function. 8 new regression tests in `sales-queries.test.ts` pin: real name resolution, the `memberNameMap` wrapper, omission (never id-fallback) of an unresolvable name, exclusion of invited/suspended members, graceful `[]` on a `42501` permission error, a rethrow on any other RPC error, and that the RPC is always scoped to the caller's own org.

**F4, the inverted theme label** (`frontend/src/components/layout/switchers.tsx`): the component's underlying logic — name the theme a press would *give* you, not the one you're in — was already correct and intentional (documented in the file's own comments); the defect was purely in the wording, `"Theme: X"`, which reads as a state description no matter what `X` actually names. Replaced with two new action-phrased i18n keys, `nav.themeSwitchToLight`/`nav.themeSwitchToDark` ("Switch to light/dark theme" / "التبديل إلى المظهر الفاتح"/"الداكن"), added through `en.ts`/`ar.ts` alongside (not replacing) the existing `themeLight`/`themeDark` value-name keys the account-menu Light/Dark/System radio group still uses unchanged. `useThemeState` already collapses `system` to the effective applied theme before this component ever sees it, so there is no separate System code path to handle. 6 new tests in `theme-switch.test.tsx` cover light/dark/system-resolved starting states in both locales and confirm the compact variant's visible `title` never disagrees with its `aria-label`; a first draft of these tests initially asserted against the fixture's own `current` prop rather than the DOM the real component actually reads (`useThemeState`'s effect syncs from `document.documentElement` on mount, not merely the seed prop) and caught its own gap by failing against the real component before being corrected.

**Accepted deferrals**, per the audit's own framing, recorded here rather than actioned: static demo follow-up dates silently aging into "overdue" as real time passes them (no reseed/refresh mechanism exists); a full keyboard/focus/accessibility audit beyond the one spot-check already done; discoverability of the undocumented `?view=sent`/`?view=incoming` query-param tabs; branch-management UI (no create/rename/deactivate route exists anywhere despite `branch.manage` being a real capability); Jobs-domain capability delegation (`job.post`/`job.manage` aren't in `membership_set_capabilities()`'s grantable allow-list); the header Feedback panel (a confirmed non-functional shell); Platform Admin controls generally; the exhaustive application-security audit (item 8 of the completion order). None of these were touched this session.

**Admin Control Requirements surfaced this review** (backlog convention from Phase 0E — logged here per the convention, not built): branch create/rename/deactivate; extending the Jobs-capability grantable allow-list (or an explicit decision to keep it owner-only for now); a scheduled/Admin-triggered demo-data date-rebase job so staging follow-ups don't silently accumulate as "overdue"; a UI signal explaining why an unverified counterparty (e.g. Egypt Marble Manufacturing, still `submitted` in the Admin verification queue) is absent from the Suppliers directory despite a completed transaction with them existing (confirmed working-as-designed, just unexplained in the UI); a decision on the Feedback-panel shell (hide vs. wire up); and — found by the parallel capability/RLS research pass, about a different account but the same manifest source — `staging-demo-accounts.md`'s claim that Laila Shafik (a manager, not an owner) has "no Settings" is not enforced at either the nav-gate or page level (Settings is capability-independent by design; only the underlying `organizations` UPDATE is `org.manage`-gated, and no edit affordance exists on that page for anyone) — a doc-accuracy item, not a security gap.

**Strict non-mutation held throughout both sessions.** No quotation was accepted/rejected, Karim's join request was neither approved nor rejected, no invitation was sent/cancelled/accepted, and no hosted seed/reset/migration/config change was made — the only hosted-facing operation in Phase 1B was the single read-only F6 query, wrapped in `begin; ... rollback;`.

---

## Session — Staging readiness: from a 21-migration gap to a documented, tooled, and reconciled state

**Date:** 2026-09-06 → 2026-09-07 · **Branches:** `chore/agent-skills-setup` (PR #41, merged), `chore/staging-readiness-phase0` (this session, in review) · **Base:** `main` @ `717a156` (PR #40, Installer/Technician Pilot, merged at session start) → `cd7a0ba` (PR #41 merged mid-session).

A sequence of bounded, read-only-first verification tasks that found and closed a real gap between `main` and hosted Supabase staging, then reconciled the documentation and tooling that gap exposed as stale.

### Phase 0 — the gap, found and measured

Hosted `aladdin-staging` was at **35/56 migrations** while the deployed Vercel application was already built from current `main`. A read-only Staging Readiness Gate audit confirmed the exact blocker, traced two suspected account issues to ground truth against the live database rather than static code alone (Karim Adel's capabilities were already correctly granted on hosted, via `demo-enrichment.sql` — an earlier static-code read had wrongly assumed he was broken; Laila Shafik's Manager-relationship capability subset was confirmed intentional, not a bug), and produced a migration-by-migration safety analysis of all 21 pending migrations (none destructive against existing populated data; the repeated risk pattern was a `DROP CONSTRAINT`+`ADD CONSTRAINT` idiom taking a brief `ACCESS EXCLUSIVE` lock, cheap at current row counts).

### Phase 0C — the snapshot the Free Plan doesn't give you

`aladdin-staging` is on Supabase's Free Plan: no scheduled daily backups, no PITR. Before pushing anything, a full manual snapshot (roles, schema, data, migration-history schema+data, an `auth`/`storage` schema diff, a limited Auth identity inventory with zero secrets, a Storage manifest, and pre-push row counts) was taken and stored **outside the Git worktree**, ACL-restricted to the operating user. This is the only recovery point until the project moves to a paid tier or the snapshot is refreshed before a future change.

### Phase 0D — the real push

`supabase db push --linked` applied all 21 migrations cleanly (167s, zero failures) after every pre-push safety check passed (commit/branch/project-ref match, snapshot checksums verified byte-identical, a final dry-run confirming the same 21 migrations and nothing else). Post-push verification confirmed: 56/56 migration parity; all 26 demo accounts passing every structural, linkage, commerce, landing, RLS and per-account check (via a syntax-adapted scratch copy of the verifier at the time — see Phase 0E below for why that copy no longer needs to exist); unchanged row counts (30 auth users, 13 orgs, 18 memberships, 21 RFQs, 17 quotations, 12 orders, 7 projects) plus the two new Storage buckets (correctly private, zero objects); all 51 new RPCs/views and 8 new tables present; the external organization "ابو اشرف للديكور" untouched; and the actual Vercel deployment (resolved from real project metadata, after an initial URL-guessing mistake was caught and corrected — see the runbook's new *Migration safety protocol*) healthy and serving from the exact pushed commit.

### PR #41 — the conventions that had been set up but never committed

A local worktree audit found an uncommitted `CLAUDE.md` diff and an untracked `docs/agents/` directory, both dated before this session and unrelated to it — Wayfinder/triage skill-infrastructure setup (`/setup-matt-pocock-skills`-shaped), not stray work. Committed on `chore/agent-skills-setup`, PR #41. Copilot review then found three real documentation issues (imprecise "canonical role names" wording; a "core-memory" vs. "persistent project memory" terminology contradiction between this repo's own `docs/agents/domain.md` and `AGENTS.md`; and a `gh issue list --json comments` example that, on the gh CLI version actually installed here, turned out to behave differently than the review assumed — verified live against a real repo rather than taken on faith either way) and Vercel rejected the commit outright (`GitHub couldn't verify an account for the commit` — traced to a repository-local Git identity, `Aladdin Foundation Agent <agent@aladdin.local>`, that resolves to no GitHub account at all). Fixed, re-authored under a GitHub-verifiable identity (`git commit --amend --reset-author`, not a plain `--amend`, which only touches the committer), force-pushed with `--force-with-lease`, all checks including Vercel went green, and the PR was merged as a true merge commit (`cd7a0ba`, parents `717a156` + `f1712bc`).

### Phase 0E — this session: reconciling what Phase 0 exposed as stale or missing

Seven scopes, one PR (`chore/staging-readiness-phase0`):

- **Project-state documentation** — `RUNTIME_STATE.md`'s "Current focus", `Phase & repository` table, `Git & branch` section, and `Database & migration state` section were still describing Sprint 14 / PR #23 / a 7-migration count, well behind PR #40 and #41 which had already merged. Reconciled to current reality, and the hardcoded migration count/history list was replaced with a pointer to `find supabase/migrations -maxdepth 1 -name "*.sql" | wc -l` and `supabase migration list --linked` — a number written in a document goes stale the moment the next migration lands; a command does not.
- **`docs/operations/staging-demo-accounts.md`** — regenerated from its real source (`scripts/build_staging_seed.py --write-docs`, reading `supabase/staging/demo-accounts.toml`), not hand-edited, with a new *Hosted verification notes* section recording the Phase 0D platform totals (21 RFQs · 17 quotations · 12 orders · 7 projects), Karim's confirmed-healthy `sales.read`/`sales.write`/Cairo-branch grant (correcting the earlier static-analysis assumption by name), Laila's intentionally-delegated-subset framing, an explicit statement that hosted verification tolerates unrelated non-demo registrations without naming them, and that the six newest domains (Jobs/Points/Portfolio/Certificates/Reviews/Installer Network) currently carry no hosted demo data by design (schema-only migrations, no backfill).
- **Karim's local fixture** (`supabase/seed.sql`, the `a-cairo` account) — the same obsolete `sales.opportunity.read`/`sales.opportunity.write` grant that hosted staging had already outgrown (via `demo-enrichment.sql`) was still upstream in the local fixture everyone's `db reset` actually uses. Replaced with `sales.read`/`sales.write`, same Cairo branch scope, nothing broader. One pgTAP assertion (`14_write_path_security_review_test.sql`) that pinned the *old* capability set in an audit-log check was updated to match; every other test referencing this membership already granted its own capabilities locally and needed no change. `sales.opportunity.*` remains a valid, still-referenced capability key elsewhere in the schema and application code (nav/search-scope enumerations) — recorded here as **non-blocking technical debt**, retirement deferred pending a full live-usage inventory this PR does not attempt.
- **Hosted verification, made canonical** — `supabase/staging/verify-staging-seed.sql` needed a manually syntax-adapted scratch copy during Phase 0D because `supabase db query --linked --file` (the Management API) does not understand the psql meta-commands (`\set`, `\if`, `\gset`) the file used for its rehearsal-mode toggle. Rewritten as ONE file with zero meta-commands: the mode (`rehearsal` strict / `hosted` tolerant of unrelated non-demo users) is read from a plain Postgres GUC that the *caller* sets with one prepended line of real SQL — `scripts/rehearse_staging_seed.py`'s existing `psql()` helper for local rehearsal, and a new `scripts/verify_staging_seed.py` (the one documented command for hosted verification) for the Management API path. Added an explicit, named check for Karim's capabilities/branch-scope/non-empty CRM (not merely implied by the generic per-account non-emptiness check), and 8 regression tests (`scripts/test_verify_staging_seed.py`) against a real local Postgres proving: an unrelated 27th user does not fail hosted mode; a missing expected identity does; a duplicate demo email does; Karim missing `sales.read` does; Karim missing `sales.write` does; Karim holding branch access outside his own organization does; rehearsal mode stays strict on the same extra-user case that hosted mode tolerates; and hosted-mode runs write nothing persistent, pass or fail. Two of those scenarios (a raw duplicate email, cross-org branch access) are *already* blocked by real schema-level constraints/triggers — proof of defense in depth — so those specific tests disable the relevant constraint/trigger for one synthetic statement only, inside a transaction that always rolls back, specifically to exercise the verifier's own check as a second, independent layer.
- **The isolated-rehearsal Storage gap** — `scripts/rehearse_staging_seed.py --isolated` boots a bare Postgres + real GoTrue (for `auth`) but no Storage service, so a storage-dependent migration used to fail deep into the replay loop with an unexplained missing relation (this is exactly what happened during Phase 0's own first rehearsal attempt). Added `detect_storage_dependency()`, which greps the migration chain for `storage.buckets`/`storage.objects`/the storage helper functions and, if any are found, refuses **before any Docker container starts** with a precise message naming the exact migrations and routing to the full-stack rehearsal instead — deliberately not a fake/minimal Storage schema, which could make a genuinely broken migration look like it passed. Also added a simple PID-file concurrency guard (`acquire_lock`/`release_lock`, in the OS temp dir, never the repo) — the exact class of failure that produced Phase 0's own Docker/pg-delta flakiness when two rehearsals ran back to back. 11 focused unit tests in `scripts/test_rehearse_staging_seed.py` cover the detection regex (including that a comment merely containing the word "storage" must not false-positive), the fast-fail-before-Docker guarantee (mocked `subprocess.run` raises if called at all), and the lock's acquire/release/stale-PID-reclaim behavior.
- **The staging-to-launch completion order** — recorded in `PRODUCT_DIRECTION_GUIDE.md` as a third roadmap axis (alongside the existing design-build-order and implementation-build-order axes, neither of which it reorders): staging readiness → non-admin account review starting with Hana Mansour, not Platform Admin → cross-account journeys → Landing Page/public surfaces → registration/onboarding/identity/auth → a dedicated authentication-and-identity-security hardening pass (password-login return, OTP-channel/cost comparison, TOTP, recovery codes, session/device policy, step-up auth — none of it built yet, this only records the order) → a global UI/UX audit → a full application-security audit → remaining product features including Full Chat → Platform Admin last, expanded into a controlled CMS → the final release gate. Also established the *Admin Control Requirements* backlog convention: record admin-manageable candidates during every review from here on, but do not build the Admin CMS before item 10, and Admin is explicitly a controlled, permissioned CMS, never unrestricted SQL/code editing.
- **Runbook hardening** — `staging-deployment-runbook.md` gained a *Migration safety protocol* section: check `supabase migration list --linked` before interactive QA, dry-run before any real push, confirm the linked project ref, the Free-Plan manual-snapshot requirement, the corrected `db dump` default-scope facts (schema only, no data, no managed `auth`/`storage`), an explicit "`db reset --linked` is not a rollback" statement, the required post-push checks (parity/hosted verification/row-count comparison/health endpoints/final dry-run), resolving the real Vercel domain from project metadata instead of guessing `<project>.vercel.app` (the mistake this same session caught and corrected in Phase 0D), and the GitHub-verifiable commit-identity requirement PR #41 exposed.

**Validation:** see the end of this session's own PR description / final report for exact commands and results (`python -m unittest discover -s scripts -p "test_*.py"`, a full-stack `rehearse_staging_seed.py` run, `supabase test db`, `git diff --check`, doc-link checking). No hosted Supabase or Vercel data/configuration was mutated by this session — every check that touched hosted staging was read-only (`db query`, `migration list`, `db push --dry-run`).

**Approved by:** User (Phase 0/0B/0C/0D staging readiness sequence, then PR #41 review-and-fix, then Phase 0E reconciliation — 2026-09-06 → 2026-09-07).

---

## Session — A dashboard that had quietly become an editor, and the gate that came after

**Date:** 2026-09-05 → 2026-09-06 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `7e2dd6c` (Increment 13) · **Not committed.**

Installer Increment 14: Settings, four pages recomposed, a real screenshot
comparison that found what the recomposition still got wrong, four corrections
to answer it, and — before any of it may be committed — the full destructive
milestone gate the Pilot protocol requires of a persona's last increment.

### A real route, and the naming collision it exposed

`/home/settings` is a composition route only: profile-edit entry, the live
availability control (the same `AvailabilityControl` component the hub used to
carry), language switch, theme switch, masked sign-in contact, sign-out. No
password/2FA/notification-preference UI, because none of those has a backing
model. Composing it put Portfolio's hub-module tile next to the new job-work
module for the first time, and both had independently been named "My work" —
renamed to "Portfolio" / "نماذج الأعمال" (reusing the onboarding flow's own
existing phrase), display copy only, no authority touched.

`aladdin/ui-foundation` gained a fourth `no-restricted-syntax` check for a
semantic Tailwind utility that parses like a real token but was never declared
in `tailwind.config.ts`, so Tailwind silently emits no rule for it
(`bg-surface-sunken`-class defects). Run repo-wide, it caught four real,
pre-existing, silently-broken instances — `border-border` (three files),
`bg-border`, `border-border-strong`, `text-border-strong` (two files) — none in
Installer code, all inherited Foundation-wide. `PersonalMobileNav`'s bottom bar,
built on "a personal account has at most five destinations," had quietly grown
to nine (Points/Reviews/Network/Settings all arrived since); fixed with a
five-item priority subset, the other four reachable from Account Overview's own
grid or Home's Quick Access.

### The gate a screenshot review takes, and what it found

A disposable, real-RPC-driven fixture populated all six reference pages for
Ahmed (`ahmed@example.test`) — real jobs through the full apply→accept→work→
review lifecycle, real portfolio/certificate bytes, a real approved referral —
and the six populated pages were captured at 1440px, Arabic, light, and placed
beside `UI-UX/references/Installer-Technician/`. Home, Jobs, My Work, Reviews
and Network held up: every remaining difference traced to an already-forbidden
fabrication (match %, distance, bookmark hearts, card photos) or a documented
shell choice. **Account Overview did not.** It was carrying the full
professional-profile editor inline — trades, lead time, languages, service
area, core services, bio, the live availability card, and a two-paragraph
public-profile explainer — stacked under the real summary strip and module
grid, past 2000px of scroll on a 1440px viewport. Two products sharing one
page, not one dashboard.

### Four corrections, same authority, no new reads

**Account Overview** (`profile-hub.tsx`) was cut to exactly what a dashboard
needs: identity header → real summary strip → the six-module grid → a
three-row account action area (Settings, Public Profile, Help). Everything
removed already lived somewhere real — trades/lead-time/languages/services/bio
at `/home/profile/edit` (confirmed field-for-field against
`professional-profile-editor.tsx` before deleting anything), the availability
toggle already duplicated at `/home/settings`. The Public Profile row replaced
its own explanatory section: a real link when listed, a stated "not published
yet" when not — no paragraph either way. Result: **1451px**, down from
2000px+, at 1440px. **Reviews** moved onto `WorkPane` (the primitive Jobs
already used) — a dense continuous `ReviewRow` list (no per-row card frame; the
public profile's own `ReviewCard` is untouched, so the two surfaces did not
have to become the same component) beside a narrow summary rail, with a new
`WorkPane` `mobileOrder="aside-first"` prop (opt-in, every other caller
unaffected) so the rail reads above the list on a phone. **Job Opportunities**
tightened (`Card pad="sm"`, `wide:grid-cols-3`, filter rail `narrow` not
`wide`) to fit three compact cards per row at 1440px — no photos, no match %,
same authority. **Home**'s opportunity preview dropped from four cards to
three, opened to three columns. One self-introduced regression caught in
verification, not review: tightening the opportunity card's org-name line to
`truncate` clipped the *wrong end* of an embedded LTR name inside an RTL line
(`Delta Wholesale Supply` → `elta Wholesale Supply`) — fixed by dropping the
truncate and keeping the `<bdi dir="auto">` wrap, verified in both directions.

### The final milestone gate

Everything above ran the frontend-only validation (`tsc`, `eslint`, `vitest`,
`next build` — all clean) that a composition pass needs. Before this increment
may be committed, the Pilot's protocol for a persona's *last* increment asks
for more, run once as a single destructive session against a clean database:

A from-clean `supabase db reset` (61 migrations, in order) · `supabase test
db` **2016/2016, 52 files** · `db lint` (`public`: 3 pre-existing warnings,
none new; `app`: clean) · `database.types.ts` regenerated after `drop
extension pgtap` and found **byte-identical** to the committed file. The
professional-asset Storage boundary was hit directly, not inferred from policy
text: anon `list`/unsigned GET/HEAD/PUT/DELETE denied on both buckets (`200
[]`, `NoSuchKey`, unchanged bytes after the write attempts); the real
`/p/media/<itemId>` proxy served the one eligible published item and 404'd
identically for a certificate id, a bogus id, that same item unpublished, and
that same item — still flagged public — once its profile was delisted via
`set_profile_hidden`.

A disposable, real-RPC/real-actor-claim Installer journey then ran the
complete persona: OTP sign-in through Mailpit → profile edit/trades/
availability → a fresh job posted, applied to, withdrawn, **resubmitted onto
the same application row** (verified same id), accepted → started, progressed
to 100% (assignment stays `in_progress` — the installer cannot self-complete,
confirmed by trying) → poster completes → poster's one immutable review →
real portfolio/certificate bytes uploaded, published, unpublished (each
transition re-checked live) → Network picked up the completed-work
organization with no separate write → a case-B referral, pending → admin-
approved → **+100 points once**, a second approval call idempotent (same org
id, no second ledger row). Nine cross-user/negative-authority calls were all
refused as designed, including the sharpest one: the *poster org's own
member*, with genuine completed work on file, still could not read the
installer's private certificate row (0 rows) — completed work is not asset
ownership. A direct `INSERT` into `points_ledger` by an authenticated
non-platform user hit `permission denied` — there is no client grant to reach,
RLS is never even asked. Cleanup ran through the same real RPCs (portfolio/
certificate purge, referral delete, `reverse_points_entry` compensating
entry); two rows were structurally undeletable by the product's own
append-only guards (the one job's real progress history; the one organization
`network_referral_approve` created, blocked by `audit_log`'s own guard) —
resolved for good, not merely reported, by the second `db reset` this entry's
own session performed once the gate finished reading them.

The full 7-page × {desktop 1440px, mobile 390px} × {en, ar} × {light, dark} =
**56-state** matrix ran in full, not a sample: 0 flagged for overflow, `dir`
mismatch, console error, or non-2xx response, plus an 8-state manual visual
pass across every page/viewport/locale/theme combination. The foundation
guard's own unit tests were re-run in isolation (11/11, still catching
`surface-sunken`/`warning-fg`/`border-line`/`text-heading`, still passing the
current vocabulary) before the repo-wide `eslint` pass.

### Validation

Frontend: `tsc --noEmit` clean · `eslint` 0 errors (1 pre-existing, unrelated)
· `vitest` **105 files / 1324 tests** · production `next build` clean, 92
routes. Database: clean `db reset` (×2 — once for the gate, once after it to
clear the gate's own unavoidable residue) · pgTAP **2016/2016, 52 files** ·
`db lint` clean (`app`) / 3 pre-existing (`public`) · `database.types.ts`
byte-identical · Storage boundary and `/p/media` proxy verified directly · one
full destructive Installer E2E journey and 9 cross-user negative checks, all
as expected · 56/56 responsive/locale/theme states clean. `scripts/
check_doc_links.py`: 956 links / 114 files / 0 broken. Final local reset
confirmed the seeded baseline exactly (0 gate residue anywhere Ahmed's data
was checked) and the working tree clean.

`RUNTIME_STATE.md` reconciled with a new override carrying this account. **Not
committed, not pushed. Full Chat is next, not started.**

---

## Session — A network nobody built, and a level that was never stored

**Date:** 2026-09-03 → 2026-09-05 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `32f7a81` (Increment 12)

Installer Increment 13: Showroom Network. Two migrations, one derived read model
and one small attribution domain beside it, a Points earning event wired to the
second, and a page that went through three real composition passes before its
geometry actually matched the reference — the last of which was a single missing
CSS property.

### Two authorities, never merged into a third

The Network is not a feature an installer maintains; it is what
`job_assignments.status = 'completed'` already says, read back
(`my_network_organizations`/`my_network_work_history`, both SECURITY DEFINER,
both scoped to `auth.uid()`). A showroom referral
(`network_referrals`, `20260911090001_network_referrals.sql`) is a second, real,
but *separate* fact: an organization may be both a completed-work partner and one
the installer referred, and the merge that lets a reader see one row for that
organization (`lib/network/rows.ts`, `buildNetworkRows`) is careful to keep both
facts distinct on that row rather than inventing a third, blended state. A
pending referral — one the platform has not reviewed yet — is never allowed to
look like an organization: it has no `organization_id`, and no view renders it
with one.

The existing Sales affiliation/referral system
(`organization_referrals`/`organization_join_requests`) was investigated and
deliberately **not** reused: it is persona-gated to `app.is_sales_persona` and
grants `sales.*` membership, which would have handed an installer referring a
showroom actual organizational access. `network_referrals` is a parallel,
narrower table for exactly that reason — attribution, never membership, and
`app.organizations_provenance_immutable()`'s write-once
`source`/`referred_by_user_id` columns are the only thing it ever writes back
to an approved organization.

### The one earning event, and the level that reads it without existing

Approving a case-B (not-yet-registered) referral fires the Pilot's one wired
Points event, `referral.organization_approved` (+100), through the same
`points_ledger` idempotency the Points Core spec already governs — a referral to
an organization already on Aladdin resolves instantly and earns nothing, because
it was not brought here by anyone.

The Network Points card shows a Level and a "Points remaining to next level".
Both were requested twice: refused the first pass, for want of authority — there
is no level column and Points Core explicitly excludes tiers "without a further
approved specification" — and approved the second time as a **presentation-only**
band, never a stored one. `lib/network/points-level.ts`'s `derivePointsLevel` is
a pure function over the one real `points_balance`, recomputed on every render,
persisted nowhere, gating nothing. `docs/database/points-core.md` now carries
both halves of that distinction as a named exception (`Presentation-level
bands`) rather than leaving the refusal looking overturned.

### Three passes to the reference's actual geometry

The first working version was functionally correct and visually generic: four
floating summary cards, an "Add showroom" block that read as a settings panel,
and one organization per large white card. Two composition passes rebuilt it
toward `06-showroom-network.jpeg` as a geometry target rather than only an
information-hierarchy one: the summary collapsed into one compact `KpiStrip`
instrument; the hero and search became one bounded surface with an illustrated
storefront mark (`StorefrontAddIcon`, decoration only); the organization list
became one continuous "Network Directory" panel with dividing rows instead of
a card per organization; and the page settled into a 2×2 grid — hero+search and
Network Points in the top row, Directory and Pending Invitations in the bottom
row, both rows sharing one column template so the two columns read as aligned
across the whole page.

The bottom row's equal height comes from the grid's own default
`align-items: stretch`, not a fixed number — which is also where the session's
one real rendering bug turned up rather than in review: the Discovery panel's
grid wrapper was missing `desktop:order-none`, so its leftover mobile `order: 1`
placed it *after* the other three panels once the desktop grid-cols kicked in,
landing the hero in the wrong cell. Invisible to `tsc` and to Vitest/jsdom (which
never lays out `order`), and only visible once actually rendered — caught in
browser verification, not by a test.

**Resend is a real share action, not a disabled placeholder.** Aladdin has no
outbound invitation-delivery backend for a referral at all — it is a database
record the platform never sends anywhere — so "Resend" cannot mean "sent again".
What it means instead: the Web Share API where the browser supports it,
otherwise a clipboard copy with honest "Invitation copied" wording, built from
the real `/auth/sign-up` route resolved to an absolute URL at click time — the
same technique the existing WhatsApp/copy invite flow already uses for a link
that was never dispatched either. Cancelling the native share sheet is left
alone rather than silently falling back to a clipboard copy nobody asked for.

### The last correction: a cap that was either too tight or not there

The Network Directory's "Show more" reveals every fetched row into one bounded,
scrollable region — except for one interim state where it had no cap at all
(the shared row height with Pending Invitations grew to match, which looked
correct at five rows and would not have at twenty) and one attempt at a cap
(`30rem`) that was tight enough to clip the ordinary four-row default view, which
the brief had explicitly forbidden. The value that satisfies both —
`desktop:max-h-[44rem]`, `desktop:`-only so mobile keeps stacking and growing
naturally — was reached by measuring the real four-row height in the browser
rather than guessing twice more. Verified against a 23-row browser fixture
(built through `network_referral_create_new` in a loop, the real RPC, not a raw
insert): the region scrolls internally, the tabs and the "Show more"/"View all
invitations" footers stay outside it, and the Directory and Pending panels
measured the identical height and bottom edge both before and after expansion.

### Validation

Two migrations (`20260910090001_installer_network.sql`,
`20260911090001_network_referrals.sql`). Clean `supabase db reset`. **pgTAP 52
files, 2016 tests, PASS** — `50_installer_network_test.sql` and
`51_network_referrals_test.sql`, 65 assertions each, fixtures built through the
real RPCs end to end. `tsc` clean · `eslint` 0 errors (1 pre-existing) ·
`vitest` **1290/102** · `next build` clean.

Browser UAT across four composition passes, both locales, light and dark, at
1440px and ~390px: populated Network/Directory/Points/Pending states, the
Add-showroom flow (both known-organization and new-showroom cases), Resend's
share and clipboard paths, the pending-referral overflow menu, and the 23-row
internal-scroll fixture. Teardown left `network_referrals` at 0 each time.

`RUNTIME_STATE.md` is untouched and now fourteen increments behind.

---

## Session — A sentence that cannot be edited, and a correction that leaves a record

**Date:** 2026-09-08 → 2026-09-09 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `7be2267` (Increment 11)

Installer Increment 12: Completed-Work Reviews. One migration, two tables, two
RPCs, two read models, one owner page, one public section, and three integration
points on surfaces that already existed. The domain is small; almost all of the
work was in deciding what a review is NOT allowed to be.

### The four shapes that make it a record rather than an opinion box

**Its identity is the work.** `assignment_id` is `unique`, so "one review per
completed assignment" is a shape rather than a rule somebody has to enforce, and
a review can only exist against work the platform watched reach 100% and be
marked complete. Both foreign keys are `RESTRICT`: a review must outlive the
ordinary lifecycle, and removing an assignment out from under one should be a
conscious act, not a cascade.

**It cannot change.** `app.forbid_mutation` — the same guard the append-only
progress history uses — fires on UPDATE and DELETE. A trigger rather than a
withheld grant, because a grant only stops clients: this also stops every
`security definer` function in the file, which is what makes "immutable" a
property instead of a convention. There is no `updated_at`, because a column
recording when the row changed would be a permanent lie about a table whose whole
point is that it does not move.

**The reviewer is the organization.** `submitted_by` is stored for audit and
authority and is projected nowhere — not publicly, not to the installer. Naming
the employee who typed it would turn a business record into a personal one, on a
surface the reviewed professional cannot answer back on. §16 asserts its absence
from both read models by column list, so widening a projection breaks a test
rather than quietly publishing a name.

**A correction is a new fact.** There is no `suppressed` column. State is derived
from the latest row in `job_review_moderations`, which is itself append-only, so
the history cannot contradict the flag — there is no flag to contradict.
Restoring is another row rather than an undo, `reason` is required, and the
moderation table is readable by nobody: a reader learning that a review was
suppressed, or why, would be reading the moderation decision itself.

### The finding pgTAP made, which reading the file would not have

Ordering the moderation history by `created_at` is wrong, and wrong in a way that
only shows up under a test that does two things at once. `now()` is the
TRANSACTION timestamp — a suppression and a restore performed in one transaction
share it *exactly*, and "the latest act" then fell back to comparing two random
uuids. Roughly half the time the restore lost to the suppression that preceded
it. A `bigint generated always as identity` column is the only tiebreaker that
means what it says, and the assertion that caught it is now the one that keeps it.

The TRUNCATE hazard Increment 11 shipped and caught did not recur: the strip
precedes the grant in this migration by construction, with the reason written
above it.

### What the public sees, and the number that is absent

`public_profile_reviews` is keyed on `profiles.id` and joins
`profile_public_directory` — the same listing test the profile page itself is
built on — so publication cannot mean one thing to a profile and another to its
reviews, and delisting withdraws every review at once without rewriting a row.
It exposes the reviewing organization's display name, the rating, the comment,
the job and trade context and the date. No user id, no `submitted_by`, no
assignment id, no moderation state, and **no count of what is hidden** — a
"3 reviews not shown" line would publish the moderation decision by subtraction.

The rating summary has exactly one derivation (`lib/reviews/summary.ts`) shared
by the hub module, the owner page and the public section, and its empty case
returns `null` rather than `0`. A fresh professional leading with **0.0** reads as
a terrible score rather than an empty one, so the numeral does not appear until
there is one review to justify it.

### The bidi defect, and the four utilities that were never real

Building the review card turned up something wrong in Increment 11. Increment 9's
lesson had been that user-entered text needs `dir="auto"` or `truncate` clips it;
Increment 11 applied that to the portfolio card's `h3` and `p`. It fixes
clipping and introduces a second defect: `dir="auto"` sets the direction of the
**paragraph**, so a Latin title flips its whole block to LTR, `text-align: start`
then resolves to LEFT, and the title strands itself at the far edge of an
otherwise right-aligned card. `<bdi dir="auto">` isolates the *run* instead and
gives both. Eight display blocks across Portfolio, Certificates and the public
section were back-ported to it, measured at `gapFromStartEdge: 0` in both
directions for both scripts. Form controls deliberately keep `dir="auto"`, where
it sets the typing direction and is the right answer; a test pins that
distinction so a future sweep does not flatten it.

Confirming that fix turned up a second, quieter class of defect: **four semantic
utility names that do not exist and emit no CSS at all** — `bg-surface-sunken`,
`bg-warning-fg`/`text-warning-fg`, `border-line`, `text-heading`. Every use was
from Increments 11 and 12. Page titles had been rendering at inherited size and
information strips with no border, and nothing said so: `eslint`'s
`aladdin/ui-foundation` rule catches raw hex, arbitrary values and default-palette
colours, but a *misspelt semantic token is indistinguishable from a valid one* to
it. The fix was mechanical; the method matters more — every colour and type
utility in the increment's files was extracted and checked against the generated
stylesheet, 19 checked, 0 missing. **A rule validating utility names against the
Tailwind theme would have caught all four at write time, and is worth a Foundation
follow-up.**

### Composition and integration

`05-reviews.jpeg` supplied the owner page: summary rail, distribution bars, a
rating filter, and a card per review carrying the organization, the job and the
date. Three existing surfaces gained one thing each and nothing more — the poster
sees a submit action on a completed assignment, the installer's own assignment
detail states that a review may arrive, and `/home` gains a Reviews destination
under **work** rather than **account**, because a review is written by somebody
else about work, not a fact the professional maintains. `job.review.received`
joins the known notification events.

### Validation

Clean `supabase db reset`. **pgTAP 50 files, 1890 tests, PASS** — new
`49_job_reviews_test.sql` at 65 assertions, its fixture built through the real
RPCs end to end (create → publish → apply → accept → start → 100% → complete)
rather than by inserting rows, so the preconditions are the product's own.
`tsc` clean · `eslint` 0 errors (1 pre-existing) · `vitest` **1207/97** (was
1154/93) · `next build` clean.

Browser UAT in both locales at 1440px and 390px, light and dark: submit as the
poster, appearance on the installer's page and on the public profile, the filter,
suppression removing it from both public and owner views while the poster's
"already reviewed" state stands, restore returning it, and the empty state on a
professional with none. Teardown left 0 reviews, 0 portfolio items, 0
certificates and 0 storage objects.

`RUNTIME_STATE.md` is untouched and now thirteen increments behind.

---

## Session — A photograph a stranger may see, and everything else that must stay shut

**Date:** 2026-09-06 → 2026-09-08 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `af08e9f` (Increment 10)

Installer Increment 11: Portfolio and Certificates. Two metadata domains over
Increment 10's private buckets, two owner routes, one public section, one media
route, and three migrations — the third of which exists because the tests kept
finding that the boundary was wider than the design said.

### The decision that reshaped the increment

The blocking question was how a signed-out visitor reads a published photograph.
Increment 10 had fixed the object key as `<user_id>/<uuid>.<ext>`, and
`profiles.id` is deliberately NOT `users.id` — the public route is keyed on the
former, and `17_public_directory_hardening_test` asserts by name that `user_id`
stays out of every public projection.

In this stack the Next server IS the anonymous visitor: with no session it holds
the anon key, the same credential the browser has. So any function that turns a
public item id into a storage key is callable by the browser too, and an
owner-prefixed key publishes `users.id`.

Two options were put up — accept the leak, or introduce a service-role client —
and **both were rejected in favour of a third that dissolves the problem**:
change the Portfolio key itself. Portfolio keys became **opaque** (`<uuid>.<ext>`,
no owner segment, no filename, no separator at all), and ownership moved to where
it can be asked privately — `public.portfolio_items`, read by narrow
`security definer` booleans. Certificates keep Increment 10's owner-prefixed
contract unchanged, because nothing public ever resolves one.

That turned out to be **strictly stronger** than the check it replaced. Under
Increment 10 a well-formed key was sufficient to write; now a `pending` metadata
row owned by the caller must already exist, so bytes are unreachable until the
product has authorized that exact object. Both an invented key and the old
owner-prefixed shape are refused.

### Two systems, and the orders that make them converge

Postgres and Storage share no transaction, so every sequence is ordered so that a
failure at any step leaves a state that is safe and finishable:

* **ADD** `row(pending) → upload → row(ready)`. The row is the authority (S3), so
  the object identity is decided and recorded before any bytes exist. A pending
  row is invisible to the public, cannot be published (the table refuses it), and
  shows the owner an "unfinished upload" card with Finish and Discard. Finalize
  is idempotent, which is what makes a lost response recoverable rather than
  ambiguous.
* **REMOVE** `row(deleted) → remove object → purge row`. Visibility stops FIRST,
  atomically, before Storage is asked anything — the owner's own RLS policy
  excludes `deleted`, so the item leaves their list and the public projection in
  the same instant. Cleanup failure is deliberately NOT reported as a failed
  delete: telling somebody "could not delete" about an item they can no longer
  see is the one genuinely confusing outcome. Re-running the sequence finishes it.

No scheduler. Nothing pretends the two systems commit together.

### Three findings, each caught by a test rather than by reading the diff

**1. `anon` held TRUNCATE on both new tables.** Supabase's default privileges
grant `arwdDxtm` on every new public table, and **TRUNCATE is not restricted by
RLS**. Enabling row-level security without stripping the defaults first would
have left an anonymous caller able to empty both tables. Every other table in the
repo revokes it; mine didn't. The Jobs migration even documents the reason. Now
asserted by an assertion that names the hazard.

**2. The media route cached for 60 seconds.** The reasoning was that an
unpublished item vanishes from the page anyway, so only a saved media URL could
exploit the gap — which describes the exploit rather than removing it. A saved
`/p/media/<id>` is exactly what somebody keeps, and for a minute after a person
withdrew a photograph, or after the platform delisted their profile, a cache
would still be serving it. **Withdrawal that is "immediate except for a minute"
is not immediate.** Every response is now `no-store`, refusals included — a
cached 404 is the same bug pointing the other way.

**3. The public door was far wider than one signed URL.** This one took two
corrections, and both are recorded in the contract because the second reverses
the first.

The exposure probe was written asserting that an anonymous caller could enumerate
nothing and read nothing directly. **Both assertions failed.** A SELECT policy in
Supabase Storage is consulted by every read-shaped operation, so the policy
intended to let the media route mint one signed URL also permitted bucket
LISTING, a direct unsigned GET, and a HEAD disclosing size and type.

The first conclusion was that this could not be narrowed — "may sign object X"
and "may list objects" looked like one permission. **That was also wrong.**
Storage publishes the operation being performed. A temporary logging predicate
was added to the live policy and each request shape driven against the real API:

```
sign → storage.object.sign          list → storage.object.list
GET  → storage.object.get_authenticated
HEAD → object.head_authenticated_info
GET /object/sign/…?token=… → THE POLICY IS NOT EVALUATED AT ALL
```

That last line is what made the fix possible: fetching a signed URL consults no
policy, because the token is the authorization. So `20260908090001` adds one
clause — `storage.allow_only_operation('storage.object.sign')` — and the door is
now one operation wide. Listing returns empty while published objects exist,
direct GET and HEAD are refused, signing still works, and byte delivery is
untouched.

It **fails closed**: `storage.operation()` reads a GUC with the missing-ok flag,
so outside a Storage request the predicate is false. A direct SQL caller matches
nothing, and a future Storage rename would make published images go missing —
visible, and caught by the probe — never silently readable. pgTAP asserts the
false-outside-a-request behaviour directly.

### What is public, and what the public test actually is

An item is public when it is **explicitly public AND ready AND its owner's
profile is currently listed** — the third read by joining
`profile_public_directory`, the same projection the profile page itself is built
on, so publication cannot mean one thing to a page and another to a photo.
Unlisting withdraws a whole portfolio instantly without rewriting a single saved
visibility, and relisting restores exactly what the owner chose.

The browser-facing contract is `/p/media/<itemId>` and nothing else. The route
proxies bytes, so no key, no signed URL, no token and no owner id reaches the
page. The key is a **separate random uuid** — measured at chance-level hex
agreement with the item id, which matters because item ids are public by
necessity: they are the `<img src>`.

Certificates are the mirror image, and the important assertions are about things
that do not exist: no verification column, no approval state, no reviewer, no
public projection, no anon grant, no publish control in the UI. The platform
stores what a person says they hold and vouches for none of it (S2).

### Composition

`04-account-overview.jpeg` supplied the module shape — icon, title, one line of
explanation, a large number, a supporting line, one enter action — and the two
hub cards adopt it with real data: a real published photograph, and the person's
own certificate names in the place the reference puts a label row. Its stat rail,
learning card, rewards card and network card remain later increments. This is not
the Account Overview redesign; that is Increment 14.

Two visual defects were found in the browser and both fixes landed where the
cause was. The status badge fills at 15% alpha, which is right on a card and
unreadable on a photograph — it now sits on the product's own surface. And the
reorder chevrons did not mirror in RTL, because an SVG does not flip with `dir`;
`rtl:-scale-x-100` is the pattern `supply-boards` already documents as "logical,
not physical".

### Validation

Clean `supabase db reset`. **pgTAP 49 files, 1825 tests, PASS** — new
`48_portfolio_certificates_test.sql` 91/91, `47_` rewritten to 77 as the boundary
moved. **Storage harness 59/59** and **exposure probe 53/53**, both with zero
objects and zero rows left behind — both fail if anything survives. `db lint`
three warnings, all pre-existing. Generated types **+173, no pgTAP pollution**.
`tsc` clean · `eslint` 0 errors (1 pre-existing) · `vitest` **1154/93** (was
1004/84 at Increment 9) · `next build` clean · `check_doc_links` 955 links, 0
broken.

Browser UAT as a real installer through the whole lifecycle: upload → private by
default → public profile hides it and the media route 404s → publish → public
shows it and an anonymous caller fetches the exact bytes → second item → reorder,
public order follows → edit → unpublish, immediate disappearance → delete,
converged with no orphan row and no orphan object. Certificates uploaded, opened
through a real signed read, isolated on four paths, edited, deleted. Persona
downgrade: creation refused, unpublish and delete still work, files still
readable. EN and AR, 1440px and 390px, light and dark.

Every fixture was removed through the product's own convergent sequence rather
than by deleting rows — the teardown was itself a test — leaving 0 rows and 0
objects. No binary fixture is committed anywhere: the probe images are generated
in the page, and the harnesses build their PNG and PDF in memory.

One environment note worth carrying: raw `psql` runs reinstall pgTAP into
`public`, which fails test 29's Advisor rule. Same trap as Increment 9, same fix —
`drop extension pgtap cascade; create extension pgtap with schema extensions;`.

`RUNTIME_STATE.md` is untouched and now twelve increments behind.

---

## Session — Two processes guard one file, and only one of them is Postgres

**Date:** 2026-09-06 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `09a52e4` (Increment 9)

Installer Increment 10: the storage foundation `installer-jobs.md` D5 required
before any Portfolio or Certificate UI. One migration, two private buckets, six
policies, three server helpers, and **no product surface at all** — deliberately.
It answers one question: may this person put this object here, read it back, and
remove it. What an object *means* is Increment 11.

### What was there before: nothing, and one dangerous default

`storage.buckets` held zero rows and `storage.objects` had RLS enabled with zero
policies. So there was no second architecture to avoid building. But the audit
turned up the condition that shaped everything after it: **`anon` and
`authenticated` hold full INSERT/SELECT/UPDATE/DELETE table grants on
`storage.objects`** — Supabase's own default, unchanged here.

That means RLS is the *entire* boundary. There is no narrow column grant behind
it the way `profiles_update_self` has one; every policy added to that table IS
the permission, in full. Which is why the pgTAP file asserts the exact policy set
and the two absences by name, rather than only asserting that the right things
work.

### Two buckets, because the limits are enforced somewhere RLS cannot see

Portfolio and certificates want different rules — 5 MiB of image versus 10 MiB
of PDF. Supabase enforces `allowed_mime_types` and `file_size_limit` **per
bucket, in the Storage service, before Postgres is consulted**, and that point is
unreachable from a policy: `storage.objects.metadata` is NULL at INSERT time
because the row is created before the bytes land.

So in one shared bucket, "certificates may be PDFs and portfolio may not" could
only ever be stated by the application — a rule a caller can skip. Two buckets
put it where the caller cannot reach it. The six policies are also written out
one bucket at a time rather than as three policies matching `bucket_id in (...)`:
widening portfolio reads should take a second edit, in a diff that says the word
certificates.

### A key with no caller-controlled bytes in it

`<owner-uuid>/<object-uuid>.<ext>`. Both middle segments from the specified
sketch are gone — the namespace because the bucket already is one, and the
filename because a name that only ever gets displayed has no business being
load-bearing in a security check.

What is left contains nothing the caller chose. That is what turns the attack
list from things to sanitize into things that cannot be expressed: `../`,
`%2e%2e`, an empty name, an extra segment, `.jpg.html`, uppercase hex, a trailing
newline, and `<uid>9/…` are each refused by the shape or by the equality, never
by a filter someone has to remember to run. The predicate is mirrored in
TypeScript for pre-flight only, and both sides run the same table of attacks so a
divergence surfaces as a confusing failure rather than a dangerous one.

### The gate was wrapped, not widened

`app.is_professional_persona(uuid)` is revoked from every client role, and a
policy expression evaluates as the querying role — so the obvious move was to
grant it to `authenticated`. That would have handed the whole signed-in
population a persona oracle to walk over arbitrary user ids.

`app.can_create_professional_asset()` takes no argument and reads `auth.uid()`
itself, so the only question it can answer is "may I", which the caller already
knows. The predicate stays revoked, and test 47 asserts that it stayed revoked —
the assertion exists because the shortcut is the kind that looks harmless in a
diff.

### The downgrade contract, copied from availability on purpose

INSERT consults the gate. SELECT and DELETE never do. Someone who stops being a
professional keeps every file and keeps the ability to remove it — the same
asymmetry `trg_stamp_availability` already has, where claiming needs the persona
and withdrawing never does. Personal data is not held hostage to a persona value.

It is asserted structurally as well as observed: no read or delete policy
mentions the gate, so there is no expression that *could* refuse them.

And the converse: possession is not identity. A consumer handed an object
directly, bypassing every policy, is still not a professional and is still
refused the next upload. Pinned now because the inference is tempting later.

### No UPDATE policy, and that absence is the overwrite rule

Upsert needs UPDATE on `storage.objects`. Not granting it makes `upsert: true`
fail structurally rather than depending on every future caller remembering to
pass `false` — and the refusal comes back as `AccessDenied` rather than
`KeyAlreadyExists`, which is the proof that it is the missing policy doing it.
The signed upload token carries `upsert:false` inside its own signature as well.

### What the HTTP harness caught that SQL introspection would have got wrong

§23 asked for real Storage API checks rather than policy introspection, and it
was right twice:

**Every Storage refusal is HTTP 400.** The meaning is in the body —
`{"statusCode":"403","code":"AccessDenied"}` — so the status is identical for a
policy denial, a rejected MIME type, an oversized body and a duplicate key. The
first draft of the harness asserted 403/415/413/409 and "failed" eleven times
against a system that was refusing every single attempt correctly. A suite
written from the documentation would have recorded the opposite mistake just as
easily.

**`storage.objects` refuses ALL direct SQL deletion**, for every role including
superuser, via `protect_objects_delete`. The pgTAP delete section was passing for
the wrong reason: it "proved" that another professional's delete removed nothing,
and it was right by accident, because nobody's delete removes anything through
SQL. That section now asserts the trigger and says where the real proof lives;
deletion authority is established over HTTP, which is the only path that exists.

Two smaller findings worth keeping. A refused *read* is indistinguishable from a
key that never existed — the SELECT policy hides the row so completely that
Storage answers `NoSuchKey` — so there is no existence oracle on that path. The
*delete* path does distinguish the two, which is recorded rather than glossed
over: reaching the distinction requires already knowing a full random object id.

### No metadata table, and a test that keeps it that way

Ownership is the key, namespace is the bucket, lookup is the immutable path,
lifecycle is Increment 11's. A registry would duplicate all four and then need
its own consistency rules to keep the duplicate honest. A test asserts the server
module exports exactly three helpers, so a title, caption, issuer or visibility
field cannot quietly arrive here first.

Nothing was added to `public`: the generated types diff is **zero lines**.

### Decisions closed at approval, recorded in §12.1

Four Increment 11 product decisions were taken when this was approved, and they
are written into the contract rather than left in a conversation:

* **S1** portfolio items are private by default and become public only through
  explicit metadata visibility — **the bucket stays private either way**, so
  "public" means a server mints a representation, never that a guessed URL works;
* **S2** certificates stay owner-private self-declared evidence for the Pilot,
  with no invented verification authority and no public read path;
* **S3** metadata is the product authority and deletion **converges** — Postgres
  and Storage are two systems, no transaction spans them, and the idempotent
  delete helper is what lets a retry finish instead of jam;
* **S4** public portfolio is JPEG/PNG/WebP only, and deeper byte/malware scanning
  is deferred as separate server hardening.

S1 and S2 required no change to anything built here, which was the point of
refusing to widen anything: the public path S1 wants is a new server helper over
an unchanged private bucket, and S2's rule is an absence that already exists.

The signature check in `lib/storage/professional-assets.ts` is described
consistently everywhere as what it is — a correctness net running in the caller's
own process, catching a script named `.png` that the bucket's type list cannot.
It is never called a boundary. S4 is what makes that honest rather than a gap.

### Validation

Clean `supabase db reset`. **pgTAP 48 files, 1724 tests, PASS** — new
`47_professional_asset_storage_test.sql` is 67/67. Storage API harness **43/43,
0 objects left behind** (it fails if any survive). `db lint public,app` three
warnings, all pre-existing. Generated types **0 lines changed**. `tsc --noEmit`
clean · `eslint src` 0 errors (1 pre-existing warning) · `vitest` **1061/86** (was
1004/84) · `next build` clean with no new routes · `check_doc_links` 955 links,
0 broken.

No binary fixture is committed: the PNG and PDF the harness uploads are generated
in memory, and the one persona it changes is restored in a `finally`. Nothing was
seeded — there are no fake portfolio items and no fake certificates, because
there is nothing yet for them to mean.

`docs/database/media-storage.md` **will not exist**. What shipped is deliberately
narrower than the name that section promised: chat attachments and job-progress
photos have different relationship semantics — a chat attachment is readable by a
conversation, not by an owner — and designing their authorization alongside this
one would have meant guessing at it. The three references that named that file
now say so.

`RUNTIME_STATE.md` is untouched and now eleven increments behind.

---

## Session — A hundred percent is a claim, and somebody else answers it

**Date:** 2026-09-05 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `4e5690b` (Increment 8)

Installer Increment 9: the work itself. Two routes for the professional, one
panel added to the poster's existing job detail, three notifications, and one
migration. No status was added, no lifecycle rule moved, and the four Increment 6
RPCs kept their signatures.

### Three policies, one projection

`job_assignments` was already readable: `job_assignments_select_installer` is a
flat column check, `installer_user_id = auth.uid()`, with **no status
predicate**. So was the progress history — `job_progress_select_parties` admits
both parties, which is why this increment added no seam for it and both sides
read the base table through one query function.

What was not readable was everything that makes an assignment a RECORD rather
than a pile of uuids, and three separate policies each withheld a different piece
of it:

* `organizations_select_member` — an installer is not a member of the
  organization that hired them, so "who am I doing this work for" was
  unanswerable on the very surface built to answer it;
* `trades_select_active` — a retired trade vanishes, and §24 needs the label the
  work was agreed under;
* `jobs_select_assigned_installer` — carries `and a.status <> 'cancelled'`, so
  the moment an engagement is cancelled the installer loses the job behind it,
  while §19 needs exactly the opposite.

Each of those is a rule worth keeping. Relaxing the trades one puts retired
trades back in the "post a job" dropdown, which is the defect Increment 7 fixed;
an installer policy on `organizations` would hand the whole pool every future
column of the tenancy root. So `my_job_assignments` answers past all three
without widening any, and a projection names its columns where a policy names
none and grants every column added after it.

`site_address` is the one column with a condition on it. §11 releases the address
to the professional who holds the work, which is what
`jobs_select_assigned_installer` already encodes, cancellation clause included.
The projection **reproduces** that clause rather than relaxing it — live, the
address is theirs; cancelled, it is withheld again and the rule is stated on
screen instead of leaving a blank. The projection is never wider than the policy
it reads past.

### The line this increment exists to draw

The installer reports; the organization confirms. Everything else is arrangement
around that one fact.

At 100 percent the assignment stays `in_progress`, the job stays `awarded`,
`completed_at` stays null, and the installer's page says *"You reported this work
as finished — there is nothing further for you to do here."* It is derived
presentation, not a fifth `job_assignment_status` and not a persisted
`waiting_review`: the moment a claim is stored as a state, it starts looking like
a state its author had the authority to set.

And the absence of a completion control is **structural rather than rendered**.
`assignment-forms.ts` exports four actions and none of them completes for an
installer; there is no RPC an installer surface could call if it tried. That is
why the §16 test can pass — it asserts a capability that does not exist, not a
button that is merely hidden. pgTAP asserts the other half: the installer is
refused with 42501 at 100 percent, twice.

### An organization recipient that is not a coin flip

Increment 8 RESERVED `job.application.submitted` → the poster, because
`app.notify_org` needs a capability and the domain offered two equally plausible
ones. That reservation still stands, and test 42 now asserts it by name.

The three events wired here are different, and the reason is structural rather
than editorial: **`job.post` has no role anywhere in the assignment lifecycle.**
`app.can_post_job` is consulted by `job_create`, `job_update`, `job_publish`,
`job_close` and `job_cancel` — and by none of the four assignment RPCs. Every
action a recipient could take in response to these notices requires `job.manage`
and refuses `job.post`. So the capability is read off the action the notice asks
somebody to take; a notice delivered anywhere else would be one its reader is
refused permission to act on.

`job.assignment.ready` fires on the **transition** to 100, not the value —
`job_progress_add` compares against the row it read before its own update, so an
installer correcting a note at 100 announces it once. `job.assignment.cancelled`
carries the same two params on both of its paths, because the organization's copy
cannot name the organization to itself and a body referencing `{org_name}` would
render a hole on one branch.

### What the guards found that review would not have

**`server-only` caught a client component reaching into database code.**
`readyForCompletion` and `featuredAssignment` had been filed under
`server/queries` beside the reads, and the import threw the moment
`/home` needed them. The guard was right and the fix was not to mock it away:
none of that is server code. Every consumer is a client component, so the state
model moved to `lib/work/assignment-state.ts` — the same split
`lib/nav/personal-modules.ts` already makes, and for the same stated reason.

**A browser found `1%` where the data said 100.** `formatPercent` already divides
by 100; four call sites divided again. No test looked at the rendered string —
they all asserted the aria value, which was correct. The regression tests now
assert the string, which is the thing a person reads.

**`table-layout: auto` meant `RecordCell` could never truncate.** The visual
review found the history list clipping its own action column: the table wanted
966px in a 785px container. `RecordCell` carries `truncate` by design, but a cell
sized to its content has nothing to truncate against, so a long title silently
pushed `Agreed`, `Assigned` and `View` into the horizontal scroller — the reader
had to scroll sideways to discover an action existed. `DataTable` gained an
opt-in `grow` column flag (`w-full max-w-0`), which is what makes that existing
`truncate` fire. No existing table changes shape.

The same review found an English job title rendering as `…aircase cladding -
Fifth Settlement` in the Arabic workspace. An LTR string inside an RTL container
inherits RTL, so `text-overflow` clips the front and the reader loses precisely
the words that identify the record. `dir="auto"` on user-entered text resolves
direction per value from its first strong character — verified in the browser as
`englishTitle: ltr, arabicTitle: rtl, pageDir: rtl`, in the same node. It is
deliberately not conditional on locale; a component branching on locale would be
the Arabic-only rule the UI contract forbids.

### Composition, and what the reference could not have

`03-my-work.jpeg` supplied the skeleton and the weighting: header, status strip,
one dominant current-work block, the historical list, a context column. What it
also supplied — a project photograph, a documents-and-files panel, a quick-tools
rail, client star ratings, "completed this month", and four tabs with no
`job_assignment_status` behind them — has no authority anywhere in this product,
so it is absent rather than postponed.

The photo slot is not left empty, because an empty designed slot is worse than
none: it carries `Monogram`, which is the answer this codebase already gives to
"there is no image pipeline yet". The list shows **one** status chip per row like
the reference does; the readiness marker lives on the featured block, the detail,
the poster's panel and `/home`, and repeating it in the history list was what
cost the row its action column. The organization folded into the identity cell
because the monogram beside it was already the organization — a column naming the
same thing twice.

The page hierarchy survives empty data, which was the point of §22: with no
assignments at all it still renders its header, its tabs, a designed featured
empty state and a summary reading honest zeros. Content disappears; structure
does not.

### Validation

Clean `supabase db reset`. **pgTAP 47 files, 1657 tests, PASS** — new
`46_job_assignment_work_test.sql` is 65/65. The full-suite run earned its keep
again: it caught test 29's Advisor rule (pgTAP recreated in `public` rather than
`extensions` by raw psql runs) and test 42's notification claim, now an
allow-list that fails the moment a sixth event appears without anybody deciding
it should. Neither was reachable from the files this increment added.

`db lint public,app` three warnings, all pre-existing. Generated types **+32
lines, 0 deletions**. `tsc --noEmit` clean · `eslint src` 0 errors (1 pre-existing
warning) · `vitest` **1004/84** (was 898/78) · `next build` clean ·
`check_doc_links` 950 links, 0 broken.

Browser UAT as both parties, every state through a real RPC: apply → award →
bridge into My Work → start → 25 → 60 → 100 → verified against the database that
the assignment was still `in_progress` with the job still `awarded` → poster
confirmed, completing assignment and job in one transaction → a second engagement
cancelled by the installer, returning the job to `open` and notifying the
organization with the reason. Arabic RTL and 390px verified on every surface;
light and dark on three. Two visual defects were found this way and fixed, and
both fixes landed in the Foundation rather than on the page.

Every fixture either run created was removed afterwards — five jobs, five
applications, five assignments, seven progress reports and thirteen
notifications — and the append-only audit rows were left where they are.
`public.job_progress_updates`' delete guard was lifted explicitly for each
teardown and restored immediately; `public.audit_log` was never touched, and
**29 job audit rows remain**.

`RUNTIME_STATE.md` is untouched and now ten increments behind.

---

## Session — An application outlives the opening it was for

**Date:** 2026-09-03 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `db1d983` (Increment 7)

Installer Increment 8: the other side of Jobs. Three routes — discovery, one
opening, and the caller's own candidacies — plus apply, withdraw, re-apply, the
two applicant-facing decision notices, and one entry point on `/home`. Two
migrations, both additive, and no lifecycle rule changed anywhere.

### What the read model already answered, and what it did not

Increment 6 shipped both installer-facing seams, and they were better than
expected. `open_job_opportunities` already carries `poster_org_name`, so §19's
"safe posting identity" needed no new projection at all. Both seams join
`public.trades` **inside** a definer, so `trades_select_active` never sees them
and a retired trade keeps its historical label on this side for free — §20 was
satisfied before the increment started.

What was missing was smaller and sharper. `my_job_applications` carried the LIST
half of a job: title, trade, amount, city, status, poster. Not the description,
the duration, the dates or the publication time. Those are exactly what somebody
re-reading their own candidacy needs — *what did I say I would do, and by when* —
and without them the installer's detail route would have had to render two
different pages depending on whether the opening happened to still be
discoverable today.

So the projection gained five columns, every one of them ALREADY public in
`open_job_opportunities` to any authenticated caller, and here narrower still:
only on the caller's own application, resolved from `auth.uid()` inside the
definer with no parameter to point elsewhere. Still no `site_address`, no
competing application, no poster-side management column. DROP + CREATE rather
than CREATE OR REPLACE, because the reader's `RETURNS TABLE` signature changed —
which destroys the ACL, so every grant is reasserted verbatim and test 45 asserts
that no client role can write through the view.

### The two ways a job stops being readable, and only one of them is right

An opening leaves discovery five ways: awarded elsewhere, closed, cancelled,
completed, or its poster's verification lapsing. The last of those rewrites no
row at all — the live join simply stops matching — which is why it is the one the
test uses. In every case the OPENING should disappear from the board and the
APPLICATION should not, and the detail route makes that structural: it reads
discovery first and falls back to the caller's own record, so a job somebody
applied to never 404s on them, while a job they never applied to and which has
left discovery is an ordinary not-found. Which of the two seams answers IS the
state.

### O5, on the side where it would have been easiest to lose

The reference board leads with "96% matched to your skills" on every card. The
temptation on this surface is not a policy — it is a default: show me jobs in my
trades first, and the restriction the database refuses to make arrives as a
convenience.

So the trade filter is unset by default, nothing on the route reads
`user_trades`, and the note under the toolbar says so in the reader's own words —
placed there because the trade dropdown is the one control a professional could
reasonably mistake for a rule about who is allowed to apply. Asserted three ways:
structurally (neither installer-facing projection mentions `user_trades`), at the
query layer (no trade filter unless the reader picked one), and behaviourally —
Mahmoud, whose only declared trade is `electrical`, sees a `marble_granite` job
and applies to it successfully. The browser pass ran the mirror image: Sayed,
marble only, applied to an electrical villa job and was accepted into it.

### Re-applying is the same call, not a second one

`job_application_submit` returns a caller's own `withdrawn` row to `submitted` on
the SAME id. So there is one wrapper, one action and one dialog for both, and a
test asserts the second call is the first one. A separate "reapply" path would
have been a second writer of one row, kept in step by hand.

The UI offers it only where the RPC would allow it, which needs a fact the
application row does not hold: `job_status = 'open'` is visible there, the
poster's CURRENT verification is not. So the tracking page asks discovery which
of its jobs are still live — one small read for the whole page — and the
withdrawn-and-no-longer-reapplicable case gets its own sentence rather than
sharing a grey badge with rejection. "You withdrew this" and "you were not
selected" are different facts about the same person.

### Telling somebody a decision was made about them

Two events, `job.application.accepted` and `job.application.rejected`, through
`app.notify` rather than `app.notify_org` — every recipient is named by
`job_applications.applicant_user_id`, so there is no fan-out, no capability
lookup and no owner fallback, because there is no set to choose from.

**The award notifies the losers too.** `job_application_accept` auto-rejects
every other live candidacy in the same statement; those people were rejected as
surely as one rejected by hand. The bare `UPDATE` became a `FOR ... RETURNING`
loop so the recipients come from the write itself rather than from a second query
that could disagree with it. Telling the winner and silently closing four other
applications is the partial state this architecture exists to prevent.

**`job.application.submitted` → the poster stays RESERVED.** `app.notify_org`
delivers against a capability and this domain has two plausible answers —
`job.post`, whoever authored the opening, and `job.manage`, whoever decides its
applications — with nothing in the approved contract choosing between them.
Guessing would install a recipient rule by accident. Test 42's old blanket "this
increment emits NO notification" was superseded by two stronger claims: the only
Jobs notifications are the two applicant-facing decisions, and every one of them
reached the applicant it was about.

### One English sentence that had to stop being one

The auto-rejection writes `decision_reason = 'the job was awarded to another
applicant'` — our sentence, not the poster's, stored in a column the applicant
reads. Rendering it raw shows an Arabic reader English, and makes it look like
the organization typed it. The status layer now swaps that one constant for a
translated line, as a named export rather than a literal buried in a component,
so the day the database sentence changes there is one place to change with it.
Storing a key instead would be better and is an Increment 6 authority change, not
this increment's.

### An Arabic label that was right on one surface and wrong on the other

The four `applicationStatus` labels are the single status layer §22 asks for, and
Increment 8 is the first time they appear on both sides. The Arabic ones had been
written for the poster's queue, describing somebody else: `سحب طلبه` — *he
withdrew his application* — read as a sentence about a third party the moment it
sat on the reader's own row. Found in the browser, in Arabic, not by a test. They
are now states named as states, which is correct from either side.

### Foundation

No gap. `ButtonLink`, `BriefcaseIcon` and the shared status badges arrived in
Increment 7; `FilterBar` was already the canonical list toolbar and took search
plus the three selects unchanged; `ConfirmDialog`'s `formAction` render-prop
carried both the apply dialog with its note field and the withdrawal. The one
composition decision worth recording is that the trade filter offers the ACTIVE
catalog while the governorate filter offers the values that actually exist —
`jobs.governorate` is free text a poster typed, not a key from the onboarding
location catalog, so labelling it through `t()` would have printed the message
path.

### Validation

Clean `supabase db reset`. **pgTAP 46 files, 1591 tests, PASS** — new
`45_installer_job_experience_test.sql` is 33/33, and 1591 − 1557 is that file
plus the one assertion test 42 gained. The full-suite run is what caught both
regressions this increment produced: test 29's Advisor rule, failing because I
had recreated pgTAP in `public` rather than `extensions` while regenerating
types, and test 42's superseded notification claim. Neither was reachable from
the three files the increment added.

`db lint public,app` reports three warnings, all pre-existing. Generated types
**+5 lines, 0 deletions**. `tsc --noEmit` clean · `eslint src` 0 errors (1
pre-existing warning) · `vitest` **898/78** (was 809/73) · `next build` clean ·
`check_doc_links` 950 links, 0 broken.

Browser UAT as Sayed, every state through a real RPC: apply off-trade with a
note → withdraw → re-apply, verified against the database as the SAME row id and
the SAME `created_at` → declined with a reason on one job → awarded on another,
with the auto-closed rival notified in the same transaction. Arabic RTL with no
raw enum, key or message path; 390px with no overflow and the parent Jobs entry
lit on a nested route in the bottom rail; dark with zero inline colours in
`main`. Every fixture the run created was deleted afterwards — two jobs, three
applications, one assignment and three notifications — and the append-only audit
rows were left where they are.

`RUNTIME_STATE.md` is untouched and now nine increments behind.

---

## Session — Whoever applied has already told you who they are

**Date:** 2026-09-03 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `f5f2878` (Increment 6)

Installer Increment 7: the organization's side of Jobs, end to end — list,
create, edit, publish, applicants, award, decline, close, cancel. Five routes on
the Increment 6 authority, and three migrations that exist because building the
screens found three things the database could not answer.

### The read model had no poster in it

Increment 6 shipped `open_job_opportunities` and `my_job_applications` — both
installer-facing — and nothing for the party who actually has to decide.
`installer-jobs.md` §11 already named the fix: *"application views join
`profile_public_directory` and read nothing else."* That instruction cannot be
implemented. The projection exposes `profiles.id` and deliberately never
`user_id`, so there is **no key** to join an application to it; and the join it
describes is an INNER one against `public_profile_status = 'listed'`, a column
whose default is `hidden` — 17 of 26 profiles today. A poster-side queue built
that way renders most applicants anonymous, and the poster chooses who to hand
work to from a list of blanks.

`job_applicants` returns identity for **every** applicant instead. The argument
is not convenience: somebody who applies to your job has, by that act, told you
who they are, which is a party-to-a-transaction fact rather than a directory
lookup. It still returns no contact channel, no address, no travel radius, no
private lead-time preference, no `consumer_*` column and no `applicant_user_id`
— those are what §11 protects, and each remains unreachable. Recorded as §3.6
departure 10, and it is the milestone's **only widening**; the other nine narrow.

### Retirement kept the row and lost the word

`jobs.trade_id` is `not null references public.trades on delete restrict`, so
retiring a trade is designed to leave every historical job intact. It does — in
the table. What it did not leave intact was the poster's ability to **read** the
label: `trades_select_active` withholds inactive rows, so the embed the list page
uses returns null and a job the organization posted itself, in a trade it chose
itself, shows a dash.

The one-line fix would have been another permissive policy on `public.trades`,
and it is the wrong line. **A policy widens the table; it does not answer the
question.** Every `from("trades")` in the product would start returning that row,
`loadTradeCatalog()` included — which is the vocabulary the "post a job" dropdown
renders. The retired trade would come back as a *selectable option*, the exact
outcome `trades_select_active` exists to prevent, leaving only the RPC's refusal
between a poster and picking it.

So `job_trade_labels` answers one question and no other: for jobs the caller's
organization posted, which trade were they posted in, and is it still active.
`44_job_trade_labels_test.sql` asserts the non-widening **in the same session
that successfully reads the historical label** — the same caller still sees zero
retired rows in `public.trades`, and `job_create` still refuses one.

### Reading a retired label is not permission to post in one

Restoring the label exposed the second half: `job_update` resolved `p_trade_key`
against `is_active` and refused anything else, so a poster whose job sat under a
retired trade could not fix a typo in the title. The whole edit was refused
because of the value it was *retaining*.

Retirement must stop a trade being **chosen**, not freeze the job that already
holds one. Resolution now happens in two steps — resolve the key at all, then
accept an inactive one **only when it is the id this job already holds**. Another
job's retired trade, even one the same caller can read a label for, is still
refused. `job_create` gets no exception because there is nothing to retain, and
`job_publish` keeps refusing: editing is private housekeeping, publishing is the
moment the job enters the installer pool, and the platform's decision to withdraw
a trade has to bite somewhere.

The post-application freeze survives untouched, and by construction rather than
by care: its check compares the **resolved id** against the **stored** one, so
retaining a retired trade is not a change and passes, while switching off one on
a job with applications is refused exactly as before. §C3 asserts both halves.

In the form this is one option outside the catalog — the trade *this* job holds,
when retired, labelled as no longer offered. The catalog stays active-only, so
creating still cannot reach a retired trade. Without the option the select had
nothing matching its own value, submitted blank, and the edit was refused for a
field the poster never touched.

### Where affordance stops and authority starts

Three places the UI declines to offer something the server would refuse: the
offer and trade freeze on the form once applications exist; the edit route
renders a notice rather than a form past `open`; and **an awarded job has no
Cancel button at all**, because Increment 6's review removed `awarded → cancelled`
and the two-step rule is stated instead. None of the three is a check. The server
decides all of them, and a test asserts the button's absence rather than the
refusal's presence.

Capabilities are honoured separately even though the nav gate is their union:
`job.post OR job.manage` is what makes the module reachable — either alone is a
reason to be there, and gating on `job.post` would hide the queue from the person
whose whole job is working it — but a `job.post` holder sees Publish and Edit and
no Award, and a `job.manage` holder the reverse. Verified live as Laila, who
holds `job.post` and not `job.manage`.

Nothing invents data. No fit score, no ranking, no recommendation, no match
count, no contact detail — none has any backing in this repository, and a number
the product invented is one the poster would then trust. A test asserts their
absence.

### Two Foundation gaps, closed in the Foundation

No briefcase glyph existed; reusing the wrench would have made "people we could
hire" and "work we are hiring for" the same icon on a collapsed rail. And there
was no canonical link-styled-as-button, because until now no surface had a
primary *go and do this* destination — `<button onClick={router.push}>` would
have cost middle-click, open-in-new-tab and the correct role. `ButtonLink` shares
one `controlClass` with `Button` so the two cannot drift, and is written up as
`UI_CONTRACT.md`'s R6 worked example.

### Three things found by running something other than the unit tests

**The browser found `EGP 22,500.00 EGP`.** `formatMoney` already emits the
currency and the code appended it again, at three sites. No test looked at the
rendered money string. There is one now.

**Raw `psql` found that `43` never ran to completion.** Its `results_eq` compares
`column_name` — collation `C` — against a bare literal under this database's ICU
default, which raises *"could not determine which collation to use"* and **aborts
the transaction** rather than failing one assertion. It had been validated by
grepping for `not ok`, which an aborted run never prints. Two real defects were
hiding behind that: `plan(21)` for a file with 22 assertions, and a grant
assertion counting the view *owner's* privileges, which could never have passed.
The same discovery caught ~147 lines of pgTAP function/view pollution baked into
`database.types.ts`, because `create extension` commits outside the test
transaction — regenerated with it dropped, and the diff is now the two views and
nothing else.

**The full suite found an O5 guard the three new files could not.**
`41_trade_taxonomy_test.sql` asserts that the only functions mentioning
`user_trades` are its writer and the public projection — and `app._job_applicants`
reads it to put trades on an applicant card. The allow-list gained that one name,
with the reason: it projects trades for **display** and filters nothing by them,
and `43` §C asserts the absence of a trade filter separately. The guard still
bites — writing a name into that list is a deliberate act someone has to defend
in review, which is exactly what it is for.

### Validation

Clean `supabase db reset`. **pgTAP 45 files, 1557 tests, PASS** — new
`43_job_applicants_projection_test.sql` 22/22 and `44_job_trade_labels_test.sql`
30/30, and 1557 − 1505 is exactly those two files, so no existing count moved.
`db lint public,app` reports three warnings, all pre-existing and none from these
migrations. Generated types **+28 lines, 0 deletions** — the two views, nothing
else. `tsc --noEmit` clean · `eslint src` 0 errors (1 pre-existing warning) ·
`vitest` **809/73** (was 713/67) · `next build` clean · `check_doc_links` 950
links, 0 broken.

Browser UAT against the real RPCs, twice. The lifecycle: draft → publish → two
real applications → decline with a required reason → award, with the DB
confirming the job awarded, one scheduled assignment at the frozen amount, and
the declined applicant's own reason preserved. Then retirement: the label
surviving on list and detail, the create dropdown excluding it, an edit saving
while retaining it, and Publish still refusing with *"That trade is not
available."* Arabic RTL clean with no raw enum, key or message path; 390px with
no overflow; dark with zero inline colours in `main`. Every fixture the runs
created was removed afterwards — the database is back to two seeded jobs and no
applications, because a state that arrives by INSERT proves nothing about the
authority meant to produce it.

`RUNTIME_STATE.md` is untouched and now eight increments behind.

---

## Session — One organization, one person, and no client allowed to write it

**Date:** 2026-09-02 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `4df3e64` (Increment 5)

Installer Increment 6: the Jobs domain, database only. Four tables, three enums,
thirteen RPCs, two read projections, no UI. It is the authority Increments 7, 8
and 9 will sit on, built ahead of them so the interfaces have nothing to decide.

### Why it does not reuse the commerce domain next to it

An RFQ, a quotation and an order are all **organization ↔ organization**: two
tenants, two capability sets, and every policy is a pair of org predicates. A job
is **organization → PERSON**, and the person's authority is `auth.uid()` and
nothing else.

Reusing `orders` would have given the installer an org-shaped seat at a table
where they have no organization, and the first refactor that noticed the symmetry
would have collapsed the installer's read of their own work onto an org-membership
check — silently handing installers tenant reads. `job_assignments` carries
`installer_user_id` and `poster_org_id` as flat denormalised columns for exactly
that reason: every installer-side policy is a column check against `auth.uid()`,
and none of them can be rewritten into an org predicate without the rewrite being
obvious.

### Four rules made structural rather than conventional

**No client DML.** Not one `INSERT`/`UPDATE`/`DELETE` grant on any of the four
tables in any role, `service_role` included, and no non-`SELECT` policy. RLS
answers who may READ a row; the RPCs answer who may CHANGE it, and the two
questions never share a predicate.

**Verification suppression is derived.** Nothing caches `is_verified` onto a job.
Discovery and new applications join the live organizations row, so a lapse hides
a job with no row rewritten and a restore brings it back with no backfill. A
denormalised copy freezes the wrong answer in *both* directions — a suppressed
job staying visible, a re-verified org's jobs staying buried — and neither shows
up until somebody complains. The test revokes verification and watches discovery
change while `status` stays `open`.

**One active assignment, at the storage layer.**
`ux_job_assignments_active_job unique (job_id) where status <> 'cancelled'`. The
accept path locks the job, but the *guarantee* is the index: two concurrent
accepts collide on it and the second transaction rolls back whole. The test
attacks it with a raw INSERT rather than through the RPC, because an RPC-level
check is only as good as the next RPC.

**Trade is never authority (O5).** Asserted three ways structurally — no policy in
the domain mentions `user_trades`, no Jobs function reads it, no Jobs function
writes `public.trades`. This is the most likely regression in the whole milestone
*because it feels like a feature*: "only show matching jobs", then "only let
matching installers apply", and O5 is gone without a line of it being discussed.
By the time it fails behaviourally a real installer has already been refused work
they were allowed to take. Behaviourally too: Mahmoud, whose only declared trade
is `electrical`, applies to a `marble_granite` job and succeeds.

### The authority line that matters most

**The installer cannot complete their own work record.** They start, they report
progress, they reach 100 — and the assignment is still `in_progress` and the job
still `awarded`. 100% is a *claim of readiness*; the posting organization
confirms it. A rating anchored to work the rated party declared finished about
themselves is not evidence, and this is the increment where that becomes true
rather than intended.

### Nine departures from the approved spec, all deliberate

Recorded in a new §3.6 of `installer-jobs.md`. Seven are narrowings; two are the
review's own lifecycle corrections.

The one worth arguing about is **"active org"**. §10.3's table says `job_create`
requires an active organization, and read literally that means
`status = 'active'` — which would lock an organization in `pending_verification`
out of drafting, the exact line the same section says verification must never
cross. Everywhere else in this repository `status = 'active'` is a
DISCOVERABILITY condition; the public directory and the catalog projection both
use it that way. So drafting is gated on *not suspended, not archived*, and
publishing keeps `is_verified AND status = 'active'`, because that IS the
discoverability gate. The document now says so.

The others: no client write grant (narrows §10.4); the offer freeze extended to
`trade_id`, because an applicant consented to an amount FOR A TRADE; three
lifecycle guards as triggers, which catch us rather than a browser; the agreed
compensation snapshotted onto the assignment; two extra audit actions; and a
second read seam, `my_job_applications` — needed because the `jobs` policy
deliberately excludes applicants (the base row carries `site_address`, withheld
until assignment), which leaves an applicant's own candidacy as a `job_id` and a
status rather than a record a person can read.

### The two corrections review asked for

**`awarded → cancelled` is gone.** An awarded job has somebody holding live work
on it. Cancelling the opening in one step ended that engagement as an *unnamed
side effect* — closed by a path the poster never aimed at the installer, and the
reason left on the record was the one written about the job, not about the work.
Now `job_cancel` takes `draft` and `open` only, the trigger refuses the edge, and
the block inside `job_cancel` that used to cancel the live assignment is gone
because it became unreachable. The poster ends the engagement first, with its own
required reason, which returns the job to `open`; the opening is cancelled from
there. Two acts, two reasons, in the order the installer experiences them.

**A withdrawal is reversible; a decision is not.** `job_application_submit`
returns a caller's own `withdrawn` row to `submitted` on the **same id**,
atomically under the job lock — but only after passing the same two gates a
first-time applicant passes, so withdrawing is never a door back in that a
newcomer does not have. `created_at` survives, because it is the honest record of
when this person first put their name forward. `accepted` and `rejected` return
**unchanged**, not one column touched: both are the poster's decisions, and
reversing either from the applicant's side would let someone re-enter a
competition they had already been told they lost.
`app.job_applications_status_guard()` permits exactly one edge out of a
non-`submitted` state, so a future write path cannot widen it by accident.

### A deadlock caught by reading rather than by testing

`job_cancel` locked jobs → assignment; `job_assignment_cancel` locked assignment
→ jobs. A cycle, and two concurrent cancels would have deadlocked. No test would
have found it — pgTAP runs one transaction. Every write path that touches two
rows now takes `jobs` first, and the ones that need the child's `job_id` read it
unlocked, take the job lock, then re-read the child `for update`.

### Validation

Clean `supabase db reset`. **pgTAP 43 files, 1505 tests, PASS** — new
`42_jobs_domain_test.sql` is **162/162**, and 1505 − 1343 is exactly the new file,
so no existing count moved. Generated types **+464 lines, 0 deletions**, and
byte-identical after the two corrections (no signature or enum drift).
`tsc --noEmit` clean · `eslint src` 0 errors (1 pre-existing warning) ·
`vitest` 713/67 unchanged · `check_doc_links` 950 links, 0 broken.

Fixtures are two jobs and one capability grant, and deliberately no applications,
assignments or progress: those are LIFECYCLE, and a state that arrives by INSERT
proves nothing about the authority meant to produce it. Laila holds `job.post`
and NOT `job.manage`, so the difference between the two keys is testable rather
than assumed.

### One trap worth knowing

`create extension if not exists pgtap` sits **before** `begin;` in every test
file, so it commits. Running a single test manually with `psql -f` therefore
leaves pgTAP's own `tap_funky` and `pg_all_foreign_keys` views in `public` — and
test 29's "no SECURITY DEFINER view in public" sweep then flags them. It cost a
real investigation into a failure this increment had not caused. **The suite is
only trustworthy from a clean reset.**

### Unfinished work, explicitly

- **`NAV_CAPS` does not yet list `job.post` / `job.manage`**
  (`frontend/src/lib/nav/modules.ts`). Correct for a database-only increment, and
  Increment 7 needs it or the poster module dead-ends.
- **Reviews (§6) are not implemented** — Increment 12. The seam is
  `job_reviews.assignment_id → job_assignments.id` and needed no column here.
- **No notifications.** `ck_notifications_event_type_known` is untouched and a
  test asserts zero `job%` notification rows. The seams a later increment would
  wire are `job.application.submitted` to the poster and `accepted`/`rejected` to
  the applicant.
- **The Installer aftercare pass and the site-wide UI consistency audit remain
  deferred**, unchanged from the previous entry. `UI_CONTRACT.md` stays in force
  for new UI; this increment had none.
- **`RUNTIME_STATE.md` is still not refreshed**, now seven increments behind.
  Untouched here by instruction.

### Two things worth knowing next time

- **A lock cycle is invisible to a test suite that runs one transaction.** The
  only way it was going to be found was by reading the four write paths together
  and asking which order each took its locks in.
- **A literal reading of a spec can contradict the spec.** `status = 'active'`
  appears in §10.3 and would have broken the rule stated two paragraphs above it.
  The fix was to look at what that literal means everywhere else in the
  repository — discoverability, every time — rather than to implement the
  sentence.

---

## Session — Two vocabularies for one claim, and only one of them was authority

**Date:** 2026-09-01 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `143229f` (UI Foundation v1)

Installer Increment 5: the trade taxonomy moves out of free text and into the
database. Reference data, a join table, one atomic writer, and the three surfaces
that already showed a specialty now show the canonical one. No Jobs.

### The model

`public.trades` is a vocabulary: `id` (the future `jobs.trade_id` target), a
`key` shaped by a check constraint, `is_active`, `sort_order`. **No `name_en` /
`name_ar`** — labels stay in the i18n catalogs keyed by `key`, so a translation
fix is a frontend change and not a migration. `public.user_trades` is
`(user_id, trade_id)` with `is_primary`, and no `organization_id`: a trade is a
person's practice, and hanging it off a membership would delete it the day an
employment ended.

Seven seeded keys — `kitchens_doors`, `plumbing`, `electrical`, `hvac`,
`gypsum_paint`, `tiling`, `marble_granite`. The first five are
`SPECIALIZATIONS.installer_technician` verbatim. The last two exist because the
demo world already contains them and the five cannot express them.

### The write path is narrower than the approved spec, deliberately

§4.3 of `installer-jobs.md` specified "a user reads and writes their own rows".
What shipped grants **no client write at all**, in any role, with no write policy:
`public.user_trades_set` is the only writer.

A client able to write directly would perform one user gesture as three
statements, and between any two of them the selection is a state nobody asked for
— zero primaries mid-swap, or two if the calls landed out of order. Removing the
grant makes that unreachable rather than merely unlikely.
`ux_user_trades_one_primary unique (user_id) where is_primary` is the backstop
underneath it. The doc is reconciled to what shipped, with the reasoning, rather
than left describing a design that was reconsidered.

The RPC takes **no user id**: acting on someone else is not a refused request,
it is an unexpressible one. Authority is `app.is_professional_persona` —
Increment 2's predicate, unchanged — which reads `users` and
`individual_onboarding` and **never `user_trades`**, so holding a trade can never
be what proves you were allowed to hold it.

It is also narrower than `individual_save_professional`, which additionally admits
a caller mid-onboarding on the strength of their selected TRACK. A track carries no
concrete type, so there is no answer yet to which trades apply.

### One primary, and a rule for every case

Exactly one primary whenever the selection is non-empty, none when it is empty.
A null `p_primary_key` means "you choose", and the choice is the FIRST submitted
key — an order the caller controls and can therefore predict.

| Case | Result |
|---|---|
| first trade selected | it becomes primary |
| primary changed | named key is primary; the previous one stays selected |
| primary removed | the first REMAINING key becomes primary |
| non-primary removed | the primary is untouched |
| duplicates submitted | deduplicated; converges rather than erroring |
| empty or null set | every row deleted; no primary |
| unknown key | `22023`, whole call refused |
| inactive key, not held | `22023` — cannot be NEWLY selected |
| inactive key, already held | **accepted** |

The last row is the one worth arguing about. Refusing every inactive key reads as
stricter and is worse: a trade retired under someone's feet would make every future
save of their profile fail, for a choice they made before the retirement existed.

Because the call is a complete DESCRIPTION rather than a delta, two submissions in
flight converge on whichever lands last. The selector posts the same way, and
applies the same promote-a-survivor rule on screen, so the page after a save is
the page before it.

**Stricter than the product contract in one place:** the contract says one of the
selected trades *may* be primary. The implementation requires one whenever the
selection is non-empty. Optional would have made four of the rows above ambiguous.

### It does not guess

`individual_onboarding.prof_specialization` holds two conventions: a vocabulary key
where the onboarding chips wrote it, and free prose in every seeded and staging
professional. The migration's backfill matches **by exact key equality only**. It
parses nothing.

Mapping "Plumbing and sanitary fitting" onto `plumbing` looks obvious and is a
guess; the next sentence is "Plumbing and gypsum", and a guess that is right four
times and wrong once has published a false claim on somebody's public profile.

The demo world is resolved instead **explicitly, by user id**, in `seed-pilot.sql`
§10.3b, where a human wrote each pair down and a reviewer can check them line by
line. Heba Kamal (interior designer) and the site engineer are left **unmapped** —
the Pilot vocabulary is installer trades, and covering them means modelling two
more professions to decorate a demo.

### A latent defect the taxonomy work surfaced

Because `prof_specialization` holds prose, and all three surfaces rendered it
through the message catalog, a stranger reading Sayed's public profile saw

    onboarding.professional.specializations.Marble and granite fixing

`t()` returns the KEY PATH when nothing resolves — the same failure mode as the
stored-language defect fixed one increment ago, one column over.
`specializationLabel()` translates a key and prints prose as prose. It never
infers a trade. `tradeLabel()` does the same for canonical keys, falling back to
the key rather than a path, because a path tells a visitor nothing except that
something is broken and not whose fault it is.

Where a canonical trade exists it **supersedes** the free text on `/home`, the hub
and the public page; where none does, the free text is still the only answer.
Nothing was deleted, and nothing is required.

### UI, under the contract

The first surfaces built entirely under `UI_CONTRACT.md`. No new primitive, no
persona-local component, one icon added to the canonical set. `/home/profile/edit`
gains a trade card above the form; `/home/profile` a read-only summary;
`/home` reads the primary trade through the specialty row **that was already
there** — a dashboard card announcing "you have declared trades" would be a card
about the platform's data model rather than about the person's work. The public
page still ships **143 B** of client JS.

The trade card saves itself rather than riding the profile form's button. One
button driving two RPCs is two transactions that can disagree, leaving the page to
explain a half-saved profile; availability set this precedent on the hub.

**`TradeSummary` had to be split into its own module.** It shared a file with
`TradeSelector`, so a display-only consumer imported the server action and through
it `server-only`, which fails at runtime rather than at build. Display and write
now live apart.

### The browser found what the tests could not, again

`data-testid="trade-selector"` was placed on `<Card>`. `data-*` props typecheck on
any React component and are silently dropped unless it forwards them, and `Card`
takes `className`, `pad`, `children`. It compiled, it passed review, and it never
reached the DOM — the **exact** Increment 4 trap, repeated. Moved to a real
element, and the test that would have caught it is now in the file, with the
reason written above it.

### Validation

Clean `supabase db reset`. pgTAP **42 files, 1343 tests, PASS**; new
`41_trade_taxonomy_test.sql` is **73/73**; the three public-projection allow-lists
(08, 17, 38) were widened **deliberately**, not weakened. Two of the new
assertions are structural rather than behavioural — that no RLS policy anywhere
references `user_trades`, and that the only functions mentioning it are its writer
and the projection reader — because by the time O5 shows up in behaviour, an
installer has already been refused a job they were allowed to apply for.

`vitest` **713 passed / 67 files** · `tsc --noEmit` clean · `eslint src` 0 errors
(1 pre-existing warning) · `next build` clean · `check_doc_links.py` 950 links, 0
broken.

Live UAT as Sayed, driving the real RPC: selected a second trade, promoted it,
saved, verified in psql that exactly one primary existed; cleared everything and
confirmed the empty state; read the public page as a visitor. AR RTL showed all
seven trades in Arabic, and **zero raw keys and zero message paths** on any
surface in either locale. Seeded state restored afterwards.

### Unfinished work, explicitly

- **The Installer aftercare pass is deferred to its own phase, by instruction.**
  It was started and stopped after the read-only survey; no file was edited. Its
  scope — information hierarchy across `/home`, the hub, the editor and Points;
  the `/home/points` identity band; density and repeated "Not specified"; 390px
  composition — is unchanged and unaddressed here.
- **The site-wide UI consistency audit is likewise deferred**, together with the
  §11 Global Consistency Milestone (Admin shell, Business/Onboarding headers,
  card-vocabulary collapse, deleting `Band`). `UI_CONTRACT.md` remains in force
  for all new UI in the meantime, which is what this increment was built under.
- **`/home/points` still renders `HomeHeader`'s identity band** — "Points" as both
  eyebrow and title, over a monogram derived from the page name. Pre-existing from
  Increment 3, in scope for the aftercare pass, out of scope here.
- Trade labels reuse the `onboarding.professional.specializations.*` namespace per
  the approved spec. Inherited transitional debt; `tradeLabel()` is the one line
  that moves when `prof_specialization` retires.
- `kitchens_doors` and `hvac` are seeded but held by nobody. Correct for a
  vocabulary, worth confirming.
- **`RUNTIME_STATE.md` is still not refreshed**, now six increments behind.
  Untouched here by instruction.
- `.claude/launch.json` is still gitignored, so the next session writes it again.

### Two things worth knowing next time

- **A column that holds two conventions holds neither.** `prof_specialization` was
  a key sometimes and a sentence otherwise, and every reader had to guess. The
  canonical table exists so that the question "what does this person do" has one
  kind of answer.
- **Declared trades are a discovery signal, not a permission.** Asserted
  structurally in pgTAP and stated on the selector itself, because a tester who
  reads a trade list as a permission list will not take work outside it — and the
  platform would have taught them a restriction it does not impose.

---

## Session — Five layouts wrote the same shell, and none of them named it

**Date:** 2026-09-01 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `8be3cdd` (Increment 4)

UI Foundation v1, from a read-only audit through implementation to a real-browser
UAT. Not a redesign: the approved B2B workspace is the reference, and everything
here is about giving the rest of the product access to it. No page composition
changed except one label.

### What the audit corrected about its own brief

Three of the premises were wrong, and saying so is the useful part.

**Token discipline was already clean** — zero raw hex, zero arbitrary colour
values, zero palette escapes across the app. The one real gap was narrower and
worse: `bg-accent-solid` was painted with `text-brand-basalt` in four places and
`text-brand-lumen-ink` in two. Two inks on one fill, a visible difference nobody
chose. That is the whole of the token work — `--on-accent`, defined once, shared
by both themes because Lumen is a bright amber on either ground.

**The Installer rail was not the worst offender.** Admin's bespoke aside and the
byte-identical Business/Onboarding headers are older and further out. The rail was
merely the newest, which is not the same thing.

**Forms were not a drift area** — one visible raw `<input>` in the whole
repository.

The actual root cause was structural: **five layouts each wrote
`flex min-h-dvh flex-col bg-canvas` by hand.** That string WAS the shell — an
unnamed one nobody could change centrally — and the approved ground (frame,
atmosphere, apertures) was welded inside `SidebarShell`, so reaching it required
adopting the B2B navigation wholesale. A personal account and a workspace read as
two products for that reason and no other.

### The split, which is the whole architecture

`AppShell` now owns the GROUND — frame, atmosphere, content measure, header
placement, mobile slot — and knows nothing about navigation. `WorkspaceShell`
(capabilities, commerce stance, branch scope, sales realtime) and `/home`'s layout
are two FILLS of it. `NavLink` moved out of `workspace-nav.tsx` into
`nav-item.tsx` so it stopped being structurally B2B property; `PersonalSidebar`
and `Sidebar` are now two information architectures in one visual language rather
than two navigations.

The B2B workspace migrated FIRST, deliberately: it is the reference, so any
regression there is a regression in the reference itself.

The horizontal personal rail is deleted. Its reasoning — four destinations do not
earn a 280px column — was sound and was about IA; answering it with a different
visual language was the mistake. Route count does not authorize a new shell.

`PageHeader`'s hand-styled primary action became the canonical `Button` **in the
foundation component**, not at the call sites: the duplicate lived inside the
foundation, so every workspace module inherited a second primary treatment and the
divergence was invisible page by page.

### The browser found a total outage that nothing else could

`SidebarShell` briefly took `nav: (state) => ReactNode`. It reads better than a
context and it is impossible: the shell is a Client Component, the layouts mounting
it are Server Components, and React cannot serialize a function across that
boundary. **Both `/home` and `/b2b` returned 500.**

`tsc` accepted it. `next build` compiled it. All 33 shell tests passed — a
client-side test render has no boundary to cross. The prior report's claim that
"B2B behaviour is unchanged, all tests pass unmodified" was true in tests and false
in the product.

Replaced with `SidebarDisplayContext` + `useSidebarDisplay()`, so layouts pass
plain elements (`<PersonalNavPanel/>`, `<WorkspaceNavPanel/>`) and the thin client
wrappers read display state once mounted.

### Two more the browser found on `/home`

**No carve.** `carved: true` tells `NavLink` to suppress its own 2px marker
BECAUSE a carve is drawing the active surface — and `PersonalSidebar` rendered
none. Measured: active row `background: transparent`, `box-shadow: none`. The only
cue was a marginally brighter glyph. Fixed with the callback-ref container and
`ActiveCarve` as a sibling of `<nav>`, exactly as `Sidebar` arranges them.

**Two `/b2b` links inside a personal sidebar.** The shell's fixed footer hardcoded
Settings and "Upgrade your plan", both pointing at `/b2b/settings` — a route an
org-less installer is redirected out of, plus a billing concept that does not apply
to a person. `footer` is now a slot; `/home` passes `"none"`.

### The rail geometry, and why it was never a carve bug

Review then reported an oversized/offset carve blob on the collapsed personal rail
and separator spacing that did not match. Both had **one cause**, and it was not in
the carve.

`PersonalSidebar`'s `<nav>` was missing `width: var(--shell-nav-w)`. The scrolling
panel spans the sidebar INCLUDING its 14px gutter — deliberately, because
`overflow-y: auto` clips both axes and a scroller sized to the navy alone would
sever the carve at the edge it exists to cross. Every nav inside it must therefore
clamp itself. The workspace one does; this one inherited the gutter.

Fourteen pixels, all of it visible at rail width: the row became 54×40 instead of
40×40, `navRowClass`'s `justify-center` centred the 36px tile in a 54px track
instead of a 40px one, and the glyph landed at x=17 instead of x=10. The carve is
pinned to `NAV_COLUMN_START` — a DERIVED number, correct for a 56px rail — so it
drew its tile **seven pixels behind the icon it was under**. Rows also carried
their hover surface and focus ring past the navy onto the frame. Expanded, rows
were 230px wide against a 220px carve.

One declaration fixes row height, hit area, vertical rhythm, icon centre line,
focus geometry and carve alignment together, because all six were derived from the
same width. **Nothing in `nav-carve.tsx` changed.**

Separator: `mx-3 my-1.5 border-t` on a bare `<div>` was a second answer to a
question the collapsed rail had already answered — different inset, different
rhythm, a rule stopping short of the column at both ends. Both lists now use
`NAV_GROUP_SEPARATOR_CLASS`, defined once in `nav-geometry` beside the padding it
derives from. The workspace's own inline literal is gone; this is a shared
constant, not persona-specific CSS.

### The UAT, measured rather than eyeballed

Signed into a real B2B workspace (`a-owner@example.test`) to measure the canonical
rail rather than infer it, then back into the installer persona, same collapsed
cookie, same viewport:

| | B2B | Personal |
|---|---|---|
| nav / scroller | 56 / 70 | 56 / 70 |
| row | 40×40 | 40×40 |
| icon x | 1384 | 1384 |
| carve | 36×36 @ 1384, y 74 | 36×36 @ 1384, y 74 |
| pitch — plain / across rule | 42 / 61 | 42 / 61 |
| separator | mt 8 · border 1 · pt 8 · ml 0 | identical |

Every number, not "close". Expanded preserved: band 220×40 at x=10, radius 10px,
0 fillets — matching B2B, and now correctly sized against a 216px row.

**AR RTL light:** nav 1374–1430, carve mirrored to 10px from the trailing edge.
**EN LTR dark:** nav x=0, icon x=10, exact mirror; body `rgb(17,26,36)`; separator
flips to `rgba(255,255,255,.071)`; carve `srgb(.204 .245 .282)`. **Focus:**
`:focus-visible` true, 1px shell offset + 2px `#855a15` ring, tile takes
`bg-surface-2`, row fully inside the plate with symmetric 8px gaps. **Zero raw
i18n keys** on any surface in either locale. Mobile bar at 375px pinned to the
bottom with 64px clearance at full scroll.

Pointer `:hover` could not be driven — the pane's screenshot frame is 800×500
against a 1440×900 emulated viewport, and synthetic moves produced no `:hover`
match at either scale. Hover paint is unchanged shared code; what this pass changed
about it — that the surface no longer overruns the navy — is settled by the 40px
row measurement.

### The one label change

`/home`'s dashboard called the onboarding LEAD TIME "Availability" while Increment
4's live availability badge sat in the same page's header. Two different facts
under one word, a few hundred pixels apart, one changeable and one not. Now
`profile.hub.leadTime` — the same key the hub already carries. The onboarding
label is left alone; in that flow there is nothing for it to collide with.

The stored-language defect in `professional-home.tsx` is also fixed (it printed
`onboarding.professional.languages.ar` verbatim to the account's own owner). The
two onboarding CHOICE-chip sites keep the catalog and are pinned as correct —
their keys come from the catalog itself and always resolve.

### Governance

`docs/frontend/UI_CONTRACT.md` states the rules and marks which are mechanically
enforceable. `src/lib/ui/foundation.test.ts` is the enforcement, and the bar for
an entry is deliberately high: **every check guards a failure that has already
happened once here.** A rule nobody has broken is a comment; a rule that caught
something is a test. Twelve currently — theme parity, single `--on-accent`, no
brand primitive on the accent fill, the hand-written shell held to a shrinking
legacy list, one frame painter, the foundation's primary action, stored-language
surfaces, the RSC boundary (both directions), nav width, and the shared separator.

The eslint additions are the smallest useful static guard, not a lint programme.

### Validation

`vitest` **658 passed / 62 files** · `tsc --noEmit` clean · `eslint src` 0 errors
(1 pre-existing warning, `sidebar-shell.tsx:160`) · `next build` clean. No database
work, no migrations, no `design.pen`.

### A correction to the previous entry

The Increment 4 entry records `40_professional_availability` as **38/38**. The
actual plan is **35/35**. The suite passed; the number was wrong.

### Three things worth knowing next time

- **A Client Component prop that typechecks can still be unserializable.** The RSC
  boundary is invisible to `tsc`, to `next build`, and to every client-side test
  render. If a Server Component hands a Client Component anything but data, only a
  browser will tell you.
- **A derived constant is only correct for the geometry it was derived from.**
  `NAV_COLUMN_START` is right for a 56px rail; the bug was 14px away, three levels
  up, in a width the component never mentions.
- **`carved` is a contract, not a flag.** Setting it tells the row to stop drawing
  its own active state. If nothing else draws one, the active row silently has none
  — and the tests still pass, because the rows are right.

### Unfinished work, explicitly

- **`RUNTIME_STATE.md` is still not refreshed** (checklist item 1), now five
  increments behind. Untouched here by instruction.
- **Admin, Business and Onboarding are deferred by design** and named in the
  contract under MIGRATE WHEN TOUCHED, with `no-org-notice.tsx`. The
  hand-written-shell test pins that list so it can only shrink.
- **`/home/points` still renders `HomeHeader`'s identity band** — a monogram tile
  of the first letter of the page title, and "Points" printed twice. Pre-existing
  from Increment 3; a composition choice, not foundation.
- The §11 Global Consistency Milestone (Admin shell, Business/Onboarding headers,
  card-vocabulary collapse, deleting `Band`) is unstarted.
- `.claude/launch.json` is now launchable rather than attach-only, which is what
  made any of this verification possible. It is gitignored, so it is in no commit
  and the next session will have to write it again.

---

## Session — A claim about yourself, and a date you are not allowed to write

**Date:** 2026-08-31 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `206f4d3` (Increment 3)

Increment 4: availability (D6/O3, §8). Two columns on `public.profiles`, one
trigger, one narrow grant, and the surfaces that read them. The interesting part
is not the boolean — it is the timestamp beside it, and who is allowed to write
it.

### The departure from §8.1, and why it is the same rule rather than a new one

§8.1 says both columns join the existing narrow `grant update` on `profiles`.
**Only `available_for_work` did.** `availability_updated_at` is stamped by
`app.stamp_availability()` and is in no client grant.

O3 forbids expiring the flag because that would be the platform asserting
something the person never said, and it KEEPS the timestamp so a reader can weigh
staleness themselves. A client-writable timestamp defeats exactly that: a
professional could re-stamp `now()` indefinitely without ever revisiting whether
the claim is still true, and the single signal a poster has for judging it becomes
the thing most worth faking. That is the same failure O3 guards against, read from
the other side — the platform would not be manufacturing state, but it would be
publishing a freshness claim nobody made.

So the value is derived from `now()` and any supplied value is discarded,
**including from the table owner**. `40_` asserts that with the strongest writer
there is. §8.1, the O3 invariant row and §8.3 were reconciled to say so; the model
now reads the same in all three places instead of only one.

### The guard is on claiming it, not on every change

First draft refused any availability change from a non-professional. That traps a
stale `true`: an identity that stops being a professional while marked available
could never turn it off, and the platform would go on publishing a claim the
person is no longer permitted to retract. **Withdrawing availability is always
allowed** — there is no state in which "I am not taking work" is worth refusing.
Claiming it still requires a professional identity, canonical or declared, through
`app.is_professional_persona`.

The check lives in the trigger rather than in the Server Action, for the reason
Increment 1 put the Sales guard on `app.membership_grant_sales`: a rule at the
chokepoint is structural, while a rule repeated at every entry point is a list
somebody must remember to keep adding to. `profiles_update_self` already restricts
the ROW to its owner; this restricts CLAIMING the column. A `WHEN` clause keeps it
inert for every other write, so `individual_save_professional` and every existing
writer are untouched.

### Two facts had been sharing one word

`individual_onboarding.prof_availability` already existed: a one-off LEAD TIME
(`within_week`/`within_month`/`flexible`) chosen during onboarding, and the
profile hub rendered it in a row labelled **"Availability"**. Adding a live
availability control to the same page would have put two different facts under one
word — and the failure is silent, because both render perfectly. The hub row is
now "How soon you can start"; the onboarding label was left alone, because in that
flow, in context, it is not ambiguous. `profile-hub.test.tsx` pins the pair.

The lead-time column also stayed OUT of the public projection. Publishing a
one-off onboarding answer as though it were a current claim is the same confusion
in the other direction; `38_` asserts its absence under both possible names.

### It gates nothing, and that is asserted rather than promised

Nothing reads `available_for_work` to decide what anybody may do — no route, RPC,
policy or capability. `40_` proves it structurally: no function in `app` or
`public` mentions the column except the trigger and the projection reader. The
listing predicate did not move either, so an **unavailable professional stays
listed and stays findable**. Hiding them would be the platform deciding that "not
right now" means "not at all".

The same reasoning drives the one styling decision worth recording: unavailable is
`neutral`, never `danger`. Nothing is wrong with a professional who is not taking
work, and painting it red would push everyone toward leaving the flag on — which
is how an availability signal stops meaning anything. "Never set" is a THIRD
state, not a synonym for unavailable.

### The control is a button, because it can be refused

A switch reads as instantly applied; this is a server round trip the database can
refuse, and a control that visibly moves and then snaps back explains nothing. The
button names the destination state and the current state is stated beside it. It
posts a VALUE rather than a flip, so a double-click converges instead of landing
the person on the opposite of what they clicked. No optimistic update: the
timestamp comes from the database, and inventing one client-side would be the same
lie the write path is shaped to prevent.

Placement: the control and the age on `/home/profile`; the state alone on `/home`,
beside the verification badge; state AND age on `/p/[profileId]`, because a
visitor deciding whether to make contact needs both. The public page still ships
143 B of client JS — the status components are server-rendered.

### Staging

`supabase/staging/demo-enrichment.sql` marks **only** Sayed Abdel-Rahman
(`sayed-marble-fixer`) available, so the reviewed installer persona exercises the
state. The other listed professionals stay at "never set" on purpose: the contrast
is the demo. The enrichment writes through the real trigger, guard included — it
is not a privileged bypass, and a future enrichment marking a non-professional
available will fail loudly at load. It cannot backdate the stamp either, which is
itself the property on display.

### Validation

Database, on a clean `supabase db reset`:

- `40_professional_availability` — **38/38** (new)
- `08_public_discovery` · `17_public_directory_hardening` ·
  `38_public_profile_professional_fields` — projection allow-lists updated in
  **three** places, because three tests guard the same view
- `01` · `09` · `10` · `11` · `14` · `21` · `25` · `28` · `39` — unchanged
- **13 files, 435 assertions, PASS**

Staging: `scripts/rehearse_staging_seed.py` — first apply loaded, 26 accounts
verified, second apply refused with zero rows written. `verify-staging-seed.sql`
predates availability, so the new state was checked separately in a rolled-back
transaction: Sayed available with a stamped age, seven others still never-set, and
the statement idempotent on re-run.

Frontend: `vitest` **637 passed / 61 files**; `tsc --noEmit` clean; `eslint` clean
on every changed path (the one warning in the tree is pre-existing, in
`sidebar-shell.tsx`); `next build` clean. `database.types.ts` regenerated: **+8
lines**, no unrelated churn. Docs: 947 internal links, 0 broken.

### Three things worth knowing next time

- **`data-*` props typecheck on any React component and are silently dropped**
  unless the component forwards them. A `data-testid` on `Card` compiled fine and
  never reached the DOM. Removed rather than left looking functional.
- **The projection has three allow-list guards** (`08_`, `17_`, `38_`). Defence in
  depth, but a projection change costs three edits and the first two passes will
  look like unrelated failures.
- **A test can pass for the wrong reason after a fixture reorder.** Adding the
  withdrawal section left the flag at `false`, so a later "set false" was no longer
  a change, the `WHEN` clause correctly skipped the trigger, and the bogus
  timestamp survived. The product was right; the test's assumed state was stale.

### Unfinished work, explicitly

- **Still no browser verification.** Nothing serves on `:3000` and
  `.claude/launch.json` remains attach-only. The hub's control row and the public
  page's badge-plus-age pair at 390px are what a human should look at.
- **`RUNTIME_STATE.md` is still not refreshed** (checklist item 1), now four
  increments behind. It needs its own pass.
- **`features/home/professional-home.tsx` still has the language-label defect.**
  Pre-existing; this increment touched only its header `meta` slot.
- Availability has no discovery FILTER yet. §8.4 says the projection enables one
  and that it is specified when built — the columns are there, the filter is not.

---

## Session — A ledger with a balance in it and no door to reach it

**Date:** 2026-08-31 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `ff859c0` (Increment 2)

Increment 3 of the Installer Pilot, and the smallest one so far: no schema, no
migration, no earning rule, no wallet, no tier, no redeem control. Points Core
shipped in `b25e249` and worked. The defect was that nobody it was built for could
get to it.

### The whole increment is one missing route

`/b2b/points` was the only Points destination, and `/b2b/layout.tsx` redirects an
organization-less caller to `/home` before any navigation is drawn. So an
`installer_technician` who earned the one approved award —
`referral.organization_approved`, +100, credited to a **person** — held a real
balance in a real ledger with no way to see it. The page was correct; it was
simply behind a door that persona cannot open.

`/home/points` is that route. It reuses the shipped queries, view model, history
paging, negative-balance behaviour, localization and non-monetary contract as
they are.

### Read authority did not change, and structurally cannot

`points_ledger` carries one owner policy (`user_id = auth.uid()`).
`points_balance()` is called with **no argument**, so it defaults to the caller.
The query layer accepts no user id at all. The personal route therefore gains no
read the workspace route did not already have, and neither route can be pointed at
someone else's ledger — not because a check refuses it, but because there is no
parameter through which to ask.

### One loader, two surfaces — the refactor was the point

`features/points/points-page.ts` now owns what the two surfaces must never
disagree about: which reads happen, the all-or-nothing failure contract, the view
mapping, and the "more" rule. Both routes call it. `/b2b/points` was refactored
onto it rather than left alone and copied from — a second copy of the failure
contract is exactly the thing that drifts, and the drift would be two pages
quoting different totals for the same ledger.

What stays per-route is **chrome only**. `/b2b/points` keeps `PageHeader` /
`Panel`; `/home/points` uses `HomeHeader` / `HomeSection` / `Card` so it sits with
`/home/profile` instead of importing the cockpit's density onto a surface that has
no sidebar to justify it. The one parameter that legitimately differs is
`basePath`: the pagination link must return to the surface it was rendered from.
Asserted in both directions.

`/b2b/points` behaviour is unchanged — same queries, same single try around both
reads, same cap arithmetic, same chrome.

### Points is not gated on having any

The rail entry appears for every professional personal account, on the same
eligibility as the profile hub. It is deliberately **not** conditioned on holding
a balance: a destination that appears only once you already have something is one
nobody finds the first time, and the first thing this page has to explain is *how*
the 100 points are earned. The guarantee is structural rather than remembered —
`PersonalNavInput` carries no balance, so no amount of one can change the answer.

### A comment that had gone stale

`lib/nav/modules.ts` still described Points as *"a UI shell in this sprint"* that
*"says plainly that there is nothing to show yet"*. Untrue since `b25e249`. It now
records what the module actually is: `points: null` because Points is the caller's
**own** standing and no capability could gate it, and — the part worth writing
down — that the workspace entry is the *secondary* copy. The primary home for a
user-owned ledger is the personal one, because that is the only surface an
organization-less professional can reach.

### Validation

Frontend only, as instructed — no `supabase db reset`, no pgTAP, no Playwright,
because nothing in this increment touches the database.

- `vitest` **603 passed / 57 files** (from 584 / 55)
- `tsc --noEmit` clean · `eslint` clean on every changed path
- `next build` clean, with `/home/points` and `/b2b/points` both building

New and extended coverage, 32 assertions:

- `features/points/points-page.test.ts` (new, 9) — **zero, positive and negative**
  balances; the balance is never summed from the capped rows; the more-link is
  per-surface; the cap ceiling; both halves of the failure contract
- `components/layout/personal-rail.test.tsx` (new, 4) — Points labelled and linked
  in **EN and AR**, `aria-current` only on the current route, and that the rail
  derives nothing itself
- `lib/nav/personal-modules.test.ts` (11 → 15) — an org-less professional gets
  Points, a consumer does not, and it is not gated on having a balance
- `features/points/points-ui.test.tsx` (42 → 45) — **Arabic negative and Arabic
  zero**

That last one is worth naming. The suite already pinned EN zero/positive/negative
and AR positive. Arabic is the **default** locale, so the Arabic negative
rendering is the one a Pilot user is most likely to meet, and it was the one case
nobody had asserted. It passes: the sign survives Arabic-Indic digits, and the
correction explanation renders.

### Unfinished work, explicitly

- **Still no browser verification.** Nothing serves on `:3000` and
  `.claude/launch.json` remains attach-only (a `url` with no command), so the
  preview tooling can attach but cannot start a server. The rail now carries four
  entries for a salesperson and three for an installer; how that row behaves at
  390px is the thing most worth a human look.
- **`RUNTIME_STATE.md` is still not refreshed** (checklist item 1) and now carries
  three increments of drift. Untouched here by instruction; it needs its own pass.
- **`features/home/professional-home.tsx` still has the language-label defect.**
  Pre-existing, authenticated surface, excluded by instruction.
- Points still has no Rewards, Wallet, tiers or redemption, and exactly one
  earning rule. That is the approved contract, not an omission.

---

## Session — A profile the Pilot could publish but nobody could edit

**Date:** 2026-08-31 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `52ed8dd` (Increment 1)

Increment 2 of the Installer Pilot: the personal shell, navigation, professional
profile hub, standalone editor and public profile route. It began as a no-schema
increment and ended with two migrations, both of which exist because building the
surfaces exposed rules that were asking the wrong question.

### Correction to the previous entry

The Increment 1 entry (`52ed8dd`) states *"Increment 2 (Storage) blocks portfolio
and certificates"*. **That is wrong.** Storage is **Increment 10**; Increment 2 is
this one — personal shell, nav and profile. The dependency claim itself holds —
portfolio and certificates are blocked on the media/storage foundation — but it is
Increment 10 that blocks them, not Increment 2. The work log is append-only, so
that entry stands as written and this paragraph is the correction.

### Navigation is derived from persona, not from capabilities

`lib/nav/personal-modules.ts` is a SIBLING of `modules.ts`, not an extension of
it. `modules.ts` answers a question a personal account cannot ask — *which modules
does this membership's capability set unlock* — and a person has no membership.
Reusing it would have meant inventing pseudo-capabilities for a human being, which
is the exact conflation the account model exists to prevent. The personal rule is
narrower and different in kind: a consumer has no professional profile because
there is none to show, not because it is withheld; a salesperson has the showroom
route because the database admits them to it; anyone may start a business, because
owning one is a relationship and never an account type.

The rail is HORIZONTAL, and deliberately. `SidebarShell` is a full-height panel
because a workspace has twenty-odd capability-gated modules and an entire
composition built around that panel being the outermost thing on its side. Four
destinations do not earn that; reproducing its display modes, hover reveal and
mobile sheet for four links is machinery with nothing to carry.

### The editor needed no new write path, and the public page needed one column

`individual_save_professional` was already re-entrant (`on conflict do update`) —
built that way so it could back something other than a wizard. The standalone
editor is the same data on one page with one Save, and every validation stayed in
the database. `/home/profile/edit` also replaced the wizard as the target of every
professional completeness item: sending an established professional back through a
six-step onboarding flow to fix one line is why Pilot UAT read `/home` as a review
queue.

### Two rules that were asking the wrong question

**The public projection was too thin to be honest.** `/p/[profileId]` could say a
professional's name, trade label, headline and languages — and nothing about what
they do. The `/b2b/technicians` directory that links to it showed more than the
profile it opened. `20260831090002` widened `profile_public_directory` with four
columns the professional had already written about their own practice in order to
be found: specialization, core services, years of experience, service areas. The
listing predicate did not move; the same rows return with more columns, and
`individual_onboarding` stays private behind unchanged RLS.

**The edit gate was asking how an identity was created, not what it is.**
`individual_save_professional` required `onboarding_progress.selected_track =
'professional'`. That was right while the wizard was its only caller. It is wrong
for an editor: **no seeded Pilot identity has a selected_track at all**, so every
professional the Pilot runs on — listed in the public directory, rendered a
professional home, given a public profile page by this very increment — was
refused their own edit. `20260831090003` made the gate ask about the professional
IDENTITY, canonical or declared, via `app.is_professional_persona` — the sibling
of Increment 1's `app.is_sales_persona`, same two sources, same reason. The track
branch was KEPT: a first-time caller has only a track, because this call is what
writes the declared type.

The frontend had briefly carried a read-only fallback for exactly that case. It is
gone. A frontend gate stricter than the write path is not caution, it is a second
rule to keep in step.

### Three defects the tests caught, not the review

**The LEFT JOIN.** Every listed profile in the Pilot seed has no
`individual_onboarding` row. An inner join in the widened projection would have
emptied the technicians directory, the consultants directory and every public
profile page at once — while every assertion *about the new columns* still passed
on the rows that survived. Guarded three ways in `38_`.

**Two conventions for one column.** `profiles.languages` holds `arabic`/`english`
from the onboarding flow and ISO `ar`/`en` in every seeded row. The public page
used the onboarding catalog and printed `onboarding.professional.languages.ar`
verbatim — on a page whose audience cannot tell whether the profile or the
platform is broken. `lib/i18n/language-label.ts` now resolves both conventions.

**A test that passed for the wrong reason.** In an early draft of `38_`, three
assertions ran under a role whose RLS hid the rows being compared, so an "is null"
check passed on a missing row rather than on a null column. Moved to the right
level.

### Validation

Database, on a clean `supabase db reset`:

- `38_public_profile_professional_fields` — **39/39** (new)
- `39_professional_profile_edit_authority` — **33/33** (new)
- `08_public_discovery` **14/14** · `17_public_directory_hardening` **29/29** — the
  projection allow-list guards, updated because the approved column set genuinely
  changed (the same guards that were updated when `persona` was added in Sprint 14)
- `01_identity_profiles` 9/9 · `10_account_type_eligibility` 12/12 ·
  `11_account_upgrade` 26/26 · `11_individual_persona_onboarding` 18/18 ·
  `21_shared_onboarding` 27/27 · `28_persona_sales_affiliation` 79/79 ·
  `37_sales_affiliation_persona_hardening` 43/43 — all unchanged

Frontend: `vitest` **584 passed / 55 files**; `tsc --noEmit` clean; `eslint` clean
on every changed path; `next build` clean, with `/home/profile`,
`/home/profile/edit` and `/p/[profileId]` all building.

Docs: `scripts/check_doc_links.py` — 947 internal links, 0 broken.

**AR/EN parity is compiler-enforced, not test-enforced**: `ar` is typed
`Messages = DeepStringShape<typeof en>`, so a missing or misshapen Arabic key is a
type error. `tsc` passing is the parity proof.

### Unfinished work, explicitly

- **No browser verification was possible in any session of this increment.**
  Nothing serves on `:3000` and `.claude/launch.json` is attach-only (a `url` with
  no command), so the preview tooling can attach but cannot start a server. Every
  visual and RTL claim here rests on the type system, unit tests and the build —
  **not** on a rendered page. The rail at 390px and the hub's two-column grid are
  the two things most worth a human look.
- **`features/home/professional-home.tsx` still has the language-label defect**
  fixed everywhere else in this increment. Left deliberately: it is pre-existing,
  on an authenticated surface, and outside the increment's scope.
- **`RUNTIME_STATE.md` is still not refreshed** (checklist item 1), and now carries
  two increments of drift on top of what it already had. It needs its own pass.
- **An organization-less installer still cannot reach their own Points.** That is
  Increment 3, unstarted.
- The public profile shows no availability, and no portfolio or certificates.
  Those are Increments 4, 10 and 11 — deferred by instruction, not overlooked.

---

## Session — An installer who knew a showroom could become its salesperson

**Date:** 2026-08-31 · **Branch:** `feature/installer-pilot` · **Base:** `main` @ `7e45e28` · **Prior:** `9d5b2e0` (Installer Pilot specification)

Increment 1 of the fourteen-increment Installer Pilot sequence, and deliberately
the one that ships no feature. The specification committed in `9d5b2e0` closed a
product decision (D3-residual) that only existed because the audit found a live
authority defect: the Sales-affiliation flow checked that the target was a
showroom and that the caller was verified, but never checked **who the caller
was**. An `installer_technician` could create a showroom join request, and its
approval granted the eleven `sales.*` capabilities. The referral path reached the
same place and awarded 100 Points on the way.

### The guard is on the grant, not on the doors

The specification anticipated gating each entry point. Building it exposed a
better shape: every route to `sales.*` — `org_join_request_approve`,
`showroom_referral_approve`, and anything added later — passes through
`app.membership_grant_sales`. Guarding the capability grant itself, before it
takes a lock or writes a row, makes the property structural instead of a list of
doors somebody must remember to keep adding to. The door-level checks stayed
anyway, so a non-Sales caller is refused at the moment they ask rather than at
the moment someone approves them; but the chokepoint is what makes the claim
true, and §7.2 of the specification was reconciled to say so.

`public.showroom_referral_approve` was deliberately **not** recreated. It carries
the frozen `referral.organization_approved` = +100 Points wiring, and
reproducing ~150 lines of it to insert one guard would risk an approved contract
for no additional protection: its refusal already arrives from the chokepoint
inside the same transaction, leaving no organization, membership, join request,
audit row or Points entry behind. A test asserts exactly that.

### Sales identity is canonical OR declared, in the database and in the UI

`users.primary_account_type` is written only by the applied upgrade, so a genuine
salesperson has null there for the whole review window while their account is
active and usable — activation is not verification. `app.is_sales_persona`
therefore accepts the canonical persona **or** the declared
`individual_onboarding.prof_concrete_type`, which is the resolution
`loadPersonalHome` already used. Reading the canonical column alone would have
been a regression wearing a security fix's clothes.

### Two existing test suites had encoded the vulnerability

`28_persona_sales_affiliation_test` and `36_referral_points_test` both failed
against the new guard, and both were right to. Each used fixture `70000009` — the
installer — as a stand-in labelled *"a second salesperson"*, and 36 literally
granted the installer a sales membership to produce a referral. The tests were
asserting that the hole worked. Fixed by **actor substitution only** (28 →
`70000005`, given a declared-sales row; 36 → `70000007`): every assertion,
ordering and plan count is unchanged, and `70000009` was kept in the two places
where being an unrelated third party is the point.

### The frontend was refused nothing, because it never asked

Increment 1 was database-only by contract, with a STOP condition for any
Installer-reachable surface that invokes the affiliation RPC. `/home/showroom`
and `/home/showroom/refer` were guarded on registration state and the existence
of a personal workspace and nothing else — the page's own comment read *"reachable
by any personal account, and reaching it grants nothing"*, which had been true
before the capability grant made it false. Reported rather than fixed, and then
fixed under separate approval: both routes now render a localized
*not-for-your-account* state (EN + AR) instead of a form the database was always
going to refuse with a bare `42501`.

Then the navigation link disagreed with the pages it led to. `my_workspaces()`
emits the Personal row on `app.has_personal_persona()` — three signals, including
a reached onboarding terminal — but fills the `persona` column from
`users.primary_account_type` alone. A salesperson mid-review therefore holds a
personal workspace whose persona is **null**: admitted by the page and by the
database, and silently never offered the link. The row-existence rule and the
row-content rule disagreed, and any UI reading the column inherited a stricter
test than the one that produced the row. The layout now uses the same shared
resolution as the pages, still gated on having a personal workspace at all,
because offering a link to a redirect is not navigation.

### Validation

Database (2026-08-31, clean local `supabase db reset` before each run, per the
project's pgTAP requirement):

- `37_sales_affiliation_persona_hardening_test` — **43/43** (new)
- `28_persona_sales_affiliation_test` — **79/79** (plan unchanged)
- `36_referral_points_test` — **52/52** (plan unchanged)

Frontend (2026-08-31): `vitest` **536 passed / 50 files**; `tsc --noEmit` clean;
`eslint` clean on every changed path; `next build` succeeds with `/home`,
`/home/showroom` and `/home/showroom/refer` all dynamic.

The database suites were run when the migration was written and were **not**
re-run at commit time; every file under `supabase/` is byte-identical to the
state that produced those results. No Playwright, E2E or backend suite was run —
none is affected, and the increment's contract excluded them.

### What this increment did NOT do

No table, column, type, policy, index, view, trigger or grant changed —
`create or replace` with identical signatures throughout, forward-only. No
Installer domain exists yet: `jobs`, `job_applications`, `job_assignments`,
`job_progress_updates`, `trades` and `job_reviews` are specified and unbuilt.
Notifications, Transactional Chat, Points Core and supply-side behaviour are
untouched, as is `UI-UX/design.pen`.

### Unfinished work, explicitly

- **Increments 2–14 are not started.** Increment 2 (Storage) blocks portfolio and
  certificates; it is a hard prerequisite, not a nicety — the repository has no
  `media` table, no bucket, and zero `.storage.from()` calls, while
  `avatar_media_id` / `logo_media_id` are bare uuid columns with no foreign key.
- **`RUNTIME_STATE.md` was not refreshed in this session** (checklist item 1). It
  carries pre-existing drift from before this branch — its Current Branch row
  still reads `chore/staging-demo-accounts` and its Sprint rows still read Sprint
  14 — and correcting that is a snapshot rewrite well outside an approved
  single-increment commit. It needs its own pass.
- **An organization-less installer cannot reach their own Points.** `/b2b/points`
  is the only Points surface and `/b2b/layout.tsx` redirects org-less callers to
  `/home`. Found during the audit, unresolved, and it will bite as soon as an
  installer earns anything.
- The frontend Sales predicate mirrors `app.is_sales_persona` in two places by
  hand. The unit tests deliberately assert the same cases as the pgTAP suite so
  the pair cannot drift silently, but nothing enforces it mechanically.

---

## Session — Points on screen: a balance that may be negative, and a history that never rewrites itself

**Date:** 2026-08-30 · **Branch:** `feature/points-core` · **Base:** `main` @ `2f81682` · **Prior:** `5ec9356` (referral wiring)

The `/b2b/points` shell had been standing since the shared-shell pass, holding a
route, a nav entry and an honest empty state ahead of the model. The model now
exists, so this replaces the BODY and nothing else — the route, the sidebar
entry, the section it sits in and the page header are untouched, exactly as that
shell predicted they would be.

### The page answers three questions and then stops

How many Points do I have, why did they change, and what does the programme mean
today. Everything a gamification dashboard would add — a tier, a level, a
streak, a progress bar, a leaderboard, a redeem button — is absent because no
model backs any of it and the approved specification excludes all of it. What is
on the page is a balance, one rule, and a history.

### "My Points" is structural, not a filter

The query layer accepts NO user id anywhere. `getPointsBalance(supabase)` takes
one argument and calls `points_balance` with **no** argument, so `p_user_id`
defaults to `auth.uid()` inside the database; a test asserts the function's
arity, because a second parameter is exactly what the regression would look
like. `listPointsEntries` adds no ownership filter of its own — RLS already
decided, and a duplicated check in TypeScript would only be a second place to
get it wrong. There is no user selector, no team view and no cross-user total,
and D3 stays unresolved with nothing on the page anticipating it.

Organization names resolve through a plain caller-scoped read of
`public.organizations`, whose own `organizations_select_member` policy decides
what comes back. A name that does not resolve is OMITTED, never invented, and no
policy was broadened to print a caption.

### The balance is read, never recomputed

The figure is `SUM(points_delta)` from the database, rendered unmodified — not
clamped, not made absolute, and not replaced by a dash when negative (D2). It is
deliberately NOT summed from the fetched rows: the history is capped at twenty,
so a client-side total would silently disagree with the ledger for anyone with
more entries than that. Which is the mutable-balance failure the whole model was
shaped to avoid, reintroduced at the read layer and much harder to notice there.

The sign comes from `Intl` with `signDisplay: "always"` rather than being glued
on by hand, because a hand-built minus carries the wrong bidirectional class and
can reflow to the wrong end of the number in an Arabic row.

### A correction is a second row, not an edited first one

A reversal renders in its own right, above the award it corrects, with the
original untouched. Collapsing the pair into one adjusted award would rewrite
history on screen while the database refused to rewrite it on disk — and the
person would never learn that something had been taken back. Positive
administrative entries read as "Points adjustment", negative ones and reversals
as "Points correction": calling the debit an adjustment while calling the credit
an award would imply the debit was something the reader did.

Nothing internal reaches the DOM. No UUIDs, no `source_id`, no audit id, no
admin user id, no raw reason code, no raw event key and no metadata — asserted
against `innerHTML`, not just against the view model. A reason the catalog has
no copy for is dropped rather than printed raw, because an unexplained
`event_invalidated` in the middle of an Arabic page is worse than no caption.

An event this build has no copy for still renders, under a real bilingual
fallback. Hiding it would make the page lie: the balance above it already counts
that entry, so a dropped row produces a total nobody can account for.

### Two mistakes the test suite could not have caught

**Seven invented class names.** The first draft styled both components with
`text-ink`, `text-subtle`, `bg-raised`, `border-line`, `divide-line`,
`outline-accent` and `gap-3xs` — none of which exists in this design system.
Tailwind compiles an unknown utility to NOTHING, so the page would have rendered
unstyled while typecheck and lint stayed green and every unit test passed.
Grepping the real vocabulary was what caught it; the components were rewritten
onto `text-fg` / `text-fg-muted` / `text-fg-secondary`, `bg-surface`, the plain
`border`, and the KPI number treatment (`font-display text-headline …
tabular-nums`) so the balance sits in the same typographic system as every other
headline figure in the workspace.

**A silently ignored test argument.** `renderWithI18n(ui, locale)` takes the
locale POSITIONALLY; the UI tests were passing `{ locale: "en" }`, which is
inert. They passed anyway, because these components take `locale` and `t` as
props rather than reading them from context — so the provider's only real effect,
`dir`, was wrong and nothing asserted on it. Fixed to positional.

Both are the class of failure that a green suite cannot see, and both were found
by reading the surrounding code rather than by running anything.

### Verification

Typecheck and lint clean (one pre-existing unrelated warning in
`sidebar-shell.tsx`). **67 targeted assertions** — 14 query-layer, 20 view-model,
13 UI, 20 i18n — and the **full unit suite at 518/518 across 48 files**, so the
replaced i18n block broke nothing elsewhere. Exact EN/AR key parity is covered by
the existing catalog test, which the new keys join automatically.

Reviewed in a real browser against a real signed-in session, using data created
ONLY through the approved RPCs (`showroom_referral_approve` for the +100 with
its organization context, `adjust_points` for a -140 correction, giving a
genuinely negative -40 total). Checked: English LTR and Arabic RTL, light and
dark, desktop and 393px, and persistence across a hard reload. At 393px
`scrollWidth === clientWidth === 393` in BOTH locales — no horizontal scroll —
and the rows switch to a column so the amount sits under the label instead of
colliding with a long Arabic title. Zero Points-related console errors; the 404s
in the log are Next dev-chunk artifacts that appear identically on untouched
routes such as `/b2b/customers`.

### Judgment calls, all four approved

Pagination is a bounded `?show=` LINK rather than a client "load more" —
server-first, works without JavaScript, keyboard-safe by default and survives a
reload, matching the `?period=` precedent; the value is clamped into
`[20, 100]`, so browser input may raise the bound in steps and can never unbound
the read. Both reads share ONE try/catch, because a confident balance above a
silently empty history would be a page that lies about the ledger. The
attach-only `.claude/launch.json` was temporarily given a run command to drive
the browser review and then restored (a dev server was already running). The
local dev database keeps the seeded review rows; they are not committed and any
`db reset` clears them.

### Scope

**No database change of any kind** — no migration, no earning rule, no change to
the 100-point value, and nothing touched in RLS, idempotency, reversal semantics
or the event allow-list. No Points notifications, no Realtime, no leaderboard,
challenges, badges, tiers, Sales Score, wallet, commissions, redemption, expiry,
manager or team visibility, and no consumer Points. `design.pen` untouched.
**D3, D4 and D5 remain unresolved**, and nothing on this page presumes an answer
to any of them.

---

## Session — The one approved earning event, and the approval path that must pay nothing

**Date:** 2026-08-30 · **Branch:** `feature/points-core` · **Base:** `main` @ `2f81682` · **Prior:** `82a3e3b` (Points foundation)

D1 closed: **`referral.organization_approved` = 100 Points**. This increment adds
a **call site and nothing else** — no table, column, policy, index or function.
That was the whole point of building the foundation first, and it held: the
diff is one migration that recreates one existing function, plus its test suite.

### Two outcomes hid behind one RPC

`public.showroom_referral_approve` is the authoritative Admin approval
transition — the sole writer of `organizations.referred_by_user_id` and the
emitter of `referral.approved`. Reading it closely turned up the fact that
shaped this increment: it has **two** outcomes, not one.

- It **creates** the referred business, writing
  `source = 'salesperson_referral'` and the referring salesperson into the
  write-once provenance columns.
- Or it **links** the candidate to a business that already existed, which keeps
  its own provenance (typically `self_created`) and gains no attribution.

So "approve a referral" and "a salesperson brought this business to Aladdin"
are not the same event. Awarding on the referral *request*
(`organization_referrals.referred_by`) would have paid a salesperson for
referring a showroom that was already on the platform — the obvious fraud route,
and one that would have looked correct in every test written from the request's
point of view.

The award therefore reads its recipient back from
`organizations.referred_by_user_id`, the **canonical write-once column**, in
both paths uniformly. On the linking path that column is null and **nothing is
awarded**. This is the first code in the product that actually depends on
`app.organizations_provenance_immutable()`, and it depends on it for exactly the
reason Sprint 13 created it: *"a reward paid on a mutable field is a reward paid
to whoever wrote last."* Both readings were put to product and approved.

### The function was extracted, not retyped

Editing a historical migration is forbidden, so the RPC is recreated
forward-only (`create or replace`, identical signature) in
`20260830090002_referral_points_wiring.sql`. Retyping 135 lines of working
approval logic to add six is a bad trade: the risk is not the new code, it is a
silent transcription error in the old code.

So the function was extracted from `20260815090002` programmatically, the two
insertions applied, and the result diffed against the original: **36 lines
added, 0 lines removed.** That diff is the evidence the pre-existing approval
behaviour is unchanged, and it is cheaper and stronger than any amount of
re-reading.

### Where the award sits, and why that is the whole safety argument

`perform app.award_points(...)` sits inside the function, immediately after the
existing `app.record_audit_event('referral.approved', …)` call — the placement
`notifications-core.md` established. One transaction, so approval and award
commit together or roll back together. Proven in **both** directions: a failed
approval leaves no ledger entry, and an award that cannot be written aborts the
whole approval, leaving no organization, no audit row, and the referral still
`submitted`.

Nothing is accepted from the browser — recipient, organization, source and
amount are all derived server-side, and `app.award_points` remains unreachable
by every client role. The **100 is a literal** in the RPC, deliberately not
configuration: a reward whose value lives in a mutable setting is a reward
decided by whoever can write that setting.

Idempotency has two independent guards. The RPC already returns early on an
already-approved referral, and beneath it the unique index on
`(user_id, event_type, 'organization', organization_id)` catches what the status
check cannot — two simultaneous approvals both reading `submitted` before either
commits. The suite proves both, plus that a replay through the trusted primitive
collapses to a no-op rather than raising.

### Validation

New `36_referral_points_test.sql` (**52 assertions**) drives the real flow —
save, submit, reject, approve — through the real RPCs rather than inserting
fixtures, so what it proves is the transition's behaviour and not a
reconstruction of it. It covers: +100 exactly, to the salesperson named by the
immutable provenance; correct `event_type`, `source_type`/`source_id` and
organization context; the approver, the organization owner and an unrelated
salesperson all receiving nothing; submission and rejection awarding nothing;
retry and concurrent-equivalent duplication; the linking path awarding zero; both
directions of transactional coupling; the derived balance rising by exactly 100;
and that attribution, membership shape, the "never Owner" rule and the
`referral.approved` audit row are all unchanged.

Two complete clean cycles — `db reset` → `db lint --schema public,app` →
`supabase test db` — both **1116/1116 PASS across 37 files**. Lint reports only
the two pre-existing unrelated warnings. Generated types are **byte-identical**:
the signature did not change, so the frontend sees nothing new. Not run, per
scope: Playwright, frontend tests, unrelated suites. No `.pen` file touched.

### Three small corrections the tests forced

`showroom_referral_reject` returns `void`, so `isnt()` could not wrap it
(`lives_ok`); `memberships` has no `is_owner` column, so "never Owner" is stated
as the absence of `org.manage`, the idiom `28_persona_sales_affiliation`
already uses; and the coupling test's temporary blocking constraint has to be
`NOT VALID`, or it fails against the award already sitting on the ledger instead
of against the one under test.

### Scope

`referral.organization_approved` is still the **only** earning event — the live
allow-list holds it and `admin.adjustment`, which is a correction primitive, and
the repository contains exactly two `app.award_points` call sites. No Tier B
commerce event was wired, no notification is emitted for an award, no frontend
Points behaviour was built, and Points remain user-owned. **D3** (manager
visibility), **D4** (expiry) and **D5** (relationship to Sales Score, still
undefined repo-wide) stay open and block nothing.

---

## Session — Points Core: the ledger, specified first and then built, with nothing wired to it

**Date:** 2026-08-30 · **Branch:** `feature/points-core` · **Base:** `main` @ `2f81682` · **Spec commit:** `79c3b92`

Two increments in one session, deliberately separated: the approved contract
(`docs/database/points-core.md`) and then the schema that implements it. The
second was not allowed to invent anything the first had not settled — which is
the only reason the ledger could ship while the product question that blocks
every award remains open.

### The pinned base was stale, not divergent

The task pinned `main` at `f975c38`. `main` was actually at `2f81682`.
`git merge-base --is-ancestor` settled it in one command: `f975c38` (PR #36,
the governance note) is an **ancestor**, and `main` had since taken two
unrelated UI/e2e merges (PR #37, #38). Ancestor means branching from `main` is a
strict superset; a non-ancestor would have meant a force-push and a stop.
Rewinding would have produced a branch that silently excluded two merged PRs.

### Ownership was not a judgment call

The temptation with a Points model is to make it organization-scoped, because
every other B2B table is. Two shipped artefacts had already decided otherwise:
`app/b2b/points/page.tsx` states that Points are *"the caller's own standing on
the platform, not an organization record"*, and `lib/nav/modules.test.ts`
**asserts** that `points` appears in the navigation of a member holding **zero
capabilities**. Re-deciding it would have contradicted merged, tested behaviour.
So `user_id` is the only authority column, and `organization_id` is context that
never reaches a `USING` clause — the rule `notifications-core.md` already
enforces for its own `organization_id`, adopted verbatim.

The direction guide supplied the other half: referral provenance is kept
write-once *"so a future rewards feature can credit the salesperson"* — a
**person**, not their employer. That sentence is the only statement in the
repository authorizing any Points award to exist, and it is why the approved
earning set has exactly one member.

### Enforcement was inherited, not invented

Three patterns already existed and all three were reused rather than rebuilt:
`app.forbid_mutation()` for append-only (as `audit_log` runs it), the
recipient-only SELECT policy shape from `notifications`, and awards emitted from
inside an existing transition beside its `app.record_audit_event` call. The
triggers are not redundant with the missing policies — policies bind
`authenticated`, the triggers bind **everyone**, including the security-definer
functions this migration itself introduces. The guarantee has to survive a
mistake in our own RPC, not only a hostile browser.

`app.forbid_mutation()` was generalized to name the table it fired on. It had
hard-coded "audit_log" and would have reported *"audit_log is append-only
(UPDATE points_ledger forbidden)"*. Same behaviour, same `P0001`; both audit
suites match on the code, not the text.

### Authority and idempotency turned out to be one property

Because awards fire from inside the business transaction rather than from an
award endpoint, *"can the browser award itself points?"* and *"can a retry
double-award?"* have the same answer: there is no separate write path.
`app.award_points` holds **no EXECUTE for any client role** (catalog-verified),
so there is nothing to forge a request to; and the identity is the deterministic
tuple `(user_id, event_type, source_type, source_id)` behind a **unique index**,
not a client token — a frontend key only protects a client from its own retry
and makes correctness depend on the least trusted participant. A duplicate
collapses to `null` via `ON CONFLICT … DO NOTHING`, so the surrounding
transaction still commits; the index (not an application `if not exists`, which
races between its SELECT and its INSERT) is what makes two concurrent writers
safe.

Two smaller decisions carried real weight. The **administrative adjustment's
`source_id` is its own audit row**, which gave every correction a unique,
auditable identity and let it flow through the same idempotency rule as
everything else — no special case, no second code path. And `points_balance` is
**SECURITY INVOKER** while every writer is DEFINER: a definer balance function
would have quietly become a read path around the policies, returning totals for
ledgers the caller cannot see.

### What the product decided, and what it did not

D6 closed to **no Tier B commerce events** — `quotation.accepted`,
`order.completed` and `project.completed` stay deferred candidates, not
flagged-off code, because a deferred candidate sitting in the allow-list is an
approved event with an extra step. D2 closed to **a negative balance displays
negative**: a floor at zero hides the correction a person would need in order to
dispute it, and is itself an invented balance. **D1 stayed open on purpose** —
`referral.organization_approved` is eligible, specified, in the allow-list, and
worth an amount nobody has set. It has **no call site**, and no numeric value
appears anywhere in the migration.

That separation is the point of the increment: the foundation is independently
complete and testable without choosing that number, and the wiring increment
adds a call site and nothing else.

### A guard that had encoded "not yet" as "never"

`28_persona_sales_affiliation_test.sql` asserted *"no wallet/points/rewards
table was introduced"* — a Sprint 13 guard that turned a temporary absence into
a permanent invariant. It was **narrowed, not deleted**: `%wallet%` and
`%reward%` still fail the build, `%points%` was dropped, and a comment records
why. Sprint 13's actual rule — attribution exists *without* a payout mechanism —
is unchanged and still enforced.

### Scope held

`points_ledger` has **no balance column, no `updated_at`, and no monetary
column**; the suite asserts all three absent. No Points UI, no Realtime, no
Notifications or Chat integration, no manager/team visibility, no leaderboard,
no expiry, no wallet, no commission. No historical migration was edited. The
referral approval RPC was not touched.

Colleagues, managers and owners read **nothing** — the assertion that matters
most proves that a user who is an *active `org.manage` member of the very
organization an entry carries* reads zero rows of it. Platform
support/administrator read-only is a deliberate, documented divergence from
Notifications: a points entry is a contested record, and a correction cannot be
issued responsibly by someone who cannot see what they are correcting.

### Validation

**Two complete clean cycles** — `db reset` → `db lint --schema public,app` →
`supabase test db` — both **1064/1064 PASS across 36 files**, including the new
`35_points_core_test.sql` (**60 assertions**: schema and the absence of a
balance, owner / colleague / org-owner / cross-tenant / non-member / platform
visibility, the four denied client write paths, retry and concurrent-duplicate
idempotency, reversal with the original provably unchanged, a negative derived
balance, and organization context retained without being promoted). `db lint`
reports only the two pre-existing warnings (`set_customer_ownership`,
`business_save`), both unrelated. `database.types.ts` regenerated: **+88 lines,
0 removed** — purely additive; `tsc --noEmit` clean. Catalog inspection
confirmed RLS enabled with two read-only policies and no write policy,
`authenticated` holding SELECT only, `anon`/`service_role` holding nothing,
`app.award_points` and `app.points_metadata_is_flat` unreachable by every client
role, and `search_path` pinned on every definer.

Deliberately **not** run, per scope: Playwright, persona UAT, frontend visual
tests, Lighthouse, backend suites. No `.pen` file was touched.

### Open, and blocking only the wiring increment

**D1** (point value for the one approved event) · **D3** (manager visibility) ·
**D4** (expiry) · **D5** (relationship to Sales Score, which remains **undefined
repo-wide** and so is not designed against). Only D1 is on the critical path,
and it blocks the call site alone — not the table, the RLS, the idempotency key
or the reversal path.

---

## Session — The approved visual direction stops being one account's prototype

**Date:** 2026-08-26 · **Branch:** `feature/supplier-dashboard-visual-refresh` · **Base:** `main` @ `f975c38` · **Checkpoint:** `d70ba3b`

The workspace visual system had been reviewed live, in the running application, behind a
gate: `user.email === "fady@example.test"`. It was approved. This session turns it into the
Aladdin design system — a productionization pass, not another visual exploration. No part of
the approved direction was redesigned.

### The shape of the thing being promoted

The gate was one boolean and one attribute, which is what made it removable. `designLabAtmosphere`
was computed in two places (`app/b2b/layout.tsx`, `server/queries/page-context.ts`) and threaded as a
prop through `AppShell` → `SidebarShell` → `Sidebar`, plus the supply dashboard. `AppShell` stamped
`data-design-lab="atmosphere"` on the shell root, and ~400 lines of unlayered CSS in `globals.css`
hung off that attribute.

Almost all of that CSS was **override-shaped** — it either re-declared a token or put `!important`
on a Tailwind utility. That is what decided the promotion strategy: the token re-declarations moved
into `tokens.css` and became *the* values rather than overrides, at which point most of the
`!important` rules had nothing left to fight and simply disappeared. What survived into
`globals.css` is only the genuinely structural part — material, elevation, stickiness — which no
token value can express.

### The trap this pass turned on, and it is worth remembering

`[data-design-lab="atmosphere"]` is an attribute selector with specificity (0,1,0) — **identical to
`.dark`** — declared later in the cascade. So every token the prototype's *light* block declared also
won **in dark mode**. Reading that block as "the light values" and re-deriving dark equivalents is
therefore wrong by construction, and it is exactly the mistake made here first: `--shell-active`
(white 14%), `--shell-gold` (0.5) and `--shell-gold-soft` (0.12) were "deliberately re-derived" for
dark at 9% / 0.4 / 0.1. The pixel diff caught it — the dark fold moved where light was byte-identical.
Restoring the three values brought dark back to `0.0000%` moved. **The percentages are theme-
independent because the tokens they mix FROM already carry the theme**; re-deriving on top of an
already-re-derived base double-counts it.

### One real bug fixed while promoting, and it had been invisible

The prototype's continuity rule read
`body:has([data-design-lab]) { background-color: var(--dlab-mesh-base, var(--frame)); }`.
`--dlab-mesh-base` was declared on a **descendant** of `<body>`, and custom properties inherit
downward only — so on `<body>` it was undefined and the `var(--frame)` fallback always won. In light
theme `--frame` (#e9ecf2) and the mesh base (#e6ebf2) are three units apart and nobody could see it.
In dark, `--frame` was #05070a against a #111a24 mesh, so every part of a long page below the first
viewport painted near-black instead of the field. The canonical rule keys off a token defined on
`:root`, which is what the prototype's own comment said it intended all along.

### Role-awareness is not what got globalized

The design LANGUAGE is global; navigation content and modules are not. Supplier-only modules stay
behind the capability that means "this workspace publishes products" (`catalog.write` /
`catalog.publish`) rather than behind an identity — which is what `designLabAtmosphere &&
managesCatalog` had been hiding: the second half was always the one doing real work.

Verified across the account matrix (`design-lab/matrix.spec.ts`, six identities, EN/AR, light/dark,
desktop + phone). The buyer-side showroom workspace renders the approved shell with **buyer** content
and no supplier modules. The personal `/home` surface and the Admin console are pixel-identical to
before — they are different shells with no atmosphere and no sidebar, and forcing B2B chrome into
them was explicitly not the task.

### Accessibility defects found in the approved prototype and fixed

Production is a higher bar than a review build, and two of these would have shipped:

- **Collapsed nav groups were clipped, not hidden.** A `0fr` grid track plus `overflow: hidden`
  removes rows visually and leaves them in the tab order and the accessibility tree — a keyboard user
  walked through ~12 invisible links on a rail with four closed groups. Now `inert`, which removes
  both without killing the height transition the collapse is built on.
- **The collapsed Settings and Upgrade rows had no accessible name at all** — icon-only, no
  `aria-label`, and both pointing at the same href, so a screen reader announced two identical
  unnamed links.
- The Upgrade label was an inline `locale === "ar" ? … : …` ternary, invisible to the AR/EN parity
  test; now `nav.upgrade` in both catalogues.
- The Arabic Reels title carried an untranslated `(Reels)`; the parity suite flagged it the moment
  the module stopped being gated.

### Removed, and why each was safe

The shell-palette A/B proposal (`data-shell-palette="ink"`) is **settled** — neither candidate won,
the adopted shell is a third value, and the block plus its comparison script are gone. The frame
family (`--frame`, `--frame-2`, `--frame-tint`, `--frame-tint-soft`, `--frame-warm`), the body alpha
ramp (`--body-veil*`, `--body-solid`), two of the three direction variables, the three dead navy
*surface* entries and the `frame` Tailwind colour group were all removed because nothing paints that
plane any more. `--navy-air` and `--navy-edge` survive as what they always were: tint sources, never
surfaces. Five one-off variant-exploration scripts (`fady-*-shell.mjs` and friends) went; the capture
harness stayed and gained `matrix.spec.ts`, `regress.mjs` and `where.mjs`.

### Validation

typecheck clean · `eslint .` clean (one pre-existing `exhaustive-deps` warning, untouched) ·
**448/448 unit** green, including a rewritten `sidebar-shell.test.tsx` — seven of its assertions
encoded the OLD footer control's contract (a click that opened a menu, a `px-3` full-width row, a
tile armed through an inner span) and were rewritten to the canonical control rather than patched
green.

**Visual regression, measured rather than eyeballed** (`design-lab/regress.mjs`, decoding both PNGs
in a browser canvas — no new image dependency): the approved reference is **0.0000% moved, max
channel Δ 0** at the fold in EN-light, AR-light and EN-dark. The two remaining deltas are both
deliberate and named: the Arabic full page moves 0.0144% (the `(Reels)` removal) and the dark full
page 17.4% at Δ≤26 (the `<body>` ground bug above, below the first viewport).

Reduced motion asserted, not photographed: the carve records exactly two positions under
`prefers-reduced-motion` and tweens without it. **Note for the next run** — the reduced-motion spec
reports a vacuous single-position pass when the dev server is cold, because the 900ms sample window
closes while Next is still compiling the route. It is a harness limit, not a defect; run it twice.

### What is NOT closed

The dashboard **period selector** was pulled from the page heading row on review (it competed with
"+ New product"). The period still resolves from `?period=` and every comparison still computes from
it, but there is now **no UI to change it** for any account. That wants a placement decision, not a
re-add of the rejected control.

`design/tokens/colors.json` gained the shell/workspace family and a `knownDrift` block. The drift is
**pre-existing and older than this session**: that file still names Basalt as the dark canvas ramp,
while the implementation moved the dark ground to Carbon several passes ago. Reconciling it is its
own task.

---

## Session — message.sent: telling the counterparty, without telling anyone who cannot look

**Date:** 2026-08-23 · **Branch:** `feature/engagement-notifications-points-core` · **Base:** `main` @ `34b06d4`

Chat became usable earlier the same day (`315296a`). This entry covers the one
seam that was deliberately left unwired then: a persisted Chat message now emits
a `message.sent` notification to the **opposite transaction party**, and to
nobody else.

### The event, and why its subject is not fixed

`message.sent` is the sixteenth value in `ck_notifications_event_type_known` and
the first whose `subject_type` varies per row. Every other event is emitted by an
RPC that owns exactly one kind of record; a conversation is a *property of a
transaction* (§4), so the notice inherits the conversation's own subject —
`rfq`, `quotation` or `order` — and deep-links to that record's existing route.

There is deliberately **no `/chat` route**, and none was invented for the notice
to point at. The recipient lands on the real transaction record and opens Chat
from the entry point already there, which keeps one navigation architecture
instead of two.

Emission is one `app.notify_org(...)` inside `send_message`, beside the existing
writes and **in the same transaction**. That coupling is the point, and the test
for it is not "both rows exist afterwards" — two separate transactions would
produce that too. It takes a savepoint, sends, asserts both the message and its
notification are present, rolls back, and asserts **both** are gone. Only shared
transaction scope produces that pair of outcomes; a background or deferred notify
would survive the rollback.

### No dedupe, decided rather than deferred

Q6 in `chat-core.md` had blocked this seam on notification volume, recommending
*at most one unread notice per recipient per subject*. Decided the other way for
the Pilot: **every persisted message is an independent notification event.** A
dedupe rule that suppresses a notice because an earlier one is still unread makes
the inbox lie about how much correspondence is waiting, and the failure it
prevents — a noisy badge — is more recoverable than the one it causes, which is a
message nobody was told about. The rule stays available as a purely additive
change, and `ix_notifications_subject` still supports it directly.

### The message body is not in the notification, and there is nowhere to put it

Params are `{"counterparty_name": …}` and nothing else. Notifications and Chat
have **different visibility rules**, so a preview would mirror private
correspondence past the narrower one. Asserted at both layers: pgTAP proves no
`body` / `message` / `excerpt` / `preview` key and no body text ever reaches a
row, and a frontend test feeds a row with a smuggled body and proves the rendered
sentence is byte-identical to the clean one — because the catalog sentence has
exactly one placeholder and it is not for content.

The copy stays generic about the record ("about this transaction") rather than
naming *this request* / *this order*. One event serves three subject types, so a
subject noun would have to arrive as a param — which would mean the database
persisting an English word into a row an Arabic reader may open, the exact leak
the keys-not-sentences rule exists to prevent. The deep link carries the
specificity.

### The defect this increment introduced, and then fixed

The first wiring inherited `app.notify_org`'s approved **`org.manage` owner
fallback**, which fires when the capability yields no holder so that a notice is
never silently dropped. That is right for all fifteen existing events and wrong
for this one, and the reason generalises cleanly:

> The owner fallback is safe **exactly when an owner could already read the
> record the notice is about.**

For commerce and verification they can — an owner can open the rfq, quotation,
order or verification, so the fallback only widens *who is told* about something
they were already entitled to see. Chat is the first event whose subject sits
behind a capability an owner may not hold: access is `active membership +
conversation.participate`, so `conversations_select_party` refuses an owner
holding only `org.manage`. In a counterparty organization with no capability
holder, the fallback would have told that owner a conversation exists, on which
record, and with which counterparty — every fact except the body — about a thread
the database would refuse to show them. **The notification would have become a
wider read path than the feature it describes.**

`20260823090003` gives `app.notify_org` a `p_allow_owner_fallback boolean default
true`; `send_message` passes `false`. The default preserves the fallback for all
thirteen existing call sites without touching one of them. Two notes on the shape:

- **DROP + CREATE, not CREATE OR REPLACE.** A ten-argument overload beside the
  nine-argument original makes every existing nine-argument call ambiguous
  (*"function is not unique"*). Dropping is safe because plpgsql resolves callees
  by name at execution time, so the thirteen callers rebind and pick up the
  default — but the drop takes the `revoke` with it, and internal-only status has
  to be re-established explicitly.
- **The flag is a call-site decision, not `p_event_type <> 'message.sent'` inside
  the helper.** Whether an owner may be told is a property of the emitting
  event's authorization model; hard-coding one event name into a generic
  mechanism would quietly mislead the next event with the same shape.

**When nobody qualifies, nobody is told, and the message still persists.** Silence
is the correct outcome: a dropped notice is strictly safer than a disclosed one,
and the counterparty sees the conversation the moment somebody there is granted
the capability, because Chat reads are live rather than replayed from an inbox.

### Two tests that were passing and wrong

Worth recording, because both are the same mistake in different clothes: a test
that agrees with itself proves nothing.

1. The new suite's recipient-authority assertions were verified **against a
   deliberately reverted `notify_org`** with the fallback forced back on. Two
   failed and the "fallback still works for other events" assertion still passed
   — which is what proves they discriminate the two cases rather than merely
   observing a green database.
2. One assertion checked a **live-capability property across historical rows**,
   and the suite itself falsifies it by revoking a capability mid-run. A
   capability revoked *after* a legitimate notice does not make that notice
   retroactively wrong. It is now asserted as a delta.

`33_chat_core_test.sql` also had two assertions that were correct for the
previous increment and are now false — it proved emission was *absent* and that
`message.sent` was *not* in the allow-list. Both were inverted rather than
deleted: the seam is exactly what they were watching.

### Validation

Clean `supabase db reset`, then the four directly affected suites: new
`34_chat_message_notifications_test.sql` **46/46**, `33_chat_core_test` 106/106,
`31_notifications_core_test` 38/38, `32_notifications_event_emission_test` 50/50
— **240 assertions, no failures**. Verified live afterwards that exactly one
`app.notify_org` exists (no ambiguous overload), that it grants EXECUTE to
neither `authenticated` nor `service_role`, and that `send_message` kept its
grant and its exact signature including parameter names — PostgREST calls it by
named argument, so a rename would break every caller as surely as a retype.

Frontend: 61 targeted notification/i18n tests, typecheck and `eslint .` all
clean. The recipient-authority fix is entirely database-side and changed no
frontend file.

Per instruction: no full Playwright, no E2E, no Lighthouse, no persona matrix,
and no Realtime or Points.

---

## Session — Transactional Chat: the application half, and a seam where two correct layers did not meet

**Date:** 2026-08-23 · **Branch:** `feature/engagement-notifications-points-core` · **Base:** `main` @ `34b06d4`

The Chat Core database foundation landed earlier the same day (`b2854b2` specification, `5953233`
tables + RLS + the three RPCs). This entry covers the **application and UI half** — the read layer, the
mutation layer, the view model, the conversation list, the thread, and the three transactional entry
points that reach them.

### The thread lives in the header panel, because inventing a route was not this increment's decision

`docs/database/chat-core.md` §3.5 records that **there is no `/chat` route** anywhere under
`frontend/src/app`, and the specification establishes no canonical thread destination. So none was
invented. A conversation opens **inside the existing header Chat panel**: the list is the panel body,
and selecting a row replaces that body with the thread. The panel's geometry, width, anchoring,
viewport clamp, Escape and outside-click behaviour are untouched — the change is exactly what
`header-panels.tsx` predicted it would be when Notifications went through the same transition: a body
swapped in behind the same heading, and a badge passed in. This placement is now approved for the Pilot.

The seam from a record page to the panel is a `window` CustomEvent (`aladdin:chat-open`). The panel
lives in the shared LAYOUT, which never sees `searchParams`, and which conversation is open is
ephemeral UI state rather than a preference worth persisting. The event carries only a conversation id
the server action just returned **for this caller**, so it grants nothing and can open nothing RLS
would refuse.

### The frontend re-implements no part of the authorization decision

Access is already settled by the database: an active membership holding `conversation.participate` in
one of the transaction's two organizations. So `server/queries/chat.ts` runs on the caller-scoped
client and adds **no ownership predicate of its own**, and — unlike Notifications, which takes an
optional `organization_id` as UX scope — **no organization id is an argument anywhere in the module**.
A notification row carries one org column; a conversation carries TWO parties and neither is "the" org
of the thread, so filtering on either here would re-implement half the database's party test in a
second, divergenceable place. The active-workspace org enters only at the VIEW MODEL, where it decides
which of two already-visible names to call the counterparty.

The same rule governs the write path. All three mutations forward the caller's JWT to the approved
`security definer` RPCs and pass **nothing else**: `open_conversation` derives both parties from the
authoritative subject row, and `send_message` resolves sender user and sender organization from
`auth.uid()` plus the conversation's own columns. Neither identity is a parameter, and there is no prop
for one in either direction. A `42501` — suspended membership, withdrawn capability, changed context —
collapses to **one neutral translated string** that names nothing about whether the conversation
exists, because §7.6 makes "does not exist" and "exists but not yours" deliberately indistinguishable
and the error text must not undo that.

### Unread counts conversations, and never touches `public.messages`

The badge is `last_message_at` vs the caller's own `last_read_at`, exactly as §11 specifies — no
per-message receipts, and none may be added. Read state rides along as an RLS-gated embed, so a
conversation the caller can no longer reach drops out of the count on its own and the badge can never
count a thread the panel cannot open. Marking read fires only when a thread is **genuinely opened**
(opening the panel marks nothing), then `router.refresh()` re-renders the route and its layouts so the
badge reconciles without a browser reload.

### The defect: two correct layers, one key, two spellings of it

Found by looking at a screenshot, not by a failing test. Every conversation row rendered as bare
"Order" with no counterparty and no record title, and every counterparty message was attributed to
`· 05:18 PM` — a separator, a time, and no name.

`resolveConversationDisplayContext` keys its map by **subject id** (it queries the commerce `_list`
projections, which know nothing about conversations). `toConversationViews` looked that map up by
**conversation id**. Both halves had passing unit tests, because each test agreed with its own half's
idea of the key. Unit tests verify components; only a test that spans the boundary verifies that two
correct components fit together — and there was no such test, so the feature rendered every label blank
while the suite stayed green.

Both sides now build the key through one exported `conversationSubjectKey(subjectType, subjectId)`,
qualified by type because a bare subject id is ambiguous across three source tables. A new test drives
the real resolver into the real view model with a conversation id deliberately unequal to the subject
id, so the key can only be wrong in one place at a time again. The longer subject line this fix
restored then wrapped the thread's back control onto two lines; `shrink-0 whitespace-nowrap` makes the
subject truncate instead.

### Deliberately not built

No Realtime, no subscriptions, no presence, no typing — Chat works through persisted reads, sends and
router refresh, and the realtime publication is untouched. No `message.sent` notification wiring: that
is a separate increment after Chat is accepted, and the notifications CHECK constraint, event wiring
and UI are unchanged. No project Chat subject — `projects` is 1:1 with `orders` and names the same two
organizations, so a project page uses its parent order's conversation (§4.3); the entry-point
component's type cannot even express `project`. No avatars, presence dots, message previews, tabs,
search, filters or archive controls, and no bulk mark-all-read.

### Validation

typecheck · `eslint .` both clean, zero warnings. **116 unit tests** green across the chat query,
action, view-model, panel and entry-point suites plus the directly affected notifications and i18n
parity suites — covering ordering and bounds, chronological messages, the unread model in all three
of its cases, that the actions call only the approved RPCs and never supply sender or organization
identity, the composer's whitespace and 4000-character boundaries with the database still final
authority, the pending-send gate, the zero-conversation empty state, unread carried without colour
alone, badge correctness and reconciliation, AR and EN copy, and the cross-layer seam above.

Real browser, real Email-OTP through Mailpit, production build, no auth bypass: **25 checks** across
both parties of one real persisted order conversation — send, persistence after a full reload,
mark-read with the badge reconciling without a reload, English LTR and Arabic RTL, light and dark, and
a 393px phone where the panel stays inside the viewport in both the list and the thread. The honest
ZERO state was verified as a user whose organization is party to no conversation, and the empty
thread on an RFQ that genuinely had none — both reached the way a real user reaches them, rather than
by deleting persisted rows to manufacture the state. Review harnesses and screenshots were temporary
and are not committed.

Per instruction: no full Playwright suite, no E2E matrix, no pgTAP re-run, no Lighthouse, no persona
matrix.

---

## Session — Notifications Core: the read/UI half, and a shared panel that did not fit a phone

**Date:** 2026-08-23 · **Branch:** `feature/engagement-notifications-points-core` · **Base:** `main` @ `34b06d4`

The database half of Notifications Core landed in three earlier commits on this branch (`8fe74df` spec, `7a6a154` table + RLS, `619c8f3` event wiring). This entry covers the **read and UI half** — the queries, the mutations, the view model, the one list, and the two surfaces that render it — plus one shared-shell defect that only became visible once the panel had real content in it.

### The read path adds no ownership check of its own, deliberately

`public.notifications` carries exactly one RLS policy, `recipient_user_id = auth.uid()`, and no org-wide read path. So `server/queries/notifications.ts` runs on the caller-scoped client and adds **nothing**: there is no ownership filter to add that RLS has not already decided, and a duplicated check in TypeScript would only be a second place to get it wrong.

`organization_id` appears in the query layer as an **optional UX argument**, never as authority. It scopes the list to the active work context; passing an org you do not belong to cannot widen an RLS-bounded result, only narrow it to zero rows. That is why the specification forbids the column from ever reaching a `USING` clause, and why the header passes it and a personal surface does not.

Two reads, split on purpose. `countUnread` uses `head: true` — Postgres counts and returns the number in a header, transferring no rows. This runs on **every authenticated page render** to decide whether the bell carries a badge, so fetching twenty rows to learn one integer would have been the most-repeated waste in the shell. `listNotifications` is capped at 20 by construction: both surfaces are RECENT lists, not archives, and a cap means a runaway inbox degrades into a shorter list rather than a slower page.

### Rows store i18n keys, and the badge counts the database

Two decisions that look like detail and are not:

- **A row stores `title_key` / `body_key` / `params`, never a rendered sentence.** Arabic is an MVP release language and a reader's locale can change *after* a row is written; storing "Nile Ceramics sent you a quotation" would freeze one language into a permanent record. `view-model.ts` builds the sentence at render time and never composes one of its own. It runs on the **server**, in the reader's locale, before the panel is ever opened — so the client receives finished strings and the i18n catalog stays out of the browser bundle for a panel most page views never open.
- **A row the UI has no copy for still renders**, under a neutral translated fallback title, still carrying its deep link. Dropping it would make the header lie: `countUnread` counts rows in the *database*, so a dropped unread row leaves a badge reading "2" over a panel showing one item. Missing copy is a translation gap, not a reason to withhold someone's mail.

The badge follows the same rule. `effectiveUnread` is the **server total minus what has been read since**, never a count of what happens to be on screen — a reader with thirty unread who opens one notice sees 29, not 19. Marking read fires the RPC and then `router.refresh()`, which re-renders the current route *and its layouts*, so the badge (which lives in the layout) updates with the list and without a browser reload. No `revalidatePath`: one broad enough to catch the header would expire the entire B2B subtree for a change that affects one number.

### One list, two densities, and no button inside a link

`notification-list.tsx` is **the** notification list. The header panel and the supply-dashboard block differ in DENSITY and in nothing else — same row, same unread cue, same deep link, same read-state behaviour. A dashboard block with its own row design would be a second thing to keep in step every time the shape of a notification changes.

A row is a link, and the **whole row** is the link — not a link with a "mark read" button inside it. Nesting a button in an anchor is invalid HTML that browsers resolve inconsistently and screen readers announce as two overlapping targets. Marking read is a side effect of opening the notice, which is also the honest model: you have read it because you went and looked. The unread cue is a dot **and** a visually-hidden word, because colour alone cannot carry the distinction (WCAG 1.4.1) and a screen reader gets no signal from a coloured span.

### The shared header panel did not fit a 393px phone, and the width cap could not have caught it

Found in real-browser smoke, not by reading: at 393px the Notifications panel ran off the far edge of the screen and **clipped the start of every row** — in Arabic, the first word of every sentence.

`headerPanelClass` is `absolute end-0 top-full mt-1 w-80`, which anchors the panel to its TRIGGER. That is the right relationship — a panel that detaches from the control that opened it reads as a different surface — but the trigger is not at the edge of the screen. Notifications sits fifth in a cluster of seven, roughly 130px in from the header's inline-end edge. A desktop header has room for the 320px panel to hang inward from there; a phone does not.

**`menuSurfaceClass` already carries `max-w-[calc(100vw-1.5rem)]`, and that cap is exactly why this survived the pass that introduced it.** A max-width can only rescue a surface that is too WIDE. This one was the approved width and in the wrong PLACE, and no max-width moves a box.

The fix is positioning only, in two files. The panel `<div>` moved out of `HeaderMenu` into a `HeaderPanelSurface` component — same markup, same classes, same z-layer — that corrects its own horizontal offset in `useLayoutEffect`: measure the natural box, and if either physical edge falls outside a 12px viewport gutter, `translateX` it back in by exactly that much. Three properties keep this a small fix rather than a positioning system:

- **It is PHYSICAL, so there is no direction branch.** `getBoundingClientRect` and `translateX` are both left-to-right whatever `dir` says, so RTL and LTR overflow — exact mirror images, off opposite edges — collapse into one subtraction. A logical fix would have needed two cases and could only ever have been half tested.
- **It is a no-op where it is not needed.** On a desktop header nothing falls outside the gutter, `dx` is 0, no transform is written, and the approved desktop geometry is not merely preserved but untouched.
- **It has no breakpoint**, so it cannot drift the next time the control cluster gains or loses an icon — which is the change that would silently re-break a `tablet:` override.

Rendered only while open, which is what lets it use `useLayoutEffect` with no isomorphic shim: `open` is false through SSR, so the measurement never runs on the server. All three panels (Notifications, Chat, Feedback) come from the one shell and are fixed together.

The accepted mobile result is that the panel **docks to the screen gutter** below the header rather than sitting directly beneath its bell. A caret or a full-bleed phone sheet was considered and explicitly declined — that is a design change, not a positioning fix.

### Validation

Frontend typecheck ✓ · `eslint .` ✓ (0 errors, 0 warnings) · unit **375/375** across 37 files, of which **35 are new here** (21 panel/list tests covering the optimistic decrement, the "mark all" snapshot expiry and the degraded row; 14 view-model tests covering key resolution, money interpolation, the protocol-relative `//evil.example` deep link and the fallback title).

Real browser, real Email-OTP through Mailpit, no auth bypass, against a production `next build` + `next start` — `rania@example.test` (Distributor):

- **The badge decrement, at 393px.** 23 unread seeded against the 20-row list cap — the only arrangement in which "the badge counts server rows" and "the badge counts visible rows" give different answers. Badge read 23 on arrival, panel showed 20 rows, opening one notice left **exactly one** row with `read_at` set in the database, and the badge read 22 after the navigation *and* again after a cold reload. 23 → 22, server-side, not an optimistic illusion.
- **The panel clamp, at 393px in both directions.** Notifications with 23 real rows in Arabic and English, plus a Chat and Feedback smoke in each: both physical edges inside `documentElement.clientWidth`, zero document overflow, every row measured individually (a legal panel box around still-spilling rows would pass a box-only check and look exactly as broken), and the panel still exactly 320px wide. At 1440 the assertion is the **absence** of an inline transform on all three panels, so "desktop anchoring preserved" is checked rather than intended.

**Not run, per the brief:** full E2E, pgTAP (no schema change in this increment), Lighthouse, the persona matrix.

### Unfinished / deliberately out of scope

- **The two verification specs are not in the suite.** Both drive a notification fixture through an env var pointing at a scratchpad SQL file, so committing them would break a plain `pnpm e2e`. The badge-decrement spec is worth keeping as a permanent regression guard, but that needs the notification fixture to move into `supabase/demo-seed.sql` first. Not done here.
- Realtime subscriptions, Chat, Points, notification preferences, digests, grouping, pagination and outbound delivery remain out of scope for this increment — see "Out of scope" in `docs/database/notifications-core.md`.
- **Local Supabase note for the next session:** `supabase_inbucket_aladdin` (Mailpit) was not running at the start of this session and had to be started for the OTP path. It was removed again afterwards, so the container set is back to db · pg_meta · rest · auth · kong. Run `supabase start` before any E2E that signs in.

---

## Session — Visual UAT fix round 1: Arabic numerals and the compact sidebar

**Date:** 2026-08-18 · **Branch:** `feature/supply-side-b2b-mvp` (PR #34) · **Base:** `main`

Two defects found in real-browser UAT. Both were fixed at the shared layer rather than at the surfaces where they were spotted, because each was the symptom of one missing rule.

### Arabic numerals: the bug was a missing formatter, not a wrong locale

The Arabic UI mixed numeral systems on the same screen — ١٢ in a panel that happened to route through `Intl`, `12` in the panel beside it. The cause was not that `ar-EG` was wrong; it was that **most numbers never reached a formatter at all**. A bare `{count}` in JSX stringifies through `Number.prototype.toString`, which is locale-blind.

There were three distinct leak paths, and all three are now closed:

1. **Shared primitives rendered raw numbers.** `KpiStrip`, `PageHead`/`PageHeader` (the count pill), `PanelRow`, `StatTiles`, `TabLinks`, `RankedBars`, `Funnel`, and the Admin console's `AdminHeader`/`StatTile`/`DistList` all printed `number` props directly. Each now takes a **required** `locale` and formats numeric values itself. Required, not optional-with-a-default: a default would be a silent wrong answer, and requiring it made the compiler enumerate all **88 call sites** rather than leaving the sweep to grep.
2. **`createTranslator` coerced numeric interpolation with `String(val)`.** This was the single largest source. `t("execution.order.itemCount", { count: items.length })` localised every word of the sentence and then printed `1 عنصر`. The translator now formats a `number` for its bound locale and substitutes a `string` verbatim — which is also what keeps identifiers safe.
3. **Duplicate formatter implementations.** `features/commerce/constants.ts` had its own `formatMoney`/`formatQuantity`, `products-table.tsx` built its own `Intl.NumberFormat`, and `supply-report.tsx` inlined a second copy of `orderCountLabel` with `String(c.orders)` — which is exactly where a Latin `2` survived into `2 طلبيات` on an otherwise fully-localized report. All now route through `lib/ui/format.ts`. **There is no `new Intl.` anywhere in `src/` outside that one file.**

`lib/ui/format.ts` is the single layer. Two decisions in it are worth keeping:

- **The locale tag is `ar-EG-u-nu-arab`, not `ar-EG`.** CLDR's default numbering system for Egypt has moved between `arab` and `latn` across ICU versions, and the server's Node, the browser's ICU and a CI container need not agree. Pinning the numbering system in the tag makes every runtime produce the same digits. The calendar is pinned to `gregory` for the same reason. Formatter instances are memoized per (tag, options) — a fifty-row table with four money columns would otherwise construct two hundred `Intl` objects per render.
- **Identifiers are the explicit exception.** `formatIdentifier()` passes `ORD-1256`, SKUs, UUIDs, emails and URLs through unchanged in every locale. It is a function rather than "just don't call a formatter" so the intent is greppable and a reviewer can tell a deliberate exemption from an oversight.

### The sidebar leaked its own mode name, and only during a hover

The compact rail's nav items were already icon-only. The defect was the **mode control at the foot**: its label was gated on `narrow`, which is momentary. In expand-on-hover the panel widens the instant the pointer crosses it, so reaching for the control made it print `التوسيع عند المرور` — the name of the mode you were already in.

The label is now gated on `mode === "expanded"` — the CHOSEN mode, not the current width. Collapsed and expand-on-hover keep the closed control icon-only through every phase of the reveal; the mode names still exist inside the menu the control opens, where the user is actually choosing between them. The accessible name gained the active mode (`"الشريط الجانبي: مصغّر"`), so a screen-reader user is told more than the sighted user sees, not less.

### Validation

Frontend typecheck ✓ · lint ✓ (0 errors, 0 warnings) · unit **295/295** ✓ (20 new formatter tests asserting digits rather than separators — pinning ICU's grouping marks would break the suite on a Node upgrade for no user-visible reason; 3 translator-interpolation tests; 6 sidebar tests covering the collapsed and mid-reveal control).

Real-browser UAT through the real Email-OTP path:

- **`rania@example.test`** (Distributor, Arabic) — dashboard, orders, order detail, reports, products, quotations, suppliers, organization, settings and catalog each scanned with a DOM probe for Latin digits in `#main`: **zero**, on every one. All three sidebar modes exercised; the hover reveal floats the panel to 240px while the spacer stays at 56px (no page reflow), shows 17–18 labels with **no duplicates**, no `role="tooltip"` and no `title` attributes.
- **`mahmoud@example.test`** (Manufacturer, English) — zero Arabic-Indic digits; `EGP 896.8K`, `Sep 24, 2026`, counts all Western.
- **`hana@example.test`** (Showroom) and **`admin@example.test`** (Admin console, both locales) — collapsed rail `innerText` is the empty string, aria-labels intact. The Admin console keeps its fixed labelled aside: it has no compact mode, so the icon-only contract does not apply to it.

The only Latin digits found anywhere in Arabic were **product names and seeded test-account display names** (`Porcelain Floor Tile 60×60`, `Sales Refers 1787049063346`) — content, correctly left alone.

**Not run, per the brief:** full E2E, pgTAP (no schema change), performance, the persona matrix. A hydration warning in the dev console is caused by a browser extension injecting `data-gr-ext-installed` onto `<body>`; it is not from this branch.

---

## Session — Distributor terminology closeout

**Date:** 2026-08-17 · **Branch:** `chore/distributor-terminology-closeout` · **Base:** `main` @ `474a6f0`

### Arabic Distributor terminology is now diacritic-free
The shipped Arabic labels carried `U+0651 ARABIC SHADDA` — `الموزّع` / `الموزّعون` / `الموزّعين`. Both spellings are correct Arabic, but the approved convention is diacritic-free, so the shadda was removed from the Distributor **noun** only.

The replacement matched the stem `م + و + ز + SHADDA + ع` rather than a word list. That skeleton is what makes it safe:

- **Grammar is preserved automatically.** Prefixes (`ال`, `لل`) and suffixes (`ون`, `ين`) ride along untouched, so definite/indefinite, singular/plural and nominative vs. accusative/genitive survive the edit — `الموزّعين` became `الموزعين`, **not** `الموزعون`.
- **Same-root verbs are structurally excluded.** `يوزّع` and `وزّع` ("distributes" / "distribute", `ar.ts:809, 815, 820`) have no meem before the waw, so the pattern cannot reach them. They keep their shadda deliberately — they are not the Distributor term.
- **Proof that nothing else moved:** for every file the drop in *total* `U+0651` count equals the number of Distributor replacements exactly (39/39, 2/2, 1/1, 2/2). Any unrelated Arabic word losing a shadda would have broken that equality and aborted the run.

**44 strings across 4 files.** The two E2E specs matter as much as the messages file: `showroom-mvp.spec.ts:425` asserts `toHaveText("الموزعون")` and `shared-onboarding.spec.ts:131` matches a button by `/موزع/` — changing `ar.ts` alone would have broken both. `RUNTIME_STATE.md` describes the live labels and was updated with them; `المورّد` there keeps its shadda because it is a *different word*, quoted as the term Distributor replaced.

`supplier` remains the internal identifier — enum, columns, message keys, `{supplier}` placeholders and route paths are all unchanged, and it is still never user-facing copy. The previous entry below quotes the old shadda-bearing strings; that record is accurate for the session it describes and was left alone.

### The archive branch is no longer load-bearing
`PRODUCT_DIRECTION_GUIDE.md` claimed the original wording was "preserved on the `archive/product-decisions-20260808` branch". That made canonical project memory depend on a temporary ref. Both references now state that the historical 2026-08-08 decisions were reconciled from commit `d7f947e` and that this guide holds the current decisions and supersession outcomes. **`archive/product-decisions-20260808` can be deleted once this merges.** No archived content was restored.

---

## Session — Reconciling the lost 2026-08-08 product decisions

**Date:** 2026-08-17 · **Branch:** `docs/reconcile-product-decisions` · **Base:** `main` @ `e914f88`

### What happened
Branch cleanup found that `docs/technical-finalization` carried **one local-only commit** (`d7f947e`, 2026-08-08) whose approved product decisions had never reached `main` — PR #1 merged on 2026-08-02, six days before that commit was written, so GitHub reported the remote branch as *Ahead 0* while the work sat only on a laptop. The commit was pushed to `archive/product-decisions-20260808` as a safety copy. PR #31, opened from that archival branch, was **closed unmerged** on purpose: it conflicts with `main` and predates the current Vercel Services architecture.

### Reconciled, not merged
Each 2026-08-08 decision was re-checked against the *implemented* product rather than cherry-picked. Sprints 9–14 had already built the B2B workflow differently, so most of the commit is obsolete:

| Decision | Outcome |
|---|---|
| Free Pilot / no payment collected | **Ported** — `mvp-scope.md`, `PRODUCT_DIRECTION_GUIDE.md` |
| Arabic default + exact English parity | **Ported** (matches `APP_DEFAULT_LOCALE = "ar"`, previously undocumented in product memory) |
| Progressive-disclosure need capture | **Ported** — surface not yet built, nothing contradicts it |
| Deferred advanced B2B administration | **Ported** — new *Deferred Scope* bullet |
| `needs_captured → products_shared → quote_sent` pipeline | **Superseded** by the implemented `lead_stage` / `transition_lead` (ADR-0008) |
| "Quote Comparison is not MVP" | **Superseded** — the buyer-first quotations surface compares received offers |
| Projects Lite + availability vocabularies | **Superseded** by `project_status` and `product_status` |
| "Admin activates accounts manually" | **Superseded** by *Activation vs. Verification* (2026-08-11) |
| B2B responsive contract · AI match/share rules | **Already represented**, in more depth, by the UI/UX guide and *AI Principles* |

The superseded set is recorded in a table in `PRODUCT_DIRECTION_GUIDE.md` — naming what replaced each one is what stops the next agent from re-importing the archive branch.

### Not done, deliberately
The commit's `design/CHANGELOG.md` and `design/COMPONENT_INVENTORY.md` edits claim fifteen Draft Pencil masters exist in `design.pen`. `.pen` files are gitignored and encrypted, so that claim is **unverifiable from the repository** and was not ported. Separately, both files still open with "No product components are implemented yet" while `frontend/src/components/` holds 26 files — a pre-existing staleness on `main`, left for a design-scoped session.

**Validation:** `python scripts/check_doc_links.py` → 898 internal links across 106 files, 0 broken. Documentation only: no code, config, migrations, Supabase, Vercel or `.pen` changes.

---

## Session — Making all 26 staging demo accounts usable

**Date:** 2026-08-16 · **Branch:** `chore/staging-demo-accounts` · **Base:** `chore/vercel-services-deploy` @ `44a4cdd`

### Objective
Before the one-time staging seed runs on Supabase Cloud, make **every one of the 26 seeded auth users** a usable client-demo account: a deliverable sign-in address, and demo data that matches its persona, organization, role and RLS scope. No migration edits, no seed-file edits, no raw seed run against Cloud, no weakened RLS, no passwords, no auth bypass, and no real mailbox in git.

### The audit came first, and it changed the scope
The 26 accounts were **not** all populated. That was established by impersonating each user under RLS — `set_config('request.jwt.claims', …)` with `role = authenticated` inside a rolled-back transaction, so the real policies and the real RPCs decided every count — against a database holding **only the bundled seeds**.

That last qualifier is the finding that mattered. `supabase/demo-seed.sql` had been applied to the local database by hand, and it is **not** in `config.toml [db.seed].sql_paths`, so it is **not** in the staging bundle. Locally, Org A looked populated. In the staging shape it was empty. Reading the SQL would have missed this entirely.

| Gap | Accounts | Evidence |
|---|---|---|
| Zero rows in every module | `a-owner`, `a-cairo`, `b-owner`, `sara` | rfq/quo/ord/prj/cust/lead/fup all `0` |
| Personal home is a blank profile | 14 accounts landing on `/home` | `onboarding_progress` **0 rows**, `individual_onboarding` **0 rows** repo-wide → ~8% completeness |
| Nav offers modules that return nothing | `a-cairo` | holds superseded `sales.opportunity.*`; the RLS policy requires `sales.read` |
| Empty salesperson affiliation panel | `a-cairo`, `laila` | `organization_join_requests` / `organization_referrals` both 0 rows |
| No account can receive a sign-in code | **all 26** | every address is `@example.test`, a reserved TLD (RFC 6761); auth is Email OTP only |

A second, non-obvious fact fell out of the same probe and is now recorded in the manifest: **14 of 26 accounts land on `/home`, not `/b2b`**, because `resolveWorkContext` prefers the Personal context whenever a personal persona exists. That is the documented model, not a defect — and it is the same behaviour a previous session recorded as the cause of the pre-existing `pilot-landing.spec.ts:65` failure.

### What was built
Everything is **staging-only and additive**. `config.toml [db.seed].sql_paths` is unchanged, so `supabase db reset`, the pgTAP snapshots and the Playwright fixtures see exactly what they saw before.

- **`supabase/staging/demo-accounts.toml`** — the 26 accounts as the single source of truth for the manifest, the remap and the validator. Holds **no email addresses**; the validator fails if this list and `auth.users` ever drift apart.
- **`supabase/staging/demo-enrichment.sql`** — the additive layer. Repairs three memberships' capabilities (granted the way the product's own people-ops UI grants them — no policy widened, and the legacy `sales.opportunity.*` rows are deliberately left in place as real history); gives Org A a supplier world split across its two branches so Karim's Cairo-only view is provably narrower than Amina's; gives Org B and Sara real commerce chains; writes the onboarding rows 14 personal accounts were missing; adds a four-outcome verification spread; and fills the two empty affiliation panels. New rows use a reserved `fa……` UUID prefix no seed file uses.
- **Configurable demo email, failing closed** — `scripts/staging_demo.py` composes one unique address per account from a mailbox the owner configures (`supabase/staging/demo-email.toml`, gitignored; template committed). Without one, the build **refuses to write the cloud artifact**. Reserved domains are rejected — including `example.com` *and its subdomains*, which a unit test caught slipping through. `--rehearsal` writes a separate, clearly-named artifact so a practice run can never be mistaken for the cloud one.
- **`supabase/staging/verify-staging-seed.sql`** — read-only, wrapped in a transaction that always rolls back. Population, address uniqueness/deliverability/GoTrue token columns, persona and tenancy linkage, commerce totals against their own line items — then all 26 accounts impersonated under RLS for landing route and non-emptiness.
- **`scripts/rehearse_staging_seed.py`** — the whole one-time load, rehearsed locally against `db reset --no-seed`.

### The one account left deliberately empty
**Nour Hegazy** resolves to `consent_pending` and lands on an actionable consent form, not a workspace. She is the pending invitation and the only demo of how an account comes into existence; a finished profile would delete that. The verifier knows her by name and fails if she gains data — or if any other account loses it.

### Passwordless was treated as a constraint, not an obstacle
No demo password, no shared credential, no `generate_link` service-role workaround in the happy path. The accounts sign in exactly as a real user does. The previous runbook's option B (minting an OTP with the service-role key) is removed from the main flow in favour of addresses that actually receive mail.

### Validation
- **Local rehearsal PASSED** end to end (`python scripts/rehearse_staging_seed.py --isolated`):
  - empty database + **28 migrations** replayed → `auth.users`/`organizations` = **0/0**
  - **first apply succeeded** — 26 auth users · 26 profiles · 26 primary contacts · 12 organizations · 13 branches · 17 memberships · 250 capabilities · 14 onboarding_progress · 14 individual_onboarding · 21 products · 21 RFQs · 17 quotations · 12 orders · 7 projects · 9 customers · 10 leads · 10 follow-ups · 11 saved products · 6 verifications · 1 invitation · 1 join request · 1 referral · 29 audit entries
  - **all 26 accounts verified** — every one resolved to the landing route the manifest claims, and every one had visible data. `a-owner` went from all-zeros to `rfq=1 quo=1 ord=1 prj=1 cust=4 lead=4`; `sara` from all-zeros to `rfq=2 quo=2 ord=1 prj=1`; all 14 `/home` accounts have their onboarding rows. Nour was correctly reported as the single exemption.
  - **second apply REFUSED**, and the row counts were **byte-identical before and after** — zero rows written, which is the property that actually matters
- **pgTAP 729/729 ✅ across 29 files, 0 failures**, on a clean `supabase start` (28 migrations + the three declared seeds). This is the number that proves the enrichment stayed out of the local reset path — it is identical to the Sprint 14 baseline, because `config.toml [db.seed].sql_paths` was not touched.
- Python unit tests **20/20** ✅ (`python -m unittest discover -s scripts`) — one of them found and fixed a real hole in the reserved-domain check
- frontend typecheck ✅ · lint ✅ (0 errors, 0 warnings) · unit **236/236** ✅
- `scripts/check_doc_links.py` ✅ — 893 links / 106 files / 0 broken
- E2E/Playwright, Lighthouse and the performance gate deliberately **not** run: no product code changed and no schema changed.

Three defects surfaced during the rehearsal and were fixed in the verifier itself, not worked around: a plpgsql loop record named `r` shadowed every `rfqs r` alias; the report's temporary table was written while still impersonating a demo user (`authenticated` has no rights there, and should not); and psql does not interpolate `:vars` inside dollar-quoted bodies, so the rehearsal flag had to travel as a GUC.

### Incident during this session
`supabase db reset` invoked from the rehearsal driver removed the local database container, and the subsequent restart stalled for a long stretch on `public.ecr.aws` (Docker-side; `curl` reached the registry throughout, and a Docker Hub pull succeeded). The pinned devDependency CLI (2.110.0) and the machine's global CLI (2.113.0) also want **different Postgres image tags**, and only the global one's tag was cached. The rehearsal driver now resolves whichever `supabase` is on `PATH` before falling back to the pinned binary, so it starts the stack the same way the machine already does.

### Not done, deliberately
Nothing was pushed to Supabase, no remote project was touched, the seed was not executed, and the PR was not merged.

---

## Session — Vercel Services deployment architecture (documentation reconciliation)

**Date:** 2026-08-16 · **Branch:** `chore/vercel-services-deploy` · **Base:** `main` @ `c1fbad1` (PR #25 merged)

### Objective
The owner decided that **both** `frontend/` (Next.js) and `backend/` (FastAPI) deploy through **Vercel Services**. Carry the already-validated working-tree changes onto a branch and reconcile the documentation, which still asserted three things that are now wrong. **No deployment, no push, no remote PR change.**

### What the previous session got right, and why it is now superseded
The preceding entry's conclusion — that nothing in `frontend/src` calls FastAPI at runtime — **still holds and was re-verified**; `backend/app` still registers exactly one router (`GET /health`). What changed is not the evidence but the **cost of acting on it.** That session reasoned inside a Vercel-project-per-service model, where deploying the backend meant a second platform account, a second secret store, a second rollback procedure, and cross-origin wiring. Under Vercel Services it costs **one entry in `vercel.json`**, and both services then share a deployment, a preview URL per PR, and a rollback. So the same facts now point the other way.

Three documented claims were therefore withdrawn: **FastAPI must go to Railway**, **FastAPI is not required for staging**, and **no `vercel.json` is needed**.

### Decision recorded as ADR-0009, not as an edit
Per the ADR governance rule (append-only; a decision changes only via a new ADR), this is [**ADR-0009**](../decisions/ADR-0009-vercel-services-deployment.md). **ADR-0004 was not rewritten** — its body is preserved verbatim and carries a superseded banner naming exactly which rows lost force (FastAPI + workers hosting) and which remain in effect (Supabase, OpenAI, Azure DI, Sentry, the Local→Staging→Production split, the portability requirement). `DECISION_LOG.md` reflects both.

### Two code facts the deployment depends on
Both were already in the working tree and are kept:
- **`middleware.ts` pins `runtime = "nodejs"`.** Vercel Services hosts no Edge Function output. The middleware never needed Edge — one Supabase auth round trip plus cookie reads/writes — and Node middleware is stable as of Next.js 15.5 (installed 15.5.22). Removing the export breaks the deploy.
- **`.vercel/` is gitignored** — `vercel link` writes the project link there and pulls a short-lived OIDC token into it.

### Two things deliberately left undecided rather than guessed
- **Worker host.** `backend/app/workers/` is interface-only. A persistent queue consumer is a different deployment shape from a request-driven function, so ADR-0009 **declines to assign a host** and gates the choice (Vercel Cron/Queues vs. a container host) on a new ADR when the first worker exists. `backend/Dockerfile` is retained as the exit path and its header now says so, so it is not deleted as "unused".
- **Backend `APP_ENV` stays unset for first staging.** `backend/app/config.py` fails fast at import when `APP_ENV` is `staging`/`production` and any of `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`/`SUPABASE_JWT_SECRET`/`DATABASE_URL` is missing. Setting it today would force provisioning an **RLS-bypassing service-role key to serve a health check**. The runbook binds the flip to the same change that lands the first real endpoint.

### The one open question — now answered on the Preview deployment
Whether the `/api/backend(/.*)?` rewrite forwards the path **with or without** the prefix was not determinable from the repository, so rather than guess, the runbook's smoke check #0 listed **two distinct failure modes** and the one-place-only fix for each.

**Owner tested PR #28's Preview and it came back the second way:** `GET /api/health` → `200` frontend, `GET /api/backend/health` → FastAPI's own `{"detail":"Not Found"}`. That single response proves four things at once — the rewrite routes to the backend service, rewrite order is correct, **Vercel Services preserves the original request path**, and FastAPI was receiving `/api/backend/health` while declaring only `/health`.

**Fixed by mounting the app under the prefix, on one side only** (follow-up commit on the same branch):
- `app/main.py` declares **`API_PREFIX = "/api/backend"`** and applies it at its single `include_router(api_v1_router, prefix=API_PREFIX)` call, plus the OpenAPI/docs/redoc URLs — and `swagger_ui_oauth2_redirect_url`, which FastAPI does **not** derive from `docs_url` and which was the one route left sitting outside the prefix.
- **`app/api/v1/__init__.py`** (previously empty) is now the single aggregation point for v1 routers, so the prefix is structural rather than a convention each new router must remember.
- `health.py` keeps its **bare** `/health`. The prefix string appears once in the codebase.
- **`vercel.json` was not touched** — adding a strip there *and* mounting here would be two competing mechanisms.
- **`root_path` was deliberately rejected:** it is for proxies that *strip* the prefix, the opposite of the observed behavior; using it would have left the routes unreachable.

Tests grew 10 → 16 and pin the public contract rather than the internal one: `/api/backend/health` 200, bare `/health` **404** (proves one mechanism, not two), doubled `/api/backend/api/backend/health` 404, every OpenAPI path under the prefix, and **no app route at all** outside it (this last one is what caught the oauth2-redirect).

### Validation
`pnpm install --frozen-lockfile` ✓ · frontend typecheck ✓ · lint ✓ (0 errors / 0 warnings) · unit **236/236** ✓ (25 files) · production `next build` ✓ · backend `ruff check` ✓ · `pytest` **16/16** ✓ (10 before the routing fix) · `scripts/check_doc_links.py` ✓ (**888 internal links across 105 files, 0 broken** — the check that matters most for a documentation change) · `vercel.json` parses as valid JSON ✓.

**The middleware runtime change was verified at runtime, not just compiled.** `next build` emits `.next/server/middleware.js` + `middleware.js.nft.json` with an **empty `middleware-manifest.json`** — that is the Node-runtime artifact shape (an Edge middleware would instead appear in the manifest with `runtime: "edge"`), so the empty manifest is expected here and not a sign the middleware vanished. A `next start` smoke test confirms behavior is unchanged: `/api/health` 200, `/auth/sign-in` 200, and `/`·`/b2b`·`/b2b/rfqs`·`/admin`·`/home`·`/onboarding` all **307 to `/auth/sign-in`** with the `next=` parameter preserved and URL-encoded — identical to the pre-change results recorded in the previous session.

Documentation-and-config change only: no schema change, no product feature touched, no `.pen` file changed. E2E/Lighthouse/pgTAP deliberately not run for the same reason as the prior deployment-only session.

**Pushed with a PR to `main` open; NOT merged, nothing deployed manually, no Vercel/Supabase environment variable touched.** This PR **supersedes the two narrower open PRs #26** (`fix/vercel-backend-entrypoint`) **and #27** (`fix/vercel-frontend-node-middleware`) — both of their changes are contained here alongside the documentation reconciliation, and both were deliberately left open for the owner to close.

---

## Session — First cloud STAGING deployment readiness (deployment-only)

**Date:** 2026-08-16 · **Branch:** `chore/staging-deployment-readiness` · **Base:** `main` @ `944e954` (PR #23 merged)

### Objective
Prepare `main` for its first real cloud STAGING deployment. **No product feature added or changed, and nothing deployed remotely** — repository-side readiness only, ending in a PR the owner reviews before touching any cloud account.

### The audit answered one question that decided the whole shape
**Does the deployed Next.js app call FastAPI at runtime?** No — and three independent checks say so, which is why this is stated as a conclusion rather than a preference:
- `frontend/src` contains **no `fetch(` call at all**. The web app reaches data only through `@supabase/ssr`.
- `AI_SERVICE_URL` is declared in `lib/env/index.ts`, but `parseServerEnv()` — its only reader — is never called outside that module, so no code path resolves a backend base URL.
- `backend/app` registers exactly one router: `GET /health`. There is no AI, OCR, RAG or document endpoint yet.

So first staging is **two services: Vercel + Supabase Cloud.** `backend/` was **not refactored, not deleted, and keeps its CI job**; no Render/Railway/Fly configuration was added. ADR-0004 already fixes Railway as its target for when an endpoint gains a caller.

### Cloud URL / auth readiness needed no code change
The usual first-deployment breakages are all absent. `frontend/src` has no hardcoded `localhost`, no `NEXT_PUBLIC_SITE_URL` and no `window.location.origin`; `middleware.ts` builds every redirect from `request.nextUrl.clone()`, so the origin is whatever host served the request and localhost, the Vercel URL and a later custom domain all work unchanged. `server/actions/auth.ts` is pure OTP — `signInWithOtp` → `verifyOtp` with a typed six-digit code, **no `emailRedirectTo`, no `/auth/callback` route, no `exchangeCodeForSession`** — so a redirect-URL mistake cannot break sign-in at all. Mailpit appears only in `config.toml`.

That relocates the real risk to somewhere much easier to miss: **the Magic Link email template.** `config.toml` points it at `supabase/templates/magic_link.html`, which renders `{{ .Token }}`, but `content_path` is a **local-only** setting. A hosted project silently falls back to Supabase's stock template, which prints a **link, not a code** — and the sign-in screen asks for six digits. Staging sign-in would be impossible with no error to explain it, so replacing the template is a required step in the runbook. The same section documents **leaving CAPTCHA off**: `[auth.captcha]` is commented out and no client sends a `captchaToken`, so enabling it in the dashboard would fail every OTP request.

### Environment contract, enforced by a test rather than a convention
`publicEnvSchema` and `serverEnvSchema` are now exported, and `env.test.ts` **enumerates them** instead of checking a hand-maintained list: every public key must be `NEXT_PUBLIC_`-prefixed, no public key may match `SECRET_NAME_PATTERN` (`SERVICE_ROLE|SECRET|PASSWORD|PRIVATE|JWT|DATABASE_URL|DB_URL|ACCESS_KEY|TOKEN`), and no server key may be public. This matters because `NEXT_PUBLIC_*` is **inlined into the client bundle at build time** — a credential placed there is published, not merely misconfigured, and rotation is the only remedy. A variable added to the wrong schema now fails CI. Staging provisions only `NEXT_PUBLIC_APP_ENV=staging` plus the Supabase URL and anon key; **neither `SUPABASE_SERVICE_ROLE_KEY` nor `AI_SERVICE_URL` is set on Vercel** — nothing reads them, and the first is a full RLS bypass.

### Supabase: migrations verified, seeds made safe without editing them
All **28 migrations apply in order from an empty database** (`supabase db reset`, which drops and replays). No historical migration was edited for deployment convenience. Remote schema deployment is `supabase db push` only; `db reset` is documented as local-only, never a remote command.

The three seed files produce exactly the world worth inspecting in staging — Cairo Ceramics Showroom / `hana@example.test`, connected distributors, products, RFQs, quotations, orders, projects, technicians and professionals, people-ops with a pending invite, the Admin verification queue, and the sales analytics. But they are **not safe to hand to a hosted database as-is**: they run only under `db reset`, and every insert uses fixed UUIDs with no `ON CONFLICT` — including direct inserts into `auth.users` — so a second apply fails partway and leaves a half-built world.

Rather than edit files pinned by pgTAP and the E2E fixtures, `scripts/build_staging_seed.py` **generates** a one-time loader: it reads the seed list from `config.toml`'s own `[db.seed].sql_paths` (so it cannot drift), concatenates them in that order into **one transaction**, and fronts them with a guard that refuses when `auth.users`/`public.organizations` is non-empty or when migrations have not been pushed. The output is gitignored — it is a build artifact, not source.

**The guard ordering is deliberate:** existence (`to_regclass`) is checked *before* emptiness, because probing `select 1 from public.organizations` on an un-migrated database raises `relation does not exist`, which tells the operator nothing about what they actually did wrong.

Rehearsed end to end against local Supabase: `db reset --no-seed` → apply → **26 auth users, 12 organizations, 16 products, 17 RFQs, 14 quotations, 10 orders, 5 projects** with `hana@example.test` owning Cairo Ceramics Showroom (`showroom_dealer`); a **second apply refused with zero rows written**; and an apply to a scratch un-migrated database refused with the "push migrations first" message.

### Vercel
Root Directory `frontend` **with "include source files outside the Root Directory" enabled** — the pnpm lockfile and workspace manifest live at the repo root, so install must resolve there. Next.js is auto-detected; install, build and output stay default; `packageManager: pnpm@9.0.0` pins pnpm via corepack; Node 22 satisfies `engines.node: ">=20"`. **No `vercel.json` is needed and none was added** — every setting is a platform default or a project-settings toggle, and a config file would duplicate them in two places.

### Validation
`pnpm install --frozen-lockfile` ✓ · frontend typecheck ✓ · lint ✓ (0 errors, 0 warnings) · unit **236/236** ✓ (6 new exposure-contract assertions) · `supabase db reset` ✓ from empty, all 28 migrations + 3 seeds · production `next build` ✓ — every route reports `ƒ` (dynamic, server-rendered on demand), so the build needs env **values** to parse but no Supabase connectivity · `next start` smoke ✓: `/api/health` 200 with the expected body, `/auth/sign-in`·`/auth/sign-up`·`/auth/support` 200, and `/`·`/b2b`·`/b2b/rfqs`·`/admin`·`/home`·`/onboarding` all 307 to `/auth/sign-in?next=…` · targeted authenticated Playwright `pilot-landing` against a production build: **6 passed / 2 failed**.

**The two failures are pre-existing on `main` and not caused by this branch.** `pilot-landing.spec.ts:65` (en and ar) expects `youssef@example.test` to land on `/b2b`, but `resolveWorkContext` returns the Personal context whenever a personal persona exists and no workspace cookie is set, and the pilot seed gives Youssef `primary_account_type = 'sales'` **and** an active membership — so he lands `/home`. Two independent confirmations: this branch's entire diff is `.gitignore`, `frontend/.env.example`, `frontend/src/lib/env/{index,env.test}.ts`, `package.json` and documentation — it touches none of the landing, workspace, or seed code involved — and the pair reproduces identically after a canonical `supabase db reset`, so it is not an artefact of the staging-seed rehearsal either. Fixing it is a product decision (does a persona'd employee default to their business?) and is **out of scope for a deployment-only sprint** — recorded here so it is not rediscovered as a deployment problem.

Deliberately **not** run, per the brief: repository-wide E2E, the integration/performance gate, Lighthouse, and pgTAP (no schema change). No `.pen` file changed.

### Files touched
New: `docs/operations/staging-deployment-runbook.md`, `scripts/build_staging_seed.py`. Changed: `frontend/src/lib/env/index.ts` (exported the schemas + `SECRET_NAME_PATTERN`; documented `AI_SERVICE_URL` as unprovisioned), `frontend/src/lib/env/env.test.ts`, `frontend/.env.example`, `.gitignore`, `package.json` (`staging:seed:build`), `docs/operations/RUNTIME_STATE.md`, `docs/operations/deployment-overview.md`, `docs/README.md`, this log.

### What the owner must do next
Everything requiring an account, billing or a secret: create the Supabase staging project, push migrations, replace the Magic Link template, load the demo world, create the Vercel `aladdin-staging` project against `main`, enter three environment variables, and run the smoke sequence. Steps 1–8 of [`staging-deployment-runbook.md`](./staging-deployment-runbook.md). Custom SMTP and a custom domain remain before Client UAT; Production is untouched and must use separate infrastructure.

---

## Session — Showroom interaction refinement: sidebar display modes + horizontal card rails

**Date:** 2026-08-16 · **Branch:** `feature/showroom-mvp-completeness` (same PR #23, unmerged) · **Base:** `main` @ `678ba32` · **Branch HEAD at start:** `a7ee372`

### Objective
The final interaction/UI pass before manual UAT. Supabase's workspace chrome was supplied as **interaction** reference only — none of its colors, typography, border system or branding was copied, and the Aladdin tokens, themes, spacing, type scale, accent behavior and component language are untouched. **No data, seed, analytics, architecture or performance work was redone**; the acceptance account stays `hana@example.test` / Cairo Ceramics Showroom and the seeded connected showroom world is intact. No migration, no schema change, no `.pen` change.

### Sidebar: three display modes, one navigation
The desktop sidebar now offers **Expanded · Collapsed · Expand on hover**, chosen from a compact control in the sidebar footer whose menu exposes exactly those three, localized EN/AR, with no internal terminology. They are three presentations of **one** navigation: `allowedNavSections(capabilities)` still produces the item set, so the grouping, order, capability filtering, icons, active-route rule and RTL mirroring are identical in all three, and a collapsed rail renders exactly as many links as an expanded one. Collapsed hides labels and section headings — grouping is carried by a rule instead of a word — while each item keeps its localized label as its **accessible name** plus a visual tooltip on hover *and* keyboard focus.

**The structural decision** is the spacer/panel split in `sidebar-shell.tsx`: an outer flex child reserves the RESTING width, and an absolutely-positioned inner panel carries the VISUAL width. In expanded and collapsed they agree and nothing moves; in expand-on-hover they deliberately disagree, so the reveal floats **inward over the page** and the document does not reflow. Widening a flex child on hover instead would relayout the whole document on every pointer pass — that is both the "continuously resizing/shifting the body" the brief rules out and the usual source of hover flicker. Because the panel is `start-0` inside the spacer, the reveal direction falls out of writing direction for free: rightward in English, leftward in Arabic, inward in both. Hover/focus handlers live on the **panel**, not the spacer, so the pointer never crosses a seam between the thing that opened the reveal and the thing it opened into; `onFocusCapture`/`onBlurCapture` make the reveal reachable by keyboard alone, and an open control menu holds the reveal so it cannot collapse out from under a choice in progress.

**Persistence is a cookie, not `localStorage`, and that is not a style preference.** The mode decides a WIDTH. Read from `localStorage` it would only be known after hydration, so every load would paint 15rem and snap to 3.5rem — precisely the flash the brief rules out. The cookie travels with the document request, `AppShell` resolves it server-side, and the first HTML byte already carries the right width (asserted directly in E2E against the raw response). It is written client-side rather than through a server action: nothing the server computes depends on it except a width, so a `revalidatePath` round trip to move a border would be waste. Still per-browser; **no database persistence**. **Mobile is untouched** — the three modes are `tablet:`-and-up, and the bottom bar + More sheet are unchanged.

### Horizontal card rails
One reusable `CardRail` (`components/ui/card-rail.tsx`), no carousel dependency: `overflow-x: auto` already provides trackpad, wheel and touch swipe, CSS scroll-snap keeps every stop on a card boundary, and the buttons exist for mouse and keyboard. Controls render **only when the content actually overflows** — on a wide desktop where everything fits they are absent, not greyed out — disable at each end, and move by whole cards (as many as currently fit), with smooth scrolling that respects `prefers-reduced-motion`. An overflowing rail is a focusable region so it is keyboard-reachable; one that fits adds no dead tab stop.

**RTL is normalized explicitly rather than assumed.** `scrollLeft` is the one layout API that does not follow writing direction: in an RTL container it rests at 0 and travels **negative**. Every read goes through `Math.abs` so "distance travelled from the start" means the same in both directions, and every write flips its sign from the active direction. Nothing in the component assumes left means previous. Unit tests pin both signs, because getting this wrong makes the Arabic rail jump to the end on its first "next".

### Where rails were applied — and deliberately not
Applied to three dense **peer-card** groups: the dashboard KPI strip (a member who both buys and sells reaches **eight** tiles — two full grid rows before the first real panel), the dashboard "What do you want to do today?" action ramp (up to eight), and the Reports analytics summary strip. The Reports case also **retires a documented defect**: a comment there recorded that six tiles across truncated `EGP 1,103,100.00` at laptop width, which is why they were forced to four-plus-two. A railed card holds its width and scrolls instead of shrinking, so the figure now stays whole at every viewport. Module KPI strips of three or four tiles keep the grid — they already fit, and a rail there would add nothing while making a phone swipe for a number it could already see. **Not converted:** data tables, main report charts, forms, and the large operational lists (catalog grid, saved-products grid, the directories) — those are scanned and compared down the page, and hiding half of one behind a swipe is a regression, not a polish.

### Validation
Frontend typecheck ✓ · lint ✓ (0 errors, 0 warnings) · unit **230/230** ✓ (14 new: 6 `card-rail` covering fit/overflow/end-detection/both RTL signs/whole-card stepping, 8 `sidebar-shell` covering the three-mode menu, module survival across modes, accessible naming, active marking, hover vs collapsed distinctness, keyboard reveal, and cookie persistence) · targeted Playwright `showroom-interaction` **15 passed / 0 failed / 0 flaky** (7 declared `isMobile` skips) across chromium-desktop 1440x900 and Pixel 5 · regression `showroom-mvp` **24 passed / 0 failed** across both projects, English and Arabic · real-browser UAT as `hana@example.test` at 1440×900 through the real Email-OTP path — collapsed rail with working tooltips, Arabic RTL revealing inward from the right edge with the sidebar's outer edge pinned, the control menu showing exactly موسّع / مصغّر / التوسيع عند المرور with the active one checked, and both dashboard rails peeking their next card with correctly-mirrored arrows. Deliberately **not** run, per the brief: the broad audit, the full-repo integration/performance gate, Lighthouse, and pgTAP (no schema change). Pre-existing `sales.spec.ts` failures are unrelated and untouched.

### Three defects found and fixed during validation
1. **Rail arrows were wrong at rest.** The rail's `px-1` (shadow room) shifted the first scroll-snap position, so the first card parked at `scrollLeft: 4`, the rail never read as "at the start", and the previous arrow stayed enabled on a rail nobody had scrolled — a direct miss of the arrow-state-at-beginning requirement. Fixed with a matching `scroll-px-1`; scroll-padding is what declares the scrollport's optical edge when the container has padding.
2. **A collapsed-rail tooltip would have been sliced off.** `overflow-y: auto` also clips horizontally, so an absolutely-positioned tooltip could not escape the scrolling rail. The tooltip is `position: fixed` with measured coordinates instead — verified in a real browser, not just asserted.
3. **The rail scrollbar was visually wrong on Windows.** `scrollbar-width: thin` renders a CLASSIC, permanent grey bar in Windows Chrome — a horizontal rule under every rail that the design system never asked for. Only a real-browser pass surfaced this; headless never showed it. Now hidden, which costs nothing: the arrows appear on overflow, the next card peeks, and the region stays keyboard-scrollable.

Two E2E defects were also fixed rather than retried: a `walk` loop that clicked an arrow which disabled itself mid-animation (`disabled:pointer-events-none` then sent the click through to the card underneath, burning the full test timeout — now waits for `scrollLeft` to stop moving), and an `isVisible()` guard that **silently skipped** the Arabic desktop rail test by racing the effect that measures overflow. The second was the more dangerous of the two: the run stayed green while nothing was checked. Both now fail loudly instead.

### Files touched
New: `lib/ui/sidebar-mode.ts`, `components/layout/sidebar-shell.tsx` (+test), `components/ui/card-rail.tsx` (+test), `e2e/showroom-interaction.spec.ts`. Changed: `components/layout/app-shell.tsx`, `components/layout/workspace-nav.tsx`, `components/ui/icons.tsx` (3 glyphs), `components/ui/stat-tiles.tsx` (opt-in `layout="rail"`), `features/home/quick-actions.tsx`, `app/b2b/page.tsx`, `app/b2b/reports/page.tsx`, `lib/i18n/messages/{en,ar}.ts`, `UI_UX_SYSTEM_GUIDE.md`, `RUNTIME_STATE.md`, this log.

---

## Session — Pilot Account & Workspace Model (feature sprint)

**Date:** 2026-08-12 · **Branch:** `feature/pilot-account-workspace-model` · **Base:** `main` @ `a0ff5f6` (PR #20 merged)

### Objective
Make the approved account model real in schema and product: **one person = one user ID**, holding a personal identity, zero businesses, one, or many — all on the same login. A business is an **Organization**, a **Membership** links the two, and a **workspace is derived** (no `workspaces` table, no persona switcher).

### The coupling that was removed
`users.primary_account_type` was doing two incompatible jobs — *what kind of person are you* and *what kind of business do you run*. Being `not null default 'end_consumer'`, it could not even **represent** a business-only identity, so a showroom owner had to carry either a fake consumer persona or their organization's type copied onto their person. It is now **nullable with no default and means personal persona only**; `organizations.org_type` stays the sole business classification, is never mirrored onto a user, and `request_account_upgrade` rejects business values outright.

The backfill (`20260814090001`) only ever *clears* a mis-typed persona: where an **explicit** personal professional type was independently declared in the personal track it is restored, and everyone else becomes a valid **business-only identity**. No persona is guessed from `org_type`. User ids, auth identities, organizations, memberships, branches, capabilities and commercial history are untouched; re-running is a no-op. `app.has_personal_persona()` answers "is there a Personal workspace?" from explicit evidence only.

### Business creation made repeatable
`business_onboarding` was keyed `user_id primary key` — one draft per person, forever — which made the completion idempotency key the **user**, so a second business could only exist by destroying the record of the first. `business_creation_drafts` (`20260814090002`) holds one row per creation **attempt**: the draft id is both resume handle and idempotency key, `organization_id` is the canonical result behind a partial unique index, one open draft per user, unlimited completed ones. Submitting takes a row lock and short-circuits on the recorded organization, so retries return O1 while a different draft legitimately creates O2. Creation stays transactional (organization + owner membership + full owner capabilities + primary branch). The legacy table is copied forward and left intact.

### Product
Registration is now a **direct Personal-or-Business question** with concrete business types; *"Showroom"* means "create a business whose `org_type` is `showroom_dealer`". **"Organization owner / manager" is no longer offered** and the owner confirmation checkbox is gone — owner is the relationship creating a business produces, so the review step states it rather than asking. The type chosen at registration carries into the draft, so the type step is dropped from the wizard entirely. `/business/new` lets an existing account add a business with no second sign-up, repeatedly. A **workspace switcher** in both shells changes the active work context without touching persona or membership; selection is a preference, never authority, and a stale cookie resolves safely. Landing is deterministic, and merely belonging to an organization no longer evicts a person from `/home`. Admin distinguishes a business-only user instead of rendering a blank account type.

### Validation
Frontend typecheck ✓ · lint ✓ (0/0) · unit **204** ✓ · `supabase db reset` ✓ (24 migrations) · pgTAP **650 across 28 files** ✓ · targeted Playwright **17 passed** desktop (8 journeys + bilingual/RTL + the updated Pilot UAT round-1 spec) and **3 passed** mobile EN/AR. Repo-wide E2E, Lighthouse and the full persona matrix deliberately not run — Integration Gate work.

`27_account_workspace_model_test.sql` pins acceptance A–H. Three defects the tests caught, all fixed: recreating `profile_public_directory` would have silently reverted the `security_invoker` hardening from `20260805100000` (the eligibility filter belongs in the reader function behind the view); `request_account_upgrade` had been rebased on a superseded version, dropping the needs-more-info resubmission path; and splitting Engineer from Interior Designer left `interior_designer` absent from `PERSONA_BY_ACCOUNT_TYPE`, so choosing it bounced the user back to `/onboarding` — each now maps to its own persona with a fixed concrete type, which also removes the in-flow sub-question.

### Debt
**Removed:** business classification on the person; one-draft-per-user business onboarding; the generic owner/manager registration entry. **Remaining:** the `account_type` enum still contains the business members because `organizations.org_type` is typed with it — correct for the organization, unreachable for a person; splitting it is a separate mechanical migration. `business_onboarding` is retained read-only; `business_save`/`business_submit` remain transitional wrappers.

Build notes: [`docs/frontend/sprint-12-account-workspace-model.md`](../frontend/sprint-12-account-workspace-model.md). No `.pen` file changed.

---

## Session — Business classification belongs to the Organization (account-model clarification)

**Date:** 2026-08-12 · **Branch:** `fix/pilot-uat-round-1` (same PR #20, unmerged) · **Base:** `main` @ `d595a6d`

### Objective
Resolve the last account-model ambiguity before PR #20 merges: whether a concrete business type is the *person's* identity or the *organization's* classification. **Documentation only — no code, schema, enum, migration, or test change.**

### Canonical rule now recorded
**Concrete business classifications** — Showroom/Dealer · Supplier · Manufacturer · Importer · Wholesaler · contractor company · design/engineering office · future classifications — are canonically **`organizations.org_type`**, never a person's long-term personal identity. **`users.primary_account_type` is personal identity / persona state**, not the type of every business the user owns or joins. This is structural: *Ahmed Hassan* (persona **Engineer**) owns *AH Showroom* (`showroom_dealer`) and *AH Import* (`importer`) on **one user ID**, and a single `primary_account_type` cannot be both. **Registration UX is unchanged** — *"I am a Showroom"* stays, and architecturally means *"I am creating a business whose `org_type` is X"*, with the backend creating Organization + Owner Membership + Primary Branch in one transactional, idempotent operation for the existing user.

### Contradictions corrected
1. **`AccountType` (`02_domain_model`)** — described business classifications as canonical *primary account types*; now states the target semantics (persona state) and flags the business-valued members as transitional.
2. **`07_permissions_matrix` audience map** — "Exhibition → business **account type**", "Company → business **account types**" → corrected to **organization types** (`org_type`), with a note that business-audience access derives from *membership in an org of that type* + capabilities, never a business-valued `primary_account_type`.
3. **`mvp-scope`** — *"Roles (kept separate, **one account can hold several**)"* directly contradicted one-primary-account-type; rewritten, with business classifications attributed to `org_type`.
4. **`PRODUCT_DIRECTION_GUIDE` taxonomy + "Businesses" actor bullet** — listed business classifications among a *person's* capacities; now split into personal personas vs organization classifications.
5. **`03_database_design`** — the `account_type` enum row and the `organizations.org_type` column (`org_type account_type`) read as "a business type is an account type"; annotated as a **shared physical enum**, not a claim about identity, with the target semantics and the unchanged-here scope stated.
6. **`system-context` actor list** and **PRODUCT.md** businesses bullet — same person/organization conflation, corrected.
7. **`12_validation_rules`** — `org_type` clarified as a property of the organization, never of the creating user.
8. **ADR-0007 (highest authority on `primary_account_type`)** — added **D22** recording the target semantics + explicit transitional status, since D10/D11's "six concepts kept distinct" list was the top-authority definition and did not cover this.

### Transitional debt (explicitly recorded, not fixed here)
`TECHNICAL_DEBT.md` §2 now carries **business-valued `account_type` / `primary_account_type`**: the enum still contains `showroom_dealer`/`supplier`/`manufacturer`/`importer`/`wholesaler` and onboarding paths may still set them. They stay as **implementation compatibility only**; the upcoming **Account & Workspace Model** feature must audit every read/write and migrate behind a reviewed migration rather than create a second source of truth. Until then no path may mirror `org_type` into `users`. **The enum and migration behaviour are deliberately unchanged in PR #20.**

### Files touched
`PRODUCT_DIRECTION_GUIDE.md` (new *Business Classification Belongs to the Organization* section + taxonomy/actor fixes + NEVER rule + change history), `ADR-0007` (D22), `02_domain_model.md`, `03_database_design.md`, `07_permissions_matrix.md`, `12_validation_rules.md`, `TECHNICAL_DEBT.md`, `mvp-scope.md`, `ARCHITECTURE_GUIDE.md`, `system-context.md`, `PRODUCT.md`, `CLAUDE.md`, `RUNTIME_STATE.md`, this log.

### Validation
Documentation-consistency search across the canonical docs; `git diff` inspected. **No** schema, enum, migration, frontend, backend, or test change; no `.pen` file touched; no tests re-run (nothing executable changed).

---

## Session — Pilot UAT product-direction alignment (account / organization / workspace model)

**Date:** 2026-08-12 · **Branch:** `fix/pilot-uat-round-1` (same PR #20, unmerged) · **Base:** `main` @ `d595a6d`

### Objective
Align the canonical product documentation with the account/workspace model approved during the Pilot UAT discussion. **Documentation-only patch** — the workspace switcher and the account lifecycle are recorded as direction and are deliberately **not implemented**.

### What is now canonical (PRODUCT_DIRECTION_GUIDE)
**One person = one user ID** (another business never creates another user) · **personal identity is not a business**, and a personal professional may hold **zero** organizations · **a business is an Organization**, created **once** in the UX (backend transactionally creates organization + owner membership + primary branch) · **Membership** is the only user↔organization link and owns relationship, capabilities, branch scope, lifecycle · **zero/one/many organizations on one login** · **workspace is a derived UX concept** (Personal = User+Profile · Business = Organization+active Membership), **no `workspaces` table** · an **existing user can add a business later** with no second sign-up · **single-source-of-truth ownership table** (auth user · users/profiles · organizations · memberships · branches · org-owned business records) forbidding identity duplication in either direction · **duplicate-business protection** (transactional + idempotent; name alone is never the permanent identity) · **membership history survives leaving** (revoked stops access, retains attribution) · **approved future account lifecycle** (deactivate reversible; delete request → grace period → identity released, business/audit history retained; a reused email/phone gets a NEW user id inheriting nothing; muted non-clickable historical attribution; leaving an org ≠ deleting an account).

### Contradictions corrected
1. **"No profile switcher" read as banning all context switching** (PRODUCT_DIRECTION_GUIDE, ARCHITECTURE_GUIDE, `02_domain_model`, `07_permissions_matrix`, `14_future_extensions`, `mvp-scope`, BACKLOG, PRODUCT.md, DESIGN.md, UI_UX_SYSTEM_GUIDE, CLAUDE.md, `12_ai_agent_rules`) — split into **persona/account-identity switching (forbidden)** vs **active work-context switching across the user's own active memberships (allowed, not built)**.
2. **Owner/manager framed only as "not a business type"** — restated as **not an account type either**, a pure user↔organization relationship; the target *personal persona OR concrete business type* registration UX was recorded, and the generic entry demoted to **transitional backward-compatibility** (also noted in `sprint-8-business-readiness.md`).
3. **"Create an account, then create an organization" framing** — replaced with *create the business once* (transactional organization + owner membership + primary branch); added as a UI anti-pattern.
4. **`User` 0–\* `Membership` was ambiguous about zero** — `02_domain_model` now states an organization-less personal account is valid and fully usable.
5. **No stated rule against a second identity per business** — added to the identity model, the NEVER list, `12_ai_agent_rules`, `14_future_extensions`, and BACKLOG.
6. **No stated single-source-of-truth ownership rule** — added the ownership table plus the draft-until-commit exception; `Organization` is now explicitly the canonical business identity.
7. **Nothing forbade a generic `workspaces` table** — now explicitly forbidden; workspaces are derived.
8. **Membership lifecycle was not distinguished from account lifecycle** — separated, with history retained on revoke.
9. **No duplicate-business protection recorded** — transactional + idempotent creation documented for the upcoming implementation.
10. **No account-deletion rule existed anywhere** — recorded as approved future direction in PRODUCT_DIRECTION_GUIDE + `14_future_extensions`, explicitly not implemented.

### Files touched
`PRODUCT_DIRECTION_GUIDE.md` (anchor + change history), `ARCHITECTURE_GUIDE.md`, `02_domain_model.md`, `07_permissions_matrix.md`, `14_future_extensions.md`, `mvp-scope.md`, `BACKLOG.md`, `PRODUCT.md`, `DESIGN.md`, `UI_UX_SYSTEM_GUIDE.md`, `CLAUDE.md`, `12_ai_agent_rules.md`, `sprint-8-business-readiness.md`, `RUNTIME_STATE.md`, this log.

### Validation
Documentation-consistency search across the canonical docs; `git diff` inspected. **No** schema, frontend, backend, or test change — the PR-20 migration comments (`20260813090001`) were checked and are compatible with the new rules, so no code assertion needed correcting. No `.pen` file touched. No tests re-run (nothing executable changed).

### Notes / unfinished
- `frontend/src/lib/onboarding/account-types.ts` calls `BUSINESS_ORG_TYPES` "the BUSINESS account types" in a comment; the values are `org_type`s, not account types. Left unchanged — outside PR #20's diff and not factually load-bearing — but it should be reworded when that file is next edited.
- The target registration UX (*personal persona OR concrete business type* → business info → creator becomes Owner), the work-context switcher, "add a business" for an existing user, and the account lifecycle all remain **unimplemented, approved direction**.

---

## Session — Pilot UAT fix round 1

**Date:** 2026-08-11 · **Branch:** `fix/pilot-uat-round-1` (PR to `main`, unmerged) · **Base:** `main` @ `d595a6d`

### Objective
Fix the product defects found during manual Pilot testing before the full persona UAT continues. Not the final integration gate: only the affected flows were audited, then fixed.

### Product decisions taken (these change behaviour — see the notes added to `PRODUCT_DIRECTION_GUIDE.md`)
1. **Completing onboarding activates a personal account. Verification is an independent trust state.** Previously nothing ever set `public.users.status = 'active'` for an organization-less account, so `active_personal` was reachable only through an ACTIVE ORG MEMBERSHIP. A consumer who finished consumer onboarding, and a professional who submitted their profile, were stuck on a terminal screen forever — an Admin approval was the de-facto activation mechanism. `individual_complete_consumer` and `individual_submit_professional` now activate the account (new internal `app.activate_personal_account`, promotes `pending_verification` only, so a suspended identity is never revived). The professional submission still files the SAME `verifications` request; `users.primary_account_type` and `profiles.public_profile_status` are still written only by the approved+applied upgrade workflow, so an unapproved professional is usable but not publicly discoverable.
2. **"Organization owner / manager" is a relationship, not a business type.** `onboarding_select_account_type` demanded a concrete `account_type` for every non-consumer track, so the generic owner/manager entry — which deliberately carries none — always raised and surfaced as "We couldn't save that. Try again." The business track now accepts a null concrete type (exactly as the `onboarding_progress` table comment already documented) and still refuses a consumer or non-business type; the real organization type is chosen and validated during business onboarding.

### What shipped
- **DB** — `20260813090001_pilot_personal_account_activation.sql` (the two decisions above + a one-time backfill releasing accounts already trapped) and `20260813090002_organization_verification_apply.sql` (`apply_organization_verification`, the organization-subject counterpart of `apply_account_upgrade`, plus the `organization.verified` audit action).
- **Persona-aware `/home`** — ONE personal surface with a consumer variant (setup recap, interests, honest coming-soon discovery placeholders) and a professional variant (persona, professional profile, services, service location, next actions, no consumer copy). Guarded on the derived registration state and the derived landing, so a consumer never reaches `/b2b` and an unfinished account resumes at `/onboarding`. Both persona flows stay re-openable, so an active personal account can keep its profile current.
- **Derived profile completeness** — `lib/profile/completeness.ts`: computed on every read from the APPLICABLE fields for that persona (the travel radius drops out of the denominator for a remote-only professional). Never stored, and verification is deliberately not an item; the two are shown side by side and neither blocks usage.
- **Admin fixes found by real-browser QA** — approving an organization always requested a public professional listing, which `ck_verifications_listing_only_professional` rejects, so approving ANY organization failed; `review_approve` records the decision only and the apply step was never called (and did not exist for an organization); 19 audit actions had no translation so `/admin/audit` printed raw enum keys; audit entries showed only the subject discriminator, not the target; the pilot world seeded no audit rows so the surface opened empty; organization detail only showed a badge when verified; and the organization detail page overflowed horizontally on a narrow viewport (grid items default to `min-width:auto`).

### Validation
Frontend typecheck ✓ · lint ✓ (0) · unit **186/186** ✓. Supabase: `db reset` ✓ · `db lint` ✓ (only the pre-existing `set_customer_ownership` warning) · pgTAP **614/614** ✓ (two new files: `25_pilot_account_activation`, `26_organization_verification_apply`; `11_individual_persona_onboarding` updated where it pinned the superseded "completion never activates" behaviour; `07_audit` scoped its admin-read count to its own row now that the pilot world seeds an audit trail). Targeted production Playwright **57 passed / 1 skipped** across desktop + mobile (`pilot-uat-round-1`, `individual-onboarding`, `business-onboarding`, `pilot-landing`, `shared-onboarding`) — the skip is the destructive Admin-approval acceptance, pinned to one project because the seeded review queue is a one-shot resource. Repository-wide E2E deliberately not run. No `.pen` modified.

### Notes / unfinished
- `e2e/global-setup.ts` now restores the two pending pilot organization reviews, because an APPLIED verification is immutable by design and cannot be reset in place.
- `e2e/business-onboarding.spec.ts` carried a latent strict-mode selector failure (the workspace shell renders the organization name in more than one slot); fixed in passing, unrelated to this round.
- The `consumer_onboarding_complete` / `persona_review_pending` terminals remain in `my_registration_state` and still have their screens, but are now only reachable by a legacy row written before this migration.

---

## Session — Sprint 11 Pilot post-login landing hotfix

**Date:** 2026-08-11 · **Branch:** `hotfix/pilot-landing-routing` · **Base:** `main` @ `1b07cf5`

### Objective
Fix the manual-Pilot-UAT regression where successful Email-OTP sign-in sent every active account to `/b2b`, bypassing Sprint 11's canonical derived landing resolver.

### Root cause and fix
`verifyEmailOtp()` sanitized an absent/unsafe `next` to `/b2b`, checked only `my_registration_state`, and redirected that value directly. The Sprint 11 resolver was wired into root/onboarding routes but not the real post-OTP action. The action now preserves explicit onboarding/invitation continuations, sends every other non-active state to `/onboarding`, resolves active accounts through `resolveActiveLanding()`, and retains a deep link only inside the resolved `/admin`, `/b2b`, or `/home` surface. Platform authority remains exclusively `platform_role_grants`; organization membership remains the B2B boundary.

### Validation
Frontend typecheck ✓ · lint ✓ · targeted auth/landing Vitest **17/17** ✓ · targeted production Playwright Chromium **8/8** ✓ (`admin`, `consumer`, `a-owner`, `youssef` across EN/LTR + AR/RTL; consumer and ordinary B2B direct `/admin` denial included). No DB/schema change, so no reset/lint/pgTAP rerun. No `.pen` modified.

---

## Session — Sprint 11 (Pilot Personas, Admin Operations & Connected Demo World)

**Date:** 2026-08-10 · **Branch:** `feature/mvp-pilot-readiness` (PR to `main`, unmerged) · **Base:** `main` @ `2ef6205`

### Objective
Make the B2B Pilot usable as a CONNECTED multi-role product: every persona → account → correct landing → correct UI → correct capabilities → realistic data → interaction with other personas. Replace the developer-only Admin with a real in-product Admin console. Feature sprint; the repo-wide integration audit is deferred.

### What shipped
1. **Persona-aware landing** — `resolveActiveLanding()` (server): platform staff → `/admin`, active org member → `/b2b`, consumer/org-less individual → new non-B2B `/home`. Replaced every hardcoded `active_personal → /b2b` in the onboarding funnel + root page. Fixes a consumer landing in the B2B shell.
2. **Capability-aware nav** — `allowedNavKeys()` filters the workspace rail by membership capabilities (`org.manage` = blanket in-org unlock, matching the RPCs); people-ops gated on `org.members.manage`. Pinned by `src/lib/nav/modules.test.ts`.
3. **Organization people ops** — `/b2b/organization`: manager-gated roster via new trusted `org_members_list` read-model (masked identity — profiles/users aren't co-member readable), invite-by-email through the existing token `invitation_create`, capability-preset roles, branch assignment, suspend/reactivate/revoke.
4. **Admin console** — platform-staff-gated `/admin` (dashboard, users + detail, organizations + detail, verifications queue wired to `review_*`, audit log). Guard reads `platform_role_grants`; every query stays RLS-scoped by `is_platform()` (defense in depth). Dense Aladdin-branded shell.
5. **Connected Pilot world** — `supabase/seed-pilot.sql` (loaded by `db reset` after the pgTAP base seed): 10 identities across every persona, 5 business orgs + branches, capability-scoped memberships, a PENDING token invitation, one end-to-end commercial story (Cairo Ceramics products → Horizon Contracting RFQ → accepted quotation → in-progress order → active project), and two orgs queued for Admin verification.
6. **DB** — migration `20260812090001_pilot_people_ops.sql`: `org_members_list` + refreshed `membership_set_capabilities` allow-list (adds live `sales.*`/`order.*` keys that had drifted behind Sprints 3/10).

### Seed vs. pgTAP
Pilot data lives in a SEPARATE seed file so the pgTAP-pinned base (`seed.sql`) is untouched. Design keeps the suite green: nothing added to Org A/B, all new orgs `is_verified=false`, new profiles `hidden` — so only the two admin-context global counts move (reconciled in `06_admin_boundary`), and `14`'s org-verification lookup was made deterministic (it assumed exactly one org verification).

### Validation
Frontend typecheck ✓ · lint ✓ (0) · unit **163** ✓ · production build ✓ (all `/admin/*`, `/home`, `/b2b/organization` compile). Supabase: `db reset` (base + pilot) ✓ · `db lint` ✓ (only pre-existing `set_customer_ownership` warning) · pgTAP **579/579** ✓. Per sprint rules: targeted unit + DB validation only; no repeated full Playwright loops; no unrelated flakes touched. Browser persona-landing E2E left for the pre-audit gate.

### Docs
`docs/frontend/sprint-11-pilot-readiness.md` — full Pilot Account Matrix + connected story + validation.

### `.pen` integrity
No Pencil tool invoked; no `.pen` edited or in the branch diff.

---

## Session — Phase 2: Sprint 6.2 (Final Realtime & QA Merge Gate)

**Date:** 2026-08-05 · **Branch:** `feature/sales-ownership-realtime` (PR #9, continued) · **Base:** `main` @ `5a47011`

### Objective
Close the last confirmed Sprint 6.1 items on PR #9. No schema change.

### What changed
1. **Realtime timer teardown** — `SalesRealtime` clears the flash timer (not only the debounce) on unmount / org / branch change / sign-out, and guards all `setState` behind a mount ref (no post-unmount work). Component-tested.
2. **Dirty-form protection** — replaced focus-only detection with a persistent dirty-form guard (document-capture listener marks a modified B2B edit form; stays dirty after focus leaves; navigation resets; search/filter forms opt out via `data-no-dirty`). Realtime defers while any form is dirty. No global state, no new lib, no PII in the adapter.
3. **ConfirmDialog focus fix** — excluded hidden inputs from the focusables query (ownership dialogs lead with hidden inputs, so focus never entered the dialog / the trap broke).
4. **State coverage** — rep visual matrix now asserts the theme exactly like the manager matrix + an out-of-scope direct-URL check per cell; reconnecting status (deterministic hook), permission-denied panel (DB harness), and dialog focus-trap/Escape/restore are browser-asserted; stale-conflict rendering is a component test (React controls the token in-page).
5. **Exact perf console gate** — `perf.spec` asserts failed=0, page-errors=0, non-favicon 4xx/5xx=0, and only the documented `/favicon.ico` 404 is tolerated (no approved brand asset exists outside the encrypted `.pen`; kept as debt).
6. **Flake fully fixed** — the sign-in change-email flake (resurfaced by the new test files) is deterministic via `requestSubmit()` in `act`; 0 failures across 50+ full-suite runs.

### Validation
Frontend typecheck/lint/**130 tests** (0 flaky over 50+ runs)/build ✓ · backend ruff + 10 pytest ✓ · Supabase **one** clean cycle (no SQL): reset + lint + **416 pgTAP** ✓ · **6** race scripts ✓ · Playwright: realtime-scope **9/9** (incl. reconnecting/permission/dirty-focus-off/terminal-dialog), visual-QA **4/4** (both roles full matrix + dialogs/states), perf + Lighthouse re-run ✓. No new dependency; no migration; no `.pen`.

### Commits
`fix: protect dirty forms and clean realtime teardown` · `test: complete visual and performance console gates` · `test: eliminate residual React-19 form-action flake in the suite` · `docs: finalize Sprint 6 merge evidence`

---

## Session — Phase 2: Sprint 6.1 (Realtime Scope & Performance Merge-Gate Closeout)

**Date:** 2026-08-05 · **Branch:** `feature/sales-ownership-realtime` (PR #9, continued) · **Base:** `main` @ `5a47011`

### Objective
Close confirmed Realtime-scope, E2E, visual-QA, performance-gate, and CI-flake gaps on PR #9. Ownership RPCs accepted in principle; no schema change this sub-sprint.

### What changed
1. **Active-branch Realtime scope (fix)** — the subscription filtered only by `organization_id`, so an org-wide manager with one branch selected still refreshed on every branch. Now it matches the visible data: All Branches → `organization_id=eq.<orgId>`; a selected branch → `branch_id=eq.<branchId>` (excludes org-wide NULL-branch rows). Channel keyed by scope, rebuilt on branch change.
2. **Test-safe instrumentation** — `realtime-debug.ts` mirrors channel scope/count + refresh/deferred counts to `window.__salesRealtime` only when `NEXT_PUBLIC_REALTIME_DEBUG=1` (dev/E2E flag; production build never sets it; no secrets, not app state).
3. **Realtime E2E** — `realtime-scope.spec.ts` (6 scenarios, two real contexts): branch-scope narrowing + teardown + out-of-scope-no-refresh + single channel; follow-up cross-context; sign-out channel removal; revoked-membership no-leak; open-form deferral/focus safety; duplicate → one row.
4. **Visual QA** — both roles now run the **full** 4×{en,ar}×{light,dark} matrix + a dialogs/states pass (ownership dialogs, follow-up edit, validation/not-found/empty). **Fixed** a 42px customer-detail overflow at 360px (long email couldn't wrap → `[&>*]:min-w-0` + `break-words`). 64 screenshots.
5. **Lighthouse (actually run** via `pnpm dlx`, no permanent dep) — sign-in Desktop **100** / Mobile **98**; authenticated /b2b **98**, /b2b/leads **96** (session captured via `_lh-cookies.spec`). All targets met (LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms).
6. **Extended perf.spec** — cold + median-of-3 warm, slowest **actual** request (not TTFB), failed/console/page-error counts, request count/size, **Realtime channels = 1, duplicates = 0**. One benign `/favicon.ico` 404 console error (pre-existing).
7. **CI flake (fixed)** — `sign-in-form` test failed ~2/8 full-suite runs (React 19 form-action native-submit guard racing `preventDefault`); switched to `fireEvent.submit(form)` → **0/14** full-suite runs fail.

### Validation
Frontend typecheck/lint/**125 tests** (0/14 flaky)/build ✓ · backend ruff + 10 pytest ✓ · Supabase **one** clean cycle (no SQL change): reset + lint + **416 pgTAP** ✓ · **6** race scripts ✓ · Playwright: full suite 20 passed / 28 skipped (project/env-gated) / 0 failed, realtime-scope 6/6, visual-QA 4/4, perf + Lighthouse executed ✓. No new dependency; no migration; no `.pen`.

### Commits
`fix: narrow realtime subscriptions to active branch scope` · `fix: remove confirmed sign-in test flake` · `test: prove realtime teardown, branch switching and form safety` · `test: complete visual QA matrix; fix customer-detail 360px overflow` · `test: add Lighthouse gate and extended production perf metrics` · `docs: correct Sprint 6 merge-gate evidence`

---

## Session — Phase 2: Sprint 6 (Sales Ownership, Realtime & Performance Hardening)

**Date:** 2026-08-05 · **Branch:** `feature/sales-ownership-realtime` (from `main` @ `5a47011`, PR #8 merged) · **Base:** `main`

### Objective
Close the remaining post-create **ownership** gaps, add **scoped Realtime**, and establish **executed** E2E / visual-QA / production-performance merge gates. RLS stays the boundary; trusted RPCs only; no service-role browser path.

### What shipped
1. **Ownership RPCs** (migration `20260806090001_sales_ownership_and_realtime.sql`, forward-only): `set_customer_ownership` (branch + assignee; `sales.assign`; `p_expected_updated_at`→40001; audit `customer.reassigned`) and `set_lead_source_branch` (source + branch + optional compatible reassignment; `sales.write`/`sales.assign`; `p_expected_version`→40001; audit `lead.details_changed`). Both derive the caller from `auth.uid()`, enforce active-org/branch scope, keep the assignee branch-compatible (a stranding move is rejected — never a silent unassign), reject cross-tenant branches, and audit old/new transactionally. **Lead lifecycle is structurally out of bounds** for the lead RPC. **`customer_type` kept IMMUTABLE** — no domain doc approves mutation.
2. **Scoped Realtime** — **Postgres Changes** chosen over Broadcast (RLS-native, zero extra schema for pilot volume). Publication = exactly `leads` + `follow_up_tasks`. Client boundary (`sales-realtime.tsx`, mounted once in the shell): anon browser client with `realtime.setAuth`, filtered to the server-derived active org, **refresh-only** (never renders a payload; RLS-scoped refetch is the source of truth → no leak, no duplicate/out-of-order corruption), rebuilds on org/branch change, tears down on unmount/SIGNED_OUT, and **defers refresh while a form is focused** (manual "Updated ↻" affordance).
3. **Ownership UI** — capability-gated cards on the customer/lead edit pages; controls inside the accessible `ConfirmDialog` with the branch-move visibility warning; controlled selects so values survive an expected error; actions send only changed axes.
4. **Perf** — de-duplicated the member lookup on the edit pages; bundle unchanged (~103 kB shared).

### Executed gates
- **E2E** (`playwright test`): 14 passed / 14 skipped (project-gated) / 0 failed. New `sales-ownership-realtime.spec.ts`: ownership edits, incompatible-assignment rejection, and **two real browser contexts** (a UI-created lead appears in another context — exactly one row; a Cairo rep never receives a Sheikh-Zayed lead).
- **Visual QA** (`VQA=1`): 4 viewports × {en,ar} × {light,dark} × {manager, branch rep} + sign-in — no horizontal overflow, correct dir/dark, screenshots. **Found & fixed** a ~64px cockpit overflow at 360px (`[&>*]:min-w-0`).
- **Production perf** (`PERF=1`, `next start`, median of 3): all routes LCP ≤ 2.5 s, CLS = 0; slowest `/b2b/leads` (LCP 1128 ms). Lighthouse score/TBT need the runner (not installable in-sandbox) — documented follow-up.

### Validation
Frontend typecheck/lint/**125 tests** (114→125)/build ✓ · backend ruff + pytest ✓ · Supabase **two** clean cycles (reset+lint+**416 pgTAP**, +34 in `19_sales_ownership_test`) ✓ · **6** race scripts (added `lead_ownership_concurrency_test.sh`) ✓ · dev + prod runtime smoke ✓. Note: `supabase db reset` was intermittently flaky on Windows (transient container bootstrap exit 1) and needed a retry twice — not a schema issue; the clean cycles complete on retry.

### Commits
`feat: add trusted customer and lead ownership update paths` · `test: prove ownership scope, concurrency and audit behavior` · `feat: add scoped sales realtime subscriptions` · `test: add realtime multi-context + ownership E2E; authenticate realtime socket` · `perf: de-duplicate member lookups on the sales edit pages` · `fix: eliminate 360px cockpit horizontal overflow` · `test: add executed visual-QA matrix and production perf gates` · `docs: record Sprint 6 ownership, realtime and performance`

### `.pen` integrity
No Pencil tool invoked; no `.pen` edited or tracked; none in the branch diff.

---

## Session — Phase 2: Sprint 5.1 (Independent Sales UI Merge-Gate Hardening)

**Date:** 2026-08-04 · **Branch:** `feature/sales-ui-depth` (PR #8, unmerged) · **Base:** `main` @ `e949f2b`

### Objective
Independently harden the committed Sprint 5 UI for merge. Confirmed gaps addressed:

1. **Customer stale-write** — `update_customer` gained `p_expected_updated_at` (compared under `FOR UPDATE`, 40001 before any write/audit); customers have no `version`, so the trigger-maintained `updated_at` is the precondition. New migration `20260805110000`.
2. **Follow-up stale-write** — `update_follow_up` gained `p_expected_version`; `reassign_follow_up` gained an optional `p_expected_version`.
3. **Optional-field clearing** — explicit PATCH: absent=unchanged, blank=clear-to-NULL, value=update. Added `p_clear_phone/email/location` (customer) and `p_clear_description` (follow-up).
4. **Follow-up reassignment UI** — authorized reassign form on the edit route (capability-gated, version-guarded, RPC-enforced branch/active/same-org).
5. **Lead terminal confirmations** — Mark Won / Mark Lost / Archive behind the extended `ConfirmDialog`; the lost reason is controlled and survives validation/concurrency errors.
6. **Deterministic OTP** — the E2E helper snapshots existing Mailpit IDs and reads only a genuinely-new message (no bypass).
7. **Honest E2E** — the suite now asserts persisted results for every step; unique values via `randomUUID`.

### Migration + tests
`20260805110000_sales_edit_concurrency.sql` (forward-only; drops+recreates `update_customer`/`update_follow_up`/`reassign_follow_up` with the new trailing params + re-grants). Regenerated the three RPC arg types surgically. New pgTAP `18_sales_edit_concurrency_test.sql` (+16) and two new two-session race scripts (`customer_update_concurrency_test.sh`, `follow_up_update_concurrency_test.sh`).

### Validation
Frontend typecheck/lint/**114 tests** (104→114)/build ✓ · backend ruff + 10 pytest ✓ · Supabase **two** clean cycles (reset+lint+**382 pgTAP**) ✓ · **5** race scripts ✓ · **Playwright E2E executed and green** (9 scenarios; `PW_CHROMIUM` full-build launch) ✓ · dev-runtime smoke ✓.

### Commits
`fix: add customer and follow-up optimistic concurrency` · `fix: support explicit optional-field clearing` · `feat: add follow-up reassignment and lead terminal confirmations` · `test: make local OTP and sales E2E deterministic` · `docs: record Sprint 5.1 merge-gate hardening`

---

## Session — Phase 2: Sprint 5 (Sales UI Depth & Product QA)

**Date:** 2026-08-04 · **Branch:** `feature/sales-ui-depth` (from `main` @ `e949f2b`, PR #7 merged) · **Base:** `main`

### Objective
Deepen the Sprint-4 B2B sales UI so a salesperson can run the daily workflow end to end: real edit flows, richer detail, explicit confirmations, and a local E2E foundation. Real Supabase data + trusted RPCs only; RLS the boundary.

### Pre-edit review (trusted RPC contracts)
`update_customer` supports name/phone/email/preferred-language/location/source/archive (no type/branch/assignee, no version). `update_lead_details` supports title/priority/customer/next-follow-up with optimistic `expected_version` (source/branch not supported; assignment is the separate versioned `assign_lead`). `update_follow_up` supports title/description/due/priority under a `status='open'` guard (reassign/lifecycle are separate RPCs). → **No new migration required**; edit fields limited to what each RPC supports (no invented fields).

### Implemented
- **Routes:** `/b2b/customers/[id]/edit`, `/b2b/leads/[id]/edit`, `/b2b/follow-ups/[id]/edit` (each guards `canWrite`, localized not-found/permission).
- **Server actions:** `updateCustomerAction`, `updateLeadDetailsAction` (optimistic version → `leads.conflict` refresh), `updateFollowUpAction` (open-guard → `states.followUpNotOpen`); robust idempotent archive with flash.
- **Detail depth:** customer detail gains edit/add-activity/add-follow-up/follow-up lists + per-row actions + created/updated/archived flashes; lead detail gains an Edit-details link and per-follow-up row actions; follow-ups board gains Edit + a confirmed Cancel.
- **Accessibility:** shared `ConfirmDialog` (role=dialog, aria-modal, focus-in/trap/Escape/restore) for terminal actions (archive, cancel).
- **Query helpers:** `getFollowUp`, `listFollowUpsForCustomer`. Generalized the activity + inline-follow-up forms to accept a `customerId`.
- **Local E2E:** Playwright foundation (`frontend/playwright.config.ts`, `frontend/e2e/`), real Email-OTP via Mailpit (no bypass), seeded identities (`a-owner` manager / `a-cairo` branch-limited), 12 smoke scenarios; `pnpm e2e` script; artifacts gitignored.

### Validation
Frontend typecheck/lint/**104 tests** (92→104)/build ✓ · backend ruff + 10 pytest ✓ · Supabase db reset + lint + **366 pgTAP** (unchanged; no SQL change) ✓ · doc links 0 broken · dev-runtime smoke (fresh `.next`, routes 200/307, no module error) ✓ · structural QA (AR rtl / EN ltr / dark class / guarded edit routes) ✓.

### Not done in this sandbox (environmental)
- **Live 4-viewport × light/dark × ar/en visual QA** and **Playwright suite execution** could not run: the sandbox blocks launching a browser process (`spawn UNKNOWN`), the Playwright headless-shell download 400s, and the Chrome automation extension was disconnected. The E2E suite is authored and type-checks; a maintainer runs `pnpm e2e` + the visual pass. No schema/`.pen`/`main` change.

### Commits
`feat: add customer edit and detail improvements` · `feat: add lead edit and pipeline interaction improvements` · `feat: add follow-up edit and lifecycle feedback` · `test: add local sales E2E foundation and product QA coverage` · `docs: record Sprint 5 sales UI depth and QA`

---

## Session — Phase 2: Sprint 4.2 (Public Directory View Security Hardening)

**Date:** 2026-08-04 · **Branch:** `bugfix/public-directory-view-hardening` (from `main` @ `2b19fa7`, PR #6 merged) · **Base:** `main`

### Objective
Resolve two Supabase Security Advisor "Security Definer View" findings on `public.organization_public_directory` and `public.profile_public_directory` without weakening the public-discovery boundary.

### Pre-edit security report (live catalog)
Both views: `reloptions = {security_invoker=false}` (owner-rights → Advisor rule 0010), owner `postgres`. `anon` holds **zero** grant on the base `organizations`/`profiles`/`users` tables (only `authenticated`/`service_role` have RLS-restricted SELECT); RLS enabled, `force_rls` off (owner-exempt, so the definer view applies its own WHERE). Directory objects also carried stale default `TRUNCATE`/`REFERENCES`/`TRIGGER` grants. → A blind `security_invoker=true` would break discovery (no anon base-table access) and "fixing" it via anon base-table grants would broaden the sensitive-table surface (the documented trap).

### Design (evaluated A→B→C)
- **A (projection tables)** rejected — duplicates identity data/authority, maintenance/staleness burden.
- **B (invoker view over existing tables)** rejected — profiles needs the `users` join (would expose `users` to anon); organizations would require anon direct base-table SELECT + an anon RLS policy, broadening the anon surface.
- **C selected** — the privileged read moved into constrained `security definer` readers `app._organization_public_directory()` / `app._profile_public_directory()` (`search_path=''`, schema-qualified, non-exposed `app` schema, `PUBLIC` execute revoked, EXECUTE to anon/authenticated/service_role); the `public.*` relations stay VIEWS, now `security_invoker=true`, whose body only calls the reader. Advisor cleared; `anon` still needs no base-table grant; exact columns, eligibility, and the Data-API relation path preserved. Directory grants tightened to SELECT-only.

### Migration
`supabase/migrations/20260805100000_public_directory_invoker_hardening.sql` (forward-only; deterministic under clean reset).

### Public columns (unchanged)
Org: `id, name, slug, org_type, is_verified, primary_locale, locality_id, logo_media_id` (active + verified + not-deleted). Profile: `id, display_name, headline, bio, avatar_media_id, locality_id, languages` (listed + professional + active + not-deleted).

### Tests / validation
New `supabase/tests/17_public_directory_hardening_test.sql` (+29): both views are `security_invoker` (not definer), backing readers are `security definer` with pinned search_path in `app`, `PUBLIC` cannot execute them, directory grants are SELECT-only (no TRUNCATE/REFERENCES/TRIGGER), anon still cannot read base tables, and anon discovery still returns the right rows. pgTAP **337 → 366**. Two clean reset→lint→test cycles (lint clean), all three two-session concurrency scripts pass, frontend (typecheck/lint/92 tests/build) + backend (ruff/10 pytest) green. Advisor rule-0010 catalog query returns **0 flagged**.

### Advisor verification note
`supabase db lint` runs `plpgsql_check`, not the Security Advisor rules; the Studio Advisor UI was not exercised headlessly. Verified instead via the exact rule-0010 catalog query (0 rows) and per-object `reloptions` (both `security_invoker=true`) after a clean reset. A maintainer can confirm visually in Studio.

### Commits
`security: harden public directory read boundaries` · `test: prove public directory visibility and privilege isolation` · `docs: record public directory Advisor hardening`

---

## Session — Phase 2: Sprint 4.1 (Independent Frontend, Auth & UX Review)

**Date:** 2026-08-04 · **Branch:** `feature/b2b-sales-ui` (PR #6, unmerged) · **Base:** `main` @ `f9596a3`

### Objective
Independently review the committed Sprint 4 UI (not the prior completion report) and harden it: auth/registration boundary, nested forms, org/branch context consistency, branch-selection honesty, silent data loss, search injection, route-level error states, SSR cookie/cache accuracy, design-system/Arabic/accessibility, and responsive coverage.

### Confirmed findings & fixes (no schema change; 337 pgTAP unchanged; frontend tests 51 → 92)
1. **Nested `<form>`** at the OTP verify step → rewrote as sibling forms + `type="button"` change-email reset (refocuses email) + Resend-with-cooldown; DOM test asserts no `form form`.
2. **Sign In implicitly registered** unknown emails (`shouldCreateUser: true`) → `false`; unknown-identity rejection returns the same "code sent" result (no enumeration, no implicit sign-up). Tests prove the boundary.
3. **Cockpit widgets ignored active org/branch** → `myOpenLeads/overdueFollowUps/followUpsDueToday/recentActivities/stageCounts` now take `(orgId, branchId?)`; query tests cover org isolation + branch narrowing; `stageCounts` tallies the RLS-scoped base table so branch narrows honestly.
4. **Dishonest branch selector** → `resolveActiveOrg`/`resolveActiveBranch` pure resolvers (single→auto-select, in-scope-cookie-only, "All / All my branches" labels); single branch renders read-only. Pure-function tests (one/many/forged/removed).
5. **Silent lead-intent loss** (swallowed `try/catch`) → removed the field; intent is a real note from Lead details; test asserts no activity write on create.
6. **Customer search** raw-interpolated into `.or()` → `sanitizeSearchTerm` whitelist + metacharacter matrix test (incl. Arabic/phone).
7. **No route-level error/not-found** → `b2b/error.tsx` (self-contained bilingual, retry, no PII/raw-DB logging) + `b2b/not-found.tsx`.
8. **Inaccurate SSR cookie docs** (claimed HttpOnly) → corrected (shared, non-HttpOnly, per-request client, force-dynamic, no token logging).
9. **Awkward Arabic** (`تحديد كمكسوبة`) → `رابحة/كرابحة`.

### Validation
Frontend typecheck/lint/**92 tests**/build ✓ · backend ruff + 10 pytest ✓ · Supabase `db reset` + lint + **337 pgTAP** + all three two-session race scripts ✓ · 824 doc links/0 broken · workflow-YAML/secret/tracked-artifact/`.pen` audits clean.

### Not done this session
- **Live-browser responsive re-validation** — the Chrome automation extension was disconnected (after `/login`). Verified server-rendered structure via HTTP (Arabic `dir="rtl"`, single sign-in form, responsive classes, no inline hex) and the no-nested-form invariant via a real-DOM test; a maintainer should confirm the four breakpoints × light/dark × ar/en visually. No schema, `.pen`, or `main` changes.

### Commits
`fix: correct Email OTP form and pilot sign-in boundaries` · `fix: enforce organization and branch context across the sales UI` · `fix: remove silent lead-intent loss and harden customer search` · `feat: add localized route error and not-found states` · `test: expand frontend auth, context, and query coverage` · `docs: record the independent Sprint 4.1 review`

---

## Session — Phase 2: Sprint 4 (Authenticated B2B Sales Vertical Slice — first product UI)
**Date/time:** 2026-08-04
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/b2b-sales-ui` (cut from `main` @ `f9596a3`, PR #5 merged; **not merged**)

### Objective
Ship the first usable end-to-end B2B Sales UI wired to the **real** Sprint-3 Supabase schema, RLS, RPCs, and server-only helpers (ADR-0008) — no mock data in core flows. Arabic-first (RTL), English switch, light/dark, responsive. Auth stays passwordless (Email OTP); authorization stays in the database.

### What shipped
- **Auth:** passwordless **Email-OTP** (`@supabase/ssr` cookie session) — `/auth/sign-in` (email → 6-digit code), `middleware.ts` refreshes the session and guards `/b2b/*` (redirect with `?next=`, open-redirect-guarded), sign-out. No passwords/SMS/WhatsApp.
- **Shell + context:** top bar (brand, org/branch selectors, language/theme, account), sprint-only nav (Home/Customers/Leads/Follow-ups) with a mobile bottom bar; org/branch context **derived from real memberships/capabilities/branch-access** (no role switcher; cookie is a preference only, RLS re-checks).
- **Routes (9):** `/b2b` cockpit (my open leads, leads-by-stage, overdue + due-today follow-ups, recent activity, quick actions); customers list/new/detail; leads list + **pipeline (kanban)**/new/detail (stage/won/lost/reopen/archive, assign/reassign, timeline note/call/meeting, inline follow-ups, **optimistic `version` concurrency** with a conflict-refresh); follow-ups (overdue/due-today/upcoming/completed + complete/reopen/cancel).
- **Data access:** Server Components read via a caller-scoped client (RLS-scoped); Server Actions wrap the `server-only` sales helpers; RPC errors map to translation **keys** (never raw DB text); dashboard uses the `security_invoker` views. No service-role in browser code.
- **i18n/theme:** custom cookie-based Arabic-first i18n (ar/en catalogs, key-parity-tested, `<html dir>` server-set) — locale not in the URL, preserving the flat routes; cookie light/dark via `.dark` on `<html>` (no flash), consuming design-system tokens.

### Dependencies added (justified)
`@supabase/ssr` (official cookie-session auth SDK — hard to get right; auth SDKs are on the AGENTS.md allow-list). Dev-only: `@testing-library/react`/`dom`/`jest-dom` + `happy-dom` for component tests.

### Bugs found & fixed during live validation
- **Org duplication / wrong capabilities:** `loadWorkspaceContext` queried `memberships` without a `user_id` filter; a manager sees other members' rows via RLS, so the org list duplicated and capability resolution could pick another member's row. Now scoped to `auth.getUser().id`.
- **Ambiguous embed (PGRST201):** `listOrgMembers` embedded `users` while `memberships` has two FKs to `users` (`user_id`, `invited_by`). Disambiguated to `users!memberships_user_id_fkey`.
- **Local auth "Database error finding user":** seeded `auth.users` rows had NULL GoTrue token columns (first sprint to use Auth). Normalized to `''` in `seed.sql` (auth-only; pgTAP stays 337/337).

### Local test setup (product owner)
Manual **demo seed** (`supabase/demo-seed.sql`, NOT part of `db reset` so the Phase-1 snapshot tests stay green): grants sales caps to the seeded members and adds 3 customers / 4 leads / 2 activities / 3 follow-ups. Sign in with `a-owner@example.test` (org manager) or `a-cairo@example.test` (Cairo branch-limited salesperson); read the 6-digit code from **Mailpit** (`:54324`). A local `magic_link.html` template shows `{{ .Token }}`. Full steps + identities in `docs/frontend/sprint-4-b2b-sales-ui.md`.

### Validation
Frontend typecheck · lint · **51 tests** (i18n parity, error-mapping, capability gates, auth + sales-forms actions, sign-in + customers-table component tests) · production build — all GREEN. Supabase `db reset`/lint/`test db` → **337/337** (unchanged; UI touches no schema). Backend unchanged. **Live browser validation:** real Email-OTP sign-in → Arabic RTL cockpit with RLS-scoped demo data (manager); English + dark leads pipeline; middleware redirect (307) for the unauthenticated `/b2b`; Arabic error state on a failed send. Repo: doc links, `git diff --check`, secret scan, `.pen` audit.

### `.pen` integrity
No Pencil tool invoked; no `.pen` edited; `.pen` files gitignored, none tracked, none in the branch diff.

### Remaining / deferred
WhatsApp OTP; notifications/reminders; products/inventory/RFQ/quotes/projects/ads/payments/OCR/AI/native mobile; bulk import/export UI; advanced team-permission UI. Session-refresh relies on middleware `getUser()` (adequate for the slice).

### Commits created (this sprint)
1. `feat: add passwordless auth and protected B2B shell`
2. `feat: add customer list, create, and detail flows`
3. `feat: add lead pipeline, create, and detail flows`
4. `feat: add activities and follow-up flows`
5. `test: cover the authenticated B2B sales vertical slice`
6. `docs: record Sprint 4 frontend implementation`

### Remaining (next)
Open PR `feature/b2b-sales-ui → main`; require `frontend`/`backend`/`docs`/`supabase-rls`. Do not merge from this task.

---

## Session — Phase 2: Sprint 3.1 (Independent B2B Sales Security & Correctness Review)
**Date/time:** 2026-08-03
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/b2b-sales-workflow` (continued; **not merged** — PR #5)

### Objective
Independently review the committed Sprint 3 sales implementation against the live catalog and real behavior (not the prior completion report): tenant/branch isolation, capability boundaries, direct-DML boundaries, the customer/phone model, lead lifecycle + concurrency, activities/follow-ups, dashboard read-models, the server-only helper, and test quality.

### Independently verified (no defect)
- **Direct-DML boundary:** live catalog shows `anon` = no privilege; `authenticated`/`service_role` = SELECT only on `customers`/`leads`/`sales_activities`/`follow_up_tasks`; no column INSERT/UPDATE/DELETE grants; no TRUNCATE/REFERENCES/TRIGGER; RLS enabled on all four; only SELECT policies exist (writes are RPC-only).
- **Functions:** all 13 sales RPCs are postgres-owned, `security definer`, `search_path=""`, execute = `authenticated` only (PUBLIC/anon/`service_role` = none). Helpers pinned likewise; `normalize_phone` is INVOKER+immutable.
- **Structural tenancy:** every child link (`branch`/`customer`/`assignee`/`lead`) is a composite FK `(organization_id, child) → parent(organization_id, id)` — cross-tenant linkage impossible by construction. Empirically re-confirmed cross-tenant read = 0 and cross-tenant customer link on `create_lead` = `23503`.
- **Capabilities:** no sales RPC grants capabilities (no self-escalation path); assignment requires `sales.assign`/`sales.manage`; branch-compatible assignment blocks cross-branch escalation; inactive membership → denied; org-wide (null-branch) create requires `sales.manage`.
- **Phone normalization:** deterministic; Egyptian local/international/`00`/country-code forms all collapse to one `+20…` E.164 (correct dedup); empty/garbage → NULL (no false dedup).

### Findings

- **F1 (correctness, non-blocking — FIXED).** The RLS assignment-visibility subquery used `m.organization_id = organization_id`; the unqualified `organization_id` resolves to the subquery's `memberships` table, making the org predicate a **tautology** (dead code) in all four `*_select_scope` policies. Not exploitable — each policy is gated by `app.is_org_member(organization_id)` and membership ids are org-unique, so no cross-tenant/cross-branch leak occurs (re-proven empirically) — but the org-filter was a no-op relying on a second mechanism. **Fixed** by correlating to the row's org (`customers.organization_id`, `leads.organization_id`, `sales_activities.organization_id`, `follow_up_tasks.organization_id`). All 337 assertions still pass.
- **F2 (test coverage — ADDED).** Optimistic-version pgTAP alone proves the version comparison but not that `transition_lead`'s `FOR UPDATE` **serializes** genuinely concurrent transitions. Added a real two-session script `lead_transition_concurrency_test.sh` (wired into `supabase-rls`): T1 holds the row lock via the RPC's internal `UPDATE` then sleeps; T2's concurrent transition **blocks ≥2 s**, re-reads the committed version, and is rejected with `40001` — final state is only T1's change (no lost update). Self-contained (sets up its own active actor) so it is order-independent of the other concurrency scripts. Observed second-session waits: 2.80 s / 2.73 s across the two clean cycles.
- **F3 (data quality, non-blocking — documented).** `normalize_phone` on an extension-bearing / non-standard-length number (e.g. `0111-222-3333 x99`) yields a non-E.164 `+0111…` string. Deterministic, so intra-org dedup stays consistent and no isolation is affected; it is a documented pragmatic-MVP limitation, not a defect. A full libphonenumber normalizer remains deferred.

### Test-quality note
The sales pgTAP files use `reset role` (postgres) **only** for fixture setup (granting caps in-transaction, building temp-table id registries, reading `audit_log` counts) — never to make an unsafe production path look safe. Every security assertion (`throws_ok` on `42501`/`23503`/`23505`/`22023`/`40001`, cross-tenant counts, append-only denial) runs under the real `anon`/`authenticated`/`service_role` roles.

### Validation
Two clean cycles: `db reset` → `db lint public,app` (clean) → `supabase test db` (**337/337**) → all three concurrency scripts PASS (last-owner, approval, lead-transition). Frontend typecheck/lint/**12 tests**/build GREEN. Backend unchanged; `backend` check is **green on CI (Linux)** — the local Windows `cryptography` `_rust` DLL block is environmental. Repo: 822 doc links / 0 broken; `git diff --check` clean; YAML valid; no secrets/artifacts.

### `.pen` integrity (accurate)
No Pencil tool invoked; no `.pen` edited by this review; `.pen` files are gitignored, none tracked, none in the branch diff. Current on-disk `design.pen` SHA-256 = `965DB8D0434C0305E2C12C5E56DDB7F8629C0048B931E3C98648477C0B18D6EB`, **unchanged during this review** but **different from the Sprint 2.1 baseline `F1756CD3…`** — an external editor autosave that predates this task; not attributable to this review. Integrity is **not** claimed against the old baseline.

### Commits created (this review)
1. `fix: correlate sales RLS assignment-visibility to the row's organization`
2. `test: prove lead-transition serialization with a real two-session race`
3. `docs: record the independent Sprint 3.1 sales review`

### Remaining
PR #5 updates automatically; require `frontend`/`backend`/`docs`/`supabase-rls`; do not merge from this task.

---

## Session — Phase 2: Sprint 3 (B2B Sales Domain Foundation)
**Date/time:** 2026-08-03
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/b2b-sales-workflow` (cut from `main` @ `54792a4`, PR #4 merged; **not merged**)

### Objective
Build the secure B2B sales operating foundation (the Sales beachhead) on the Phase 1 identity/tenancy spine: tenant-owned customers, leads, sales activities, and follow-up tasks with scope-based RLS, constrained auditable write paths, and dashboard read-models. No orders/quotes/RFQ/products/inventory/projects/payments/OCR/WhatsApp/AI; no UI screens.

### Pre-implementation review (key decisions → ADR-0008)
Reviewed the existing spec rather than implementing it blindly. The spec's pipeline unit is `Opportunity` (stages incl. `matching`/`quoted`); Sprint 3 implements **`leads`** with in-scope stages only (`new→contacted→qualified→proposal_pending→decision_pending`) — the Match/RFQ/Quote-dependent stages stay deferred. Reconciled `leads`/`customers` as the concrete MVP entities; the richer Opportunity/Need/Match chain remains spec. Deliberate decisions: minimal caps `sales.read/write/assign/manage`; **no** platform cross-tenant read on customer PII (Customer Data Never Leaves the Platform); composite-FK structural tenant safety; denormalized `branch_id` on activities/follow-ups for scope-consistent RLS; phone normalization for intra-org dedup.

### Migrations added (schema source of truth)
- `20260805090001_sales_customers_leads.sql` — enums (`customer_type`, `customer_status`, `sales_source`, `sales_priority`, `lead_status`, `lead_stage`); `customers` + `leads`; capability-catalog + audit-action-allow-list extensions; `unique (organization_id, id)` on `branches`/`memberships` for composite FKs; `app.normalize_phone`/`can_manage_sales`/`membership_can_access_branch`; scope RLS; SELECT-only grants.
- `20260805090002_sales_activities_followups.sql` — enums (`sales_activity_type`, `follow_up_status`); append-only `sales_activities`; `follow_up_tasks`; scope RLS; SELECT-only grants.
- `20260805090003_sales_write_paths.sql` — `app.active_membership_id`/`can_act_on_follow_up`; 13 `security definer` workflow RPCs (create/update customer; create/update-details/assign/transition lead; add activity; create/update/complete/reopen/cancel/reassign follow-up); execute granted to `authenticated` only; 5 `security_invoker` dashboard views.

### Security model (reuses ADR-0007 pattern)
Base tables SELECT-only for `authenticated`/`service_role`; `anon` none; no write policies/grants — every mutation is a `public` `security definer` RPC (`search_path=''`) deriving the caller from `auth.uid()`, resolving active membership, enforcing org + branch scope + capability, rejecting cross-tenant ids, and emitting audit in the same transaction. Cross-tenant linkage is structurally impossible (composite FKs). Lead transitions are optimistic-locked (`version` + `FOR UPDATE`; stale → `40001`). Direct DML cannot bypass lifecycle/assignment/tenant/audit invariants.

### Tests / validation
New pgTAP `15_sales_customers_leads` (49) + `16_sales_activities_followups` (34); all existing **254** preserved → suite **337/337 PASS** across **two clean `db reset` cycles** (reset → `db lint public,app` clean → `test db`). Sales caps are granted in-transaction inside the sales tests (the shared seed and Phase-1 snapshot assertions are unchanged). Proven: tenant ownership, cross-tenant read/link denial, branch isolation, revoked-member denial, duplicate detection (same phone across tenants allowed), assignment rules, optimistic-concurrency rejection, won/lost/reopen audit, append-only tenant-private activities with unspoofable actors, follow-up lifecycle, scoped overdue/due-today read-models, and the direct-DML write boundary. Frontend: types regenerated; `server-only` `sales.ts` helper + 5 unit tests; typecheck/lint/**12 tests**/build GREEN. Optimistic concurrency is deterministic (expected-version), so no shell race script was needed.

### Backend note
No backend change (sales write paths are Next.js server actions, ADR-0001). `uv sync --frozen` + `ruff` pass; local `pytest` was blocked by a Windows Application Control policy denying the `cryptography` `_rust` DLL — an environment issue, not a code regression (backend unchanged; CI `backend` runs on Linux).

### `.pen` integrity
No Pencil tool was invoked and no `.pen` file was edited by this task; `.pen` files are gitignored and absent from the branch/PR. (Observed: the on-disk `design.pen` SHA differs from the Sprint 2.1 baseline with an mtime around session start — an external editor autosave outside this task's scope; not attributable to any action here.)

### Remaining technical debt
Sales UI (05C); RFQ/quotes/projects link from `leads`; notifications/reminders on `follow_up_tasks` (schema is reminder-ready); Excel import/export execution (schema is import-ready); org-customizable pipeline stages; platform governance path over sales data; scheduled overdue materialization; multi-contact-point table if needed.

### Rollback notes
Additive and branch-confined. The three sales migrations and the capability/audit-allow-list extensions can be reverted together (the `unique (organization_id, id)` additions on `branches`/`memberships` are harmless if retained). `main` is untouched.

### Commits created (this sprint)
1. `db: add tenant-scoped customer and lead schema`
2. `db: add sales activity and follow-up tables`
3. `db: add trusted sales workflow RPCs and read models`
4. `test: cover sales tenant isolation and lifecycle rules`
5. `feat: add server-only B2B sales workflow helpers`
6. `docs: record Sprint 3 B2B sales foundation`

### Remaining (next)
Open PR `feature/b2b-sales-workflow → main`; require `frontend`/`backend`/`docs`/`supabase-rls`; do not merge from this task. Recommend an independent security review of the sales tenancy/visibility model before merge.

---

## Session — Phase 1: Sprint 2.1 (Independent Trusted Write-Path Security Review)
**Date/time:** 2026-08-03
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/account-upgrade-verification` (continued; **not merged** — PR #4)

### Objective
Independently review the committed Sprint 2 write paths against the live catalog and real behavior (not the prior completion report), close any merge-blocking bypass, and prove the final state with clean resets and real two-session concurrency tests. No new feature; no `.pen` edit; nothing pushed to `main`.

### Original bypasses discovered (confirmed empirically, then fixed)
1. **Direct `service_role` privileged-identity bypass** — `service_role` held full DML on the identity/verification tables (a Sprint 1 "trusted-writer" grant), so `update public.users set primary_account_type=…` (and verification/audit writes) succeeded with **no** verification, approval, `applied_at`, listing check, concurrency lock, or audit — bypassing the entire account-upgrade workflow.
2. **Direct membership/capability/branch bypass** — `authenticated` and `service_role` could DML `memberships`/`membership_capabilities`/`membership_branch_access` directly, bypassing no-escalation, last-owner, lifecycle, tenant-match, and audit.
3. **Last-owner race** — protection locked only the changing membership/capability rows, so two transactions removing *different* owners could each pass its check and leave zero owners.
4. **Stale/concurrent verification decisions** — reviewer ownership was not sticky and only sequential behavior was tested; terminal decisions were not provably immutable.
5. **Unbounded decision reason** — reject/changes-requested reasons were unbounded and not preserved in audit across a resubmission.

### Exact fixes (migration `20260804090001_write_path_security_hardening.sql`)
- **Direct-DML boundary (D17).** `revoke insert,update,delete` from `service_role` on the ten reviewed tables and from `authenticated` on `memberships`/`membership_capabilities`/`membership_branch_access`/`branches`/`contacts`; dropped obsolete membership/branch write policies. Re-granted the minimum: `authenticated` self-service columns; the single non-privileged `users.locale` UPDATE for `authenticated` **and** `service_role` (asserted by test 14 as service_role's only column write — documented, not accidental). `anon` retains no privilege on any reviewed table.
- **Verification lifecycle hardening (D18).** `app.guard_verification_update` trigger makes subject/type/target/submission metadata and terminal/applied rows immutable; reviewer assignment is sticky; only the assigned reviewer may decide/confirm; listing eligibility changes only during approval. `request_account_upgrade` resubmits a `needs_more_info` target, clears the prior claim/reason, emits audit, and requires a fresh `review_start`. `apply_account_upgrade` gates on unexpired + approved + professional **user** subject, takes the target from the immutable row, and is idempotent (`applied_at`). Reasons bounded to 1–2000 chars, trimmed, and preserved in audit metadata.
- **Membership/capability hardening (D19).** The seven membership/branch RPCs are mandatory; each rechecks caller authority **after** taking the org lock, rejects invalid/duplicate capability keys, enforces no-escalation + last-owner + tenant match (a structural `enforce_membership_branch_tenant` trigger), rejects inactive membership/branch, and audits only real changes.
- **Stable-lock design.** Every protected membership/capability mutation `SELECT … FOR UPDATE`s the stable `organizations` row before rechecking authority/status and mutating the owner set; verification decisions/apply lock the `verifications` row. Two transactions can no longer each remove a different last owner.
- **Audit rollback.** `app.record_audit_event` stays internal-only (no role can execute; no direct `audit_log` INSERT for any app role); every allowed sensitive path emits its audit row **inside** the same transaction, so an audit failure rolls the business change back.

### Verified final state (live catalog + empirical)
- **Table privileges:** `anon` = none; `authenticated` = SELECT (+ self-service columns, + `contacts` delete); `service_role` = SELECT only, **plus `users.locale` UPDATE and nothing else**. No `TRUNCATE`/`REFERENCES`/`TRIGGER` for any app role. RLS enabled on all 12 tables.
- **Empirical service-role DML:** `update primary_account_type` / `update public_profile_status` / `insert audit_log` / `insert platform_role_grants` / `insert membership_capabilities` / `execute apply_account_upgrade` → **all denied**; `update users.locale` → allowed (the one grant).
- **Functions:** 14 `public` workflow RPCs — postgres-owned, `security definer`, `search_path=""`, volatile, **execute = `authenticated` only** (PUBLIC/anon/`service_role` = none), so `service_role` cannot invoke a caller-attributed workflow. Internal `app.record_audit_event`/`assert_not_last_owner` = executable by no role. App roles are not members of `postgres` and are not superusers → postgres ownership cannot be assumed. (`app.set_updated_at` is a Sprint 1 SECURITY INVOKER trigger without a pinned `search_path`; benign — INVOKER, references only `pg_catalog.now()` — noted, not changed.)

### Concurrency proof (real two-session `docker exec` scripts, in CI)
- `last_owner_concurrency_test.sh`: T1 holds the org row lock and revokes owner A; T2's revoke of owner B **blocks ≥2 s**, rechecks committed state, fails with `cannot remove the last active org.manage owner`, and exactly **one** active `org.manage` owner remains. Observed second-session waits: **2795 ms** and **2738 ms** across the two final cycles.
- `account_approval_concurrency_test.sh`: two conflicting listing flags through the same assigned reviewer serialize on the verification row; the second call is an idempotent no-op — final `approved | grants_public_listing=t | reviewer preserved | one `verification.approved` audit row`. Observed second-session waits: **2700 ms** and **2708 ms**.

### Tests / validation
- pgTAP reconciled to the authoritative **254** assertions across 14 files (suite 14 grew 83→85 for the bounded-reason + resubmission-audit fixes; earlier records of 246/252 were an intermediate run and the pre-fix plan sum, now superseded). **Two fully completed clean cycles** — `db reset` → `db lint --schema public,app` (no findings) → `supabase test db` (**254/254 PASS**) → both concurrency scripts (PASS) — plus a third confirming reset of the exact committed tree (254/254). An early Sprint 2.1 reset had timed out during container restart (246 assertions at that point); the required clean cycles now complete normally.
- Frontend: frozen install · typecheck · lint · **7 tests** · production build — GREEN. `account-upgrade.ts`/`membership.ts` import `server-only` (pinned `server-only@0.0.1`), take a caller-scoped client (no service-role client), reject malformed RPC UUID results, propagate errors, and hold no authorization logic. No client component imports them.
- Backend: `uv sync --frozen` · ruff (clean) · **pytest 10** — GREEN. No backend write path added (ADR-0001).
- Repo: `check_doc_links.py` → 805 links, 0 broken; `git diff --check` clean; no secrets/temp/test-output/Docker artifacts; workflow YAML valid; `supabase-rls` runs reset/lint/pgTAP + both races + repeat.

### `.pen` integrity
`UI-UX/design.pen` SHA-256 unchanged: `F1756CD38005F42C7A37EFE6E8ADB5FF4D92414F71D99AAF07B072C1168B7402`. No `.pen` file modified.

### Remaining technical debt
Platform-role grant/revoke remains a reviewed-migration/DBA owner transaction (constrained attributed RPC deferred — do **not** restore table DML); verification `expires_at` enforced at apply time but no scheduler materializes `expired`; verification document storage + OCR (placeholder table only); org-subject verification review UX; subscription/package gate before `apply_account_upgrade`; org-visible audit scope; JWT custom-claim optimization for RLS helpers; live backend RLS integration test; repo-wide default-privileges lint. `app.set_updated_at` pinned-`search_path` tidy-up (benign).

### Rollback notes
All Sprint 2.1 changes are additive and confined to this branch. Reverting migration `20260804090001` (and the two commits below) restores the Sprint 2 (pre-review) grants and behavior; no data migration is required — the reviewed tables carry no privileged rows written by the removed direct paths, and the RPCs are unchanged by rollback except for the reason bounds. `main` is untouched; PR #4 is the only integration path.

### Commits created (this review; prior Sprint 2 commits not squashed)
- `8e782e3` security: enforce constrained Phase 1 write boundaries (migration hardening: revokes, RPC-only, verification immutability, org-row locking)
- `abea371` test: gate adversarial and concurrent write paths (suite 14 + both concurrency scripts + CI wiring)
- `354cddd` security: harden trusted server action boundaries (`server-only`, caller-scoped clients, UUID guards)
- `7168a3f` security: bound verification decision reasons and document the service-role locale grant
- `0761f5f` test: assert bounded decision reasons and resubmission audit preservation
- `docs: record the independent Sprint 2.1 security review` (this entry + ADR-0007 D17–D20, DECISION_LOG, review §9, specs 02/03/06/07/10/11/12, TECHNICAL_DEBT, DOCUMENTATION_STATUS, RUNTIME_STATE)

### Remaining (next)
Await explicit merge authorization on PR #4 (do not merge from this task); require `frontend`/`backend`/`docs`/`supabase-rls` green. Do not begin another sprint from this review.

---

## Session — Phase 1: Sprint 2 (Account Upgrade, Verification & Membership Write Paths)
**Date/time:** 2026-08-03
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/account-upgrade-verification` (cut from merged `main` @ `a3d7526`; not merged)

### Objective
Implement the trusted write paths on top of the validated Sprint 1 identity/RLS foundation: account upgrade, professional verification, membership lifecycle, branch assignment, and constrained audit emission. No UI/OTP/products/sales; server-controlled fields stay server-controlled.

### Migrations added
- `20260803090001_verification_and_upgrade.sql` — `verification_subject`/`verification_type`/`verification_status` enums; `verifications` (+ minimal `verification_documents`); internal `app.record_audit_event()` (Sprint 1.1 H2 deferral resolved); widened audit action allow-list; account-upgrade RPCs: `request_account_upgrade` (self-service), `review_start`/`review_request_changes`/`review_reject`/`review_approve`, `apply_account_upgrade`, `set_profile_hidden`; RLS (RPC-only writes) + grants.
- `20260803090002_membership_branch_write_paths.sql` — `membership_invite`/`activate`/`set_capabilities`/`suspend`/`revoke` (+ `app.assert_not_last_owner`); `branch_assign`/`unassign`.

### Design (ADR-0007 §Amendments — Sprint 2, D12–D16)
Workflow split so submission ≠ approval; all state changes are `security definer` RPCs (`search_path=''`, schema-qualified) deriving authority from `auth.uid()` (no spoofable params). `apply_account_upgrade` is the only path that changes `primary_account_type`/`public_profile_status` (idempotent via `applied_at`+`FOR UPDATE`). Verification decisions platform-only (`app.is_platform`), no self-approval. Membership: no-escalation (grant only held caps) + last-owner protection (row-locked). Branch: cross-tenant impossible. `record_audit_event` internal-only, actor = `auth.uid()`. RPC placement in `public` (PostgREST-exposed) with internal gating.

### Data-access helpers
Frontend server-action wrappers only: `server/actions/account-upgrade.ts` + `membership.ts` (thin `.rpc()` calls over the caller-scoped server client; no privileged logic; no service-role). No backend helper — these are Next.js write paths, not the FastAPI AI service (ADR-0001). Regenerated `database.types.ts`.

### Tests / validation
pgTAP **112 → 169** (new `11_account_upgrade`, `12_membership_write_paths`, `13_audit_emission`). Two clean `db reset` + `test db` cycles → **169/169 PASS**; `db lint --schema public,app` clean. Catalog audit: 16 functions `security definer`+`search_path=""`; internal writers not client-executable; `verifications` SELECT-only for clients. Frontend typecheck/lint/test(6)/build GREEN; backend ruff + pytest(10). **No `.pen` modified.**

### Docs
ADR-0007 (Sprint 2 amendments D12–D16), DECISION_LOG, phase1 review §8, domain model §C, specs 03/06/10/11/12, TECHNICAL_DEBT (record_audit_event / account-upgrade / last-owner resolved), DOCUMENTATION_STATUS, RUNTIME_STATE, this log.

### Remaining (Sprint 3+)
Verification document storage upload + OCR (placeholder table only); org-subject verification UX; subscription/package gate before `apply_account_upgrade`; notification/Realtime fan-out; transactional outbox.

---

## Session — Phase 1: Sprint 1.2 (Account-Type & Public-Profile Authorization Fix)
**Date/time:** 2026-08-02
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/identity-multitenancy` (continued; not merged)

### Objective
Narrow merge-blocking correction to the identity model: make `primary_account_type` and public-profile eligibility server-controlled. No new feature; no auth UI; no upgrade workflow build.

### Vulnerability (confirmed empirically, then fixed)
The committed migration granted `authenticated` a column UPDATE on `users.primary_account_type`, and `profile_public_directory` treated any `primary_account_type <> 'end_consumer'` as public. Verified: the seeded consumer ran `update users set primary_account_type='engineer'` (succeeded) and then appeared in the public directory — bypassing the upgrade workflow, verification, and future subscription gates.

### Fix
- **`primary_account_type` server-controlled:** removed from the `authenticated` update grant (only `locale` self-editable now); `is_verified`/`status` were already withheld. `service_role` keeps full `users` DML for the future upgrade/admin RPC. No client write path exists (verified: none in `frontend/`/`backend/` app code).
- **Public eligibility field:** added `profiles.public_profile_status` enum (`hidden` default / `listed`), **not** in the `authenticated` update grant (server-controlled). `profile_public_directory` now requires `public_profile_status='listed'` AND professional account type AND active AND not deleted.
- **Six concepts kept distinct** (ADR-0007 D10/D11): identity · account type (server-controlled) · membership · platform role · professional verification (future `Verification` entity, drives `listed`) · public visibility (`public_profile_status`). `users.is_verified` (identity) not reused.
- Seed lists the two org owners (trusted path) and leaves the sales staff `hidden` as a negative fixture.

### Catalog verification
`role_column_grants`: `authenticated` UPDATE on `users` = `locale` only; on `profiles` = display columns only (no `public_profile_status`). `service_role` retains `users` UPDATE. Empirical consumer self-promote → **denied (42501)**.

### Tests / validation
New `10_account_type_eligibility` (12 assertions: self-promote denied, self-verify denied, self-list denied, locale still editable, hidden professional invisible, listed professional visible, service_role transition works); expanded `08` (listed-only discovery, hidden-professional negative, suspended-user exclusion). pgTAP **98 → 112**; two clean `db reset` + `test db` cycles → **112/112 PASS**; `db lint` clean. Frontend typecheck/lint/test(3)/build GREEN (types regenerated with `public_profile_status`); backend ruff + **pytest 10**. CI: existing `supabase-rls` runs the expanded suite (no duplicate workflow). **No `.pen` modified.**

### Docs
ADR-0007 Sprint 1.2 amendments (D10/D11); DECISION_LOG; phase1 review §7; domain model (User/Profile), 03/06/11/12 specs; TECHNICAL_DEBT (account-upgrade write path); DOCUMENTATION_STATUS; RUNTIME_STATE; this log.

### Remaining (Sprint 2)
Transactional, auditable account-upgrade write path (account-type transition + set `listed` on approval) driven by the professional `Verification` feature.

---

## Session — Phase 1: Sprint 1.1 (Independent Identity & RLS Security Review)
**Date/time:** 2026-08-02
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/identity-multitenancy` (continued; not merged)

### Objective
Independent security/correctness/schema audit of the unmerged Sprint 1 migrations, grants, policies, functions, triggers, clients, tests, and seeds — fixing findings in the still-unmerged migration set (no history rewrite). No new product feature.

### Two CRITICAL findings (fixed + verified)
- **CRIT-1 (data destruction):** Supabase's default privileges grant `anon`/`authenticated` **`TRUNCATE`** (+ REFERENCES/TRIGGER/MAINTAIN) on every new table; `TRUNCATE` bypasses RLS **and** the row-level immutability trigger, so a client could wipe any table incl. `audit_log`. Confirmed empirically (`anon TRUNCATE audit_log` → succeeded). Fixed: every migration now `revoke all … from anon, authenticated, service_role` then grants back only intended access. Re-verified: `anon TRUNCATE` → denied (42501).
- **CRIT-2 (broken trusted path):** `service_role` had **no DML** on the tables (this CLI version doesn't auto-grant it), so audit inserts / worker outputs would fail in production; local tests passed only as `postgres`. Confirmed (`service_role INSERT audit_log` → denied). Fixed: explicit `service_role` grants (`audit_log`: select+insert; others: full DML, never truncate). Re-verified: `service_role INSERT` → ok.

### Other findings fixed
- **B1** public discovery exposed whole tenant rows → curated `organization_public_directory` / `profile_public_directory` views (approved columns only); base tables private.
- **B2** all-column insert allowed self-verification → column-scoped inserts (status/is_verified/accepted_at withheld → safe defaults).
- **B3** `memberships.branch_id` silently granted access → renamed `primary_branch_id` (descriptive); branch authority solely from `membership_branch_access` + org-wide capability.
- **B4** `administrator` removed from `account_type`; platform authority only via `platform_role_grants`.
- **H1** `PUBLIC` execute revoked on all `app.*` helpers. **H2** audit metadata (object, ≤8KB) + subject_type bounds + trigger `search_path`; `record_audit_event()` RPC deferred. **H3** org-slug format CHECK. **H4** `SUPABASE_ANON_KEY` documented in `backend/.env.example`.

### Verified PASS (unchanged)
`handle_new_user` ignores hostile `raw_user_meta_data` (adversarial test: injected account_type/platform role/verification all ignored; locale validated; name truncated). Clients: fresh instance per call, user client uses anon key (asserted), **RLS proven end-to-end via signed-JWT REST round-trip**.

### CI
Added `.github/workflows/supabase-rls.yml` (stable check `supabase-rls`): start → `db reset` → `db lint --schema public,app` → `supabase test db` → repeat → always `stop`. Runs on PRs to `main`.

### Tests / validation
pgTAP **58 → 98** (added `08_public_discovery`, `09_privilege_hardening`; expanded `05`, `07`). Two clean `db reset` + `test db` cycles → **98/98 PASS**; `db lint` clean. Backend `ruff` clean + **pytest 10 passed**. Frontend typecheck/lint/test(3)/build GREEN; DB types regenerated. Catalog inspection (pg_class/pg_policy/role_table_grants/routine_privileges/pg_proc) confirms RLS on all tables, PUBLIC execute absent, definer search_path pinned. **No `.pen` modified.**

### Docs
ADR-0007 amendments (+ platform-admin provisioning procedure), DECISION_LOG, phase1 review §6, specs 03/06 banners + grant convention, TECHNICAL_DEBT, DOCUMENTATION_STATUS, RUNTIME_STATE, this log.

### Remaining (Sprint 2 / debt)
`record_audit_event()` RPC + automated audit emission; membership write-path invariants (last-owner, invitation flow, no-escalation); org-orphaning; live RLS backend integration test; repo-wide default-privilege CI check.

---

## Session — Phase 1: Identity & Multi-Tenancy (Sprint 1 — Tenant Isolation Foundation)
**Date/time:** 2026-08-02
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `feature/identity-multitenancy` (created from merged `main` @ `64e68d6`, tagged `v0.1.0-foundation`)

### Objectives
Implement the Phase 1 identity & multi-tenancy foundation only: canonical single identity, organizations/branches, memberships/capabilities/branch-access, platform-admin boundary, RLS spine + helpers, append-only audit, seed fixtures, tenant-isolation tests, and minimal tenant-aware data-access foundations. **No other product feature; no `.pen` edit; no direct push to `main`.**

### Repository state verified
- `main` @ `64e68d6` = merged PR #2 (foundation closeout); tag `v0.1.0-foundation` peels to that same commit. Working tree clean; no prior product feature. Cut `feature/identity-multitenancy` from `main`.

### Pre-implementation spec review
- Independent review of the Phase 0.7 spec (docs/technical/02–07, 11, 12) → [`../database/phase1-identity-tenancy-review.md`](../database/phase1-identity-tenancy-review.md). Findings resolved: table name `memberships` (not the charter's descriptive `organization_memberships`); branch access needs a set (added `membership_branch_access`, not a single `branch_id`); helper strategy (`security definer`, avoids RLS recursion); server-side profile bootstrap; platform-admin isolation; `org_type <> end_consumer`. **No blocking product decision.** Genuine architecture choices recorded in **[ADR-0007](../decisions/ADR-0007-identity-and-tenancy-model.md)**.

### Migrations added (schema is the only source of truth — ADR-0002)
- `20260802090001_identity_core.sql` — `app` schema + `set_updated_at`; enums; `users`/`profiles`/`contacts`; `app.handle_new_user()` bootstrap trigger on `auth.users`; identity RLS + column-scoped grants.
- `20260802090002_organizations_tenancy.sql` — `organizations`/`branches`/`memberships`/`membership_capabilities`/`membership_branch_access`/`platform_role_grants`; tenancy helpers `current_org_ids`/`is_org_member`/`has_capability`/`current_branch_ids`/`is_platform`; RLS + grants.
- `20260802090003_audit_foundation.sql` — append-only `audit_log` (immutability trigger; service-role insert; admin-only read).

### Data-access & types
- Frontend: `lib/supabase/server.ts` (caller-scoped client preserving JWT → RLS), typed `client.ts`, `server/queries/tenancy.ts` (org access derived from active memberships). Generated `types/database.types.ts`.
- Backend: `app/database` — `create_user_client` (preserves caller JWT) + `create_service_client` (trusted-path, bypasses RLS); added `supabase_anon_key` to config. New `tests/test_database_clients.py`.

### Seed & tests
- `supabase/seed.sql` — synthetic fixtures (Org A + 2 branches, Org B + 1 branch, 5 users incl. branch-limited member + platform admin). Clearly marked synthetic.
- `supabase/tests/01–07_*.sql` — **58 pgTAP tests**: profile uniqueness/bootstrap, cross-tenant isolation (all verbs), membership lifecycle, branch isolation, unauthorized (anon/non-member), platform-admin boundary, audit immutability.

### Validation
- Supabase: `db reset` (4 migrations + seed) clean; **repeated** (reset → tests → reset → tests); `db lint --schema public,app` → **No schema errors**; `supabase test db` → **58/58 pass** on both resets.
- Frontend **GREEN** (`install --frozen-lockfile`/`typecheck`/`lint`/`test` 3/`build`); Backend **GREEN** (`uv sync --frozen`/`ruff`/`pytest` **8 passed**).
- **No `.pen` modified.** No service-role in client code.

### Docs updated
- `RUNTIME_STATE.md` (Phase 1/Sprint 1 state), this log, `DECISION_LOG.md` (+ADR-0007), `DOCUMENTATION_STATUS.md`, `TECHNICAL_DEBT.md`; new `docs/database/phase1-identity-tenancy-review.md` + `docs/decisions/ADR-0007-…`.

### Known remaining work (Phase 1 follow-ups)
Membership/org **write-path** feature (creation, invites, capability no-escalation, last-owner protection) with authz tests; wire Docker/Supabase RLS CI jobs; JWT custom-claim helper optimization (ADR-0007 D1); org-visible audit scope; org-creation cap; storage buckets when a feature uploads.

---

## Session — Phase 0: Foundation Closeout
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `chore/foundation-closeout` (created from merged `main` @ `68bb0a5`)

> **Supersession note (branch & version):** earlier entries below (Phase 0.8/0.9) reference `feat/identity-multitenancy` and `v0.7.0-foundation`. Those are **superseded**: the canonical branch prefix is `feature/` (so the next branch is **`feature/identity-multitenancy`**), and the first foundation tag is **`v0.1.0-foundation`** (repo `0.1.0`; the Design System stays independently at `1.0.0`). See ADR-0006's 2026-08-01 amendment + `DECISION_LOG.md`. Historical entries are preserved verbatim.

### Objectives
Resolve the remaining foundation-review items before Phase-1 implementation. **Documentation/governance + repo-hygiene only — no product feature/code/migration/table/UI; no `.pen` edit; no direct push to `main`; no premature tag.**

### Repository state verified
- `origin/main` @ `68bb0a5` = merged PR #1 (docs finalization through Phase 0.9); local `main` fast-forwarded to match; created `chore/foundation-closeout` from `main`. Working tree clean at start.

### Documents added
- `backend/.dockerignore` — shrinks the Docker build context (excludes `.venv`/caches/`.env`/tests/`.git`); image rebuild verified.
- `.github/CODEOWNERS` — default `* @hmohamed080` + per-area map; enforcement depends on branch-protection.
- `.github/workflows/ci.yml` — minimum PR-validation CI (`frontend`, `backend`, `docs` jobs; official actions + corepack/pipx only).
- `scripts/check_doc_links.py` — repo-owned internal-markdown-link checker (used by CI + humans).

### Files updated
- **Ignore hygiene:** `.gitignore` (added `.cache/`, `.eslintcache`, `/tmp/exports/`). Audit found **0** tracked dependency/build/secret/`.pen` files — nothing needed untracking.
- **Branch naming:** reconciled to canonical prefixes `feature/bugfix/hotfix/chore/docs/release` (dropped `feat/` as a branch prefix; it stays a commit-message type) in `git-workflow.md`, `ADR-0006` (transparent amendment), `DECISION_LOG.md`, `02_coding_standards.md`, `07_feature_workflow.md`, `ROADMAP.md` (7 branch names), `RUNTIME_STATE.md`.
- **Versioning:** foundation release clarified to `v0.1.0-foundation` (repo `0.1.0`, pre-MVP; phase numbers ≠ release versions; Design System independently `1.0.0`; tag created only on merged `main` after this PR) in `release-strategy.md`, `git-workflow.md`, `github-workflow.md`, `ADR-0006`, `README.md`, `RUNTIME_STATE.md`.
- **Trackers:** `TECHNICAL_DEBT.md` (`.dockerignore` + `CODEOWNERS` marked resolved; minimum CI added, Docker/Supabase CI + SHA-pinning deferred); `DOCUMENTATION_STATUS.md` (Development/Operations rows).
- **Runtime state:** Current Phase = *Phase 0 — Foundation Closeout*; Current Branch = `chore/foundation-closeout`; Next Phase = *Phase 1*; Recommended Next Branch = `feature/identity-multitenancy`; Implementation Status = *Not started*; Foundation Release = *pending tag v0.1.0-foundation after merge*.

### Validation
- Frontend: `install --frozen-lockfile` / `typecheck` / `lint` / `test` (3) / `build` — **GREEN**.
- Backend: `uv sync --frozen --python 3.12` / `ruff` / `pytest` (3) — **GREEN**.
- Docker: `docker build --no-cache ./backend` (with `.dockerignore`) — **succeeds**.
- Repo: `git diff --check` clean; **0** tracked deps/build/secret/`.pen`; internal doc links **755/0-broken**; `ci.yml` valid YAML; CODEOWNERS paths reviewed. Canonical `design.pen` untouched (gitignored).

### Known remaining work
Select `frontend`/`backend`/`docs` as required checks in `main` branch protection after CI's first run; add CD + Docker/Supabase CI jobs + SHA-pin actions (deferred, `TECHNICAL_DEBT.md`); create tag `v0.1.0-foundation` on merged `main`; apply GitHub labels/milestones/board; resolve `⚑ OPEN` product decisions.

### Next recommended phase
**Phase 1 — Identity & Multi-tenancy** on **`feature/identity-multitenancy`** (cut from `main` after the closeout PR merges).

### Out of scope (confirmed not done)
No product feature/screen/table/API/migration; no architecture/product-direction/UI change; **no `.pen` edit**; no direct push/force-push to `main`; **no tag created** (documented only); no GitHub settings changed.

---

## Session — Phase 0.9: Repository Governance & Planning
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `docs/technical-finalization` (continued; no new branch)

### Objectives
Extend repository governance to production-grade and implementation-ready: add the missing governance/planning documents and connect them to the existing hierarchy, without duplicating or rewriting existing docs. **Documentation only — no product feature, code, migration, API, table, UI, architecture, product-direction, or `.pen` change.**

### Documents added
- [`decisions/ADR-0006-repository-governance.md`](../decisions/ADR-0006-repository-governance.md) — branch strategy/naming, protected branches, merge strategy, PR policy, SemVer, release workflow, GitHub flow, commit conventions, code & documentation ownership (cross-references the development docs).
- [`roadmap/ROADMAP.md`](../roadmap/ROADMAP.md) — Phase 0 → 5 + future, each with objective/deliverables/dependencies/success-criteria/estimate; mapped to the Sales-first design roadmap and reconciled with MVP scope (no "marketplace/commerce" contradiction).
- [`product/BACKLOG.md`](../product/BACKLOG.md) — MoSCoW backlog (priority/phase/dependencies/status/owner/notes) sourced from MVP scope.
- [`technical/TECHNICAL_DEBT.md`](../technical/TECHNICAL_DEBT.md) — deferred features, known compromises, performance/security/infra improvements, future refactoring, and consolidated `⚑ OPEN` decisions.
- [`DOCUMENTATION_STATUS.md`](../DOCUMENTATION_STATUS.md) — coverage by area (%/status/owner/last-updated/missing).
- [`decisions/DECISION_LOG.md`](../decisions/DECISION_LOG.md) — one-screen index of ADR-0001…0006 (title/status/date/summary/current-state).

### Files updated
- [`README.md`](../README.md) (docs index) — new **Planning & governance** section; ADR-0006 + DECISION_LOG added to Decisions; BACKLOG in Product; TECHNICAL_DEBT in Technical. No orphan documents.
- [`RUNTIME_STATE.md`](RUNTIME_STATE.md) — Current/Next Phase, Current/Recommended-Next Branch, Repository Status, Documentation Status, Implementation Status; live-state Epic + Documentation Version updated to Phase 0.9.
- This log.

### Validation
- Internal markdown links re-checked (see final report); no duplicated documentation (new docs cross-reference existing ones); no conflicts with ADRs, Product Direction, or MVP Scope (roadmap/backlog explicitly reconciled and preserve the "never build" list and Sales-first order); metadata blocks consistent; work log chronological (newest first).

### Known remaining work
`⚑ OPEN` product decisions (subscription tiers, verification doc sets, email/OCR/PDF providers, retention windows, product attribute schemas, media/OTP caps) — tracked in [`TECHNICAL_DEBT.md`](../technical/TECHNICAL_DEBT.md) §7; `CODEOWNERS` + CI branch-protection recommended (ADR-0006); tag `v0.7.0-foundation`; apply GitHub labels/milestones/board.

### Next recommended phase
**Phase 1 — Identity & Multi-tenancy** on `feat/identity-multitenancy` (cut from `main` after this branch merges).

### Out of scope (confirmed not done)
No product feature/screen/table/API/migration; no architecture/product-direction/UI change; no `.pen` edit; no GitHub resources auto-created (documented only); no history rewrite; existing documentation not rewritten (only extended/indexed).

---

## Session — Architecture-Review Resolution + Phase 0.8 Engineering Setup
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `docs/technical-finalization` (continued; no new branch)

### Objective
Resolve the architecture-review comments on the documentation-finalization work, then create the Phase 0.8 engineering standards. **Documentation only — no feature implementation, no code/migration/API/table, no `.pen` edit, no GitHub resources auto-created.**

### Part 1 — Review comments resolved
- **Runtime State:** added a *Live engineering state* block — Current Sprint, Epic, Feature, UI Status, Backend Status, Database Status, Design System Version, Documentation Version, Deployment Status.
- **Repository standards:** [`docs/development/git-workflow.md`](../development/git-workflow.md) (branch/commit/merge/release/tagging conventions).
- **GitHub standards:** `.github/PULL_REQUEST_TEMPLATE.md` + `.github/ISSUE_TEMPLATE/{bug_report,feature_request,task}.md`.
- **Project management:** [`docs/development/github-workflow.md`](../development/github-workflow.md) — recommended labels, milestones, and project board (**documented, not created**).
- **Release strategy:** [`docs/development/release-strategy.md`](../development/release-strategy.md) — process + the `v0.7.0-foundation` first release (purpose/scope/contents/criteria; tag command documented, not executed).
- **Docs synchronized:** RUNTIME_STATE, this log, the documentation index, and the Architecture Guide (pointer to engineering standards). Previous history preserved.

### Part 2 — Phase 0.8 engineering standards
- Added [`docs/engineering/`](../engineering/README.md): a README index (topic→doc map for all 25 brief items) + 12 grouped standards docs: project structure & layers & DI · coding & naming · API + shared response/error models · error/logging/observability · validation + shared rules · testing · feature workflow (checklist + Definition of Done) · migration workflow · PR + code-review checklist · environment + CI/CD · performance + security · AI-agent rules.
- Standards **reuse and cross-reference** existing docs (ADRs, technical spec, scoped `AGENTS.md`, design GOVERNANCE, security/ops docs) — no duplication; every rule links its authoritative source.

### Validation
- All 25 brief topics covered (mapped in the engineering README). Internal markdown links re-checked (see final report); no duplicated or contradictory standards introduced; documentation hierarchy: `docs/development` (process), `docs/engineering` (how to build), `docs/technical` (what to build), `docs/decisions` (why).

### Out of scope (confirmed not done)
No product feature/screen/table/API/migration; no architecture/product-direction change; no `.pen` edit; no GitHub labels/milestones/board/releases auto-created (documented only); no history rewrite.

---

## Session — Documentation & Repository Finalization
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `docs/technical-finalization` (created from `chore/repository-architecture-foundation` @ `7499ab1`; architecture branch left untouched)

### Objective
Finalize documentation before implementation and make this the canonical Git repository. **Documentation & repository finalization only — no feature implementation, no code/migration/API/table, no `.pen` edit.**

### Repository
- Created isolated branch `docs/technical-finalization` from the architecture branch; the previous branch is untouched.
- Added remote `origin` = `https://github.com/hmohamed080/aladdin.git`; verified.
- Pushed `main`, `chore/repository-architecture-foundation`, and `docs/technical-finalization` preserving full history — **no squash, no force, no history rewrite**. (See final report for the exact push result / any auth step required.)

### Documentation improvements
- Defined and applied a standard metadata block (**Status · Version · Owner · Last Updated · Depends On · Related**): full block on all 15 `docs/technical/*` docs; added `Version`/`Owner` to the three canonical guides (`PRODUCT_DIRECTION_GUIDE`, `ARCHITECTURE_GUIDE`, `UI_UX_SYSTEM_GUIDE`); documented the per-family convention (memory / technical / design / ADR) in the index.
- Improved [`docs/README.md`](../README.md) into the master, discoverable index with a **Documentation standard** section and the cross-family **sync rule**.

### Runtime state
- Added the required fields to `RUNTIME_STATE.md`: **Current Phase, Current Branch, Current Milestone, Current Remote Repository, Last Stable Commit, Last Stable Tag, Next Planned Phase, Next Planned Branch**.

### Validation
- Internal markdown links re-checked (see final report); working tree clean before/after commits; branch isolation and remote configuration verified.

### Out of scope (confirmed not done)
No product feature/screen/table/API/migration; no architecture/product-direction change (metadata-only additions to the guides); no `.pen` edit; no squash/force/history rewrite.

---

## Session — Phase 0.7: MVP Technical Specification & System Blueprint
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `chore/repository-architecture-foundation`

### Objective
Produce the complete engineering blueprint for the MVP under `docs/technical/` — detailed enough for a senior engineer to build the MVP without further questions. **Specification only: no product feature, code, migration, API, table, UI, or architecture change; no `.pen` edit.**

### Deliverables (15 files under `docs/technical/`)
`README.md` (index + authority) · `01_system_overview` · `02_domain_model` · `03_database_design` · `04_relationships` (ERD) · `05_storage_design` · `06_rls_strategy` · `07_permissions_matrix` · `08_api_contracts` · `09_background_jobs` · `10_events` · `11_state_machines` · `12_validation_rules` · `13_integrations` · `14_future_extensions`. Linked from `docs/README.md`.

### Key reconciliations (authority hierarchy applied)
- **Integrations:** documented the **approved stack only** (Supabase Storage, OpenAI, Azure Document Intelligence [OCR candidate], WhatsApp Business API, Email provider [⚑ OPEN], Sentry, Excel/PDF libraries). The task's examples **Cloudinary / Firebase-push / Google Maps-Places / payments** are **not approved** → substitutes documented (Supabase Storage; Realtime+email+WhatsApp; internal localities + PostGIS; deferred) and flagged.
- **Roles:** used the canonical account-type + capability + platform-role model (no profile switcher); mapped the task's generic role names (Guest/Company/Exhibition/Support/Moderator/Super Admin) onto it.
- **Undecided items** (pricing/tiers, OCR provider finalization, email provider, retention windows, verification doc sets, product attribute schemas, media/OTP caps) recorded as `⚑ OPEN` inline, not invented.

### Validation
- 123 internal markdown links across `docs/technical/` checked, **0 broken**. Working tree otherwise clean before commit.

### Out of scope (confirmed not done)
No product feature/screen/table/API/migration; no architecture or UI change; no `.pen` edit. Specification documents only.

---

## Session — Final Network-Dependent Foundation Gate (Docker + Supabase)
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `chore/repository-architecture-foundation`

### Objective
Run the network-dependent pre-merge gate that prior sessions had to defer: Docker image build/inspection/run and the Supabase local stack (start / db reset ×2 / db lint / extension inspection). **No product feature, no product table, no `.pen` edit, no merge/push.**

### Baseline (re-run, GREEN)
- Frontend: `pnpm install --frozen-lockfile` ✅ · `typecheck` ✅ · `lint` ✅ · `test` 3 passed ✅ · `build` (Next 15.5.22) ✅ (`/`, `/_not-found`, `/api/health`).
- Backend: `uv sync --frozen --python 3.12` ✅ · `ruff check .` ✅ · `pytest` 3 passed ✅ (1 benign `StarletteDeprecationWarning`).

### Docker validation — PASSED
- `docker version` server **29.6.2**. Pulls: `python:3.12-slim` ✅ (Docker Hub); `ghcr.io/astral-sh/uv:latest` ✅ (after retries — intermittent `ghcr.io` TLS-handshake timeouts).
- `docker build --no-cache -t aladdin-backend-foundation ./backend` ✅ (multi-stage; `uv sync --frozen --no-dev` resolved 53 packages from PyPI).
- Inspect: runtime **Python 3.12.13**; user **appuser (uid 10001)** — non-root; **HEALTHCHECK** configured; `Cmd=uvicorn app.main:app`.
- No `.env`/`.pen`/PDF/customer-data/`.git`/app-logs in image (only base-image `apt/dpkg` logs). **No Alembic, no SQLAlchemy** (`find_spec` False; no site-packages).
- `docker run` + `curl --fail /health` → **HTTP 200 `{"status":"ok","service":"backend","env":"local"}`**; running process **uid 10001**; container **health=healthy**. Test container stopped and removed.
- Hygiene note (not a defect): no `.dockerignore` → the whole `backend/` context (incl. `.venv/`) is sent to the daemon, and 3 local `app/**/__pycache__` dirs are copied in. Selective `COPY` keeps the image itself clean.

### Supabase local stack — PASSED
- `supabase --version` 2.110.0. `supabase start` ✅ (exit 0) after several retries — Docker Hub and `public.ecr.aws` reachable; `ghcr.io` TLS-handshake timeouts repeatedly slowed the multi-image pull (Docker Desktop also flapped once and recovered). Migration `20260729000000_extensions.sql` applied; `seed.sql` applied.
- Services healthy: **db, kong (API), auth, storage, realtime, studio** (+ rest, analytics, inbucket, pg_meta, edge_runtime). `imgproxy` + `pooler` intentionally disabled in `config.toml`. `vector` (log router) flaps on restart — benign, unrelated to Postgres/schema.
- **First `db reset`** ✅ (exit 0). **First `db lint`** ✅ (exit 0) — all findings are inside bundled `extensions.*` PostGIS/pgcrypto functions; **zero** in our migration or `public`.
- Extensions (name | schema | version): **pgcrypto | extensions | 1.3**, **pg_trgm | extensions | 1.6**, **vector | extensions | 0.8.2**, **postgis | extensions | 3.3.7**. `extensions` schema present. **0 product tables in `public`.** Migration recorded: `20260729000000`.
- **Second `db reset`** ✅ (repeatable, no manual intervention) — identical extensions/versions, still 0 public tables, no drift, seed repeatable. **Second `db lint`** ✅ — 16 finding-groups, all in `extensions`, none in our code.
- Cleanup: `supabase stop` ✅.

### `.pen` integrity
- **This session modified no `.pen` file.** All 16 backup snapshots are byte-identical before/after. The canonical `UI-UX/design.pen` **changed on disk during this window** (`ca54598…d581c` → `f1756cd…b7402`, mtime 14:51) because a **concurrent design agent ("Pi")** flushed its "missing-variant completion" Pencil edits and wrote one new gitignored backup. `.pen` files are **gitignored**, so this is outside the git tree and does not affect the commit or merge — and it was not caused by this task.

### Result
**Full architecture and infrastructure foundation validation complete.** No product feature/table/screen; no `.pen` modified; no live cloud/production service used; Docker + Supabase ran locally only.

---

## Session — Design System Finalization & Hardening (v1.0.0)
**Date/time:** 2026-08-01
**Agent/tool:** Claude Code (Opus 4.8) with Impeccable
**Branch:** `chore/repository-architecture-foundation`

### Objective
Finalize and harden the Aladdin Design System before any product-feature work: audit, source-of-truth reconciliation, machine-readable token architecture, component governance, and implementation validation. **No product feature, no new screen, no journey redesign, no `.pen` edit.**

### Pre-edit audit — key findings
- **Defect (theme):** `frontend/src/styles/tokens.css` `.dark { --primary: var(--lime) }` referenced an **undefined** variable (primitive is `--on-dark`) — dark-theme primary action color broken at runtime; production build did not catch it.
- **Missing:** no canonical machine-readable tokens; no design-system versioning/changelog; no component inventory; no icon policy; no motion-duration/z-index tokens; no canonical named breakpoints; no `prefers-reduced-motion`.
- **Source-of-truth ambiguity:** color hex duplicated across `DESIGN.md` frontmatter, `tokens.css`, and the *gitignored* `.impeccable/design.json` with no documented canonical source or edit-order.
- **Accessibility:** measured 22 semantic pairs — one sub-AA pairing (`fg-muted` on Sand = 4.27:1); all others pass.
- **Breakpoint conflict:** UI guide (1440/768/390) vs sidecar (1080/1360) — reconciled to the guide.

### Changes
- **Fixed** the dark-theme `--primary` (`--lime` → `--on-dark`).
- **Added canonical machine tokens** `design/tokens/{colors,typography,spacing,radii,shadows,motion,breakpoints,z-index}.json` + README (manually maintained; documented sync edit-order).
- **Added** `design/GOVERNANCE.md` (source-of-truth hierarchy, semantic versioning, synchronization, new-component governance, component-state matrix, motion, measured-AA accessibility, responsive, RTL, light/dark, enforceable AI-agent rules), `design/COMPONENT_INVENTORY.md` (28 families, all `Proposed`/`Draft`), `design/icons/README.md` (Lucide default; custom-icon process), `design/CHANGELOG.md`, `design/README.md`.
- **DESIGN.md:** added versioning metadata, source-of-truth hierarchy, compatibility notes, honest font-license/PDF-strategy record, measured-contrast + Muted-On-Sand rule.
- **Frontend:** added motion (duration/easing) + z-index tokens to `tokens.css`; canonical `tablet/desktop/wide` screens, `transitionDuration`, `zIndex`, and CSS-var easings to `tailwind.config.ts`; `prefers-reduced-motion` to `globals.css`.
- **Memory reconciled:** `UI_UX_SYSTEM_GUIDE.md`, `ARCHITECTURE_GUIDE.md`, root/`frontend`/`UI-UX` `AGENTS.md`, `docs/README.md`, `RUNTIME_STATE.md`. **`PRODUCT_DIRECTION_GUIDE.md` untouched** (no product-direction change).

### Validation (commands + results)
- Frontend: `typecheck` ✅ · `lint` ✅ · `test` **3 passed** ✅ · `build` (Next 15.5.22) ✅ (`/`, `/_not-found`, `/api/health`).
- Tokens: all 9 JSON files parse ✅; 33/33 color primitive names unique ✅; **no dangling `var(--x)`** references in `tokens.css` ✅.
- Docs: **192 internal relative links, 0 broken** ✅; no duplicate H1/H2 headings in new design docs ✅.
- **`.pen` unchanged:** `UI-UX/design.pen` sha256 `ca54598…d581c` identical before/after ✅.

### Unverified / open items
- Formal OFL license-file audit of the four self-hosted fonts (marked pending, not claimed verified).
- PDF/Arabic document-font strategy (FastAPI quote/RFQ PDFs) — recorded as an open item.
- Component-level a11y (keyboard, focus-trap, SR labels, tab order, touch targets) — cannot be verified before components exist; gated in the inventory `Ready` criteria.
- Lucide icon library decided but **not installed** (deferred to first real need).

### Out of scope (confirmed not done)
No product feature, no product screen, no journey redesign, no `.pen` edit, no unapproved brand asset created, no auth/Sales/Catalog/RFQ/Projects/Admin/AI flow started.

---

## Session — Approved Aperture Brand Token Extraction
**Date/time:** 2026-08-01
**Agent/tool:** Codex with Impeccable (`extract` playbook)
**Branch:** `chore/repository-architecture-foundation`

### Objective
Turn the founder-approved Brand Toolkit v1 plate into a durable root design record and a production-ready frontend token foundation, while keeping the canonical UI/product memory consistent and without starting product workflows.

### Changes
- Added root `DESIGN.md` as the approved token/rule record for **The Aperture** identity: exact palette, bilingual typography, spacing, radii, component defaults, elevation, mark rules, and do/don't constraints.
- Added `frontend/src/styles/tokens.css` with fixed brand primitives and light/dark semantic aliases; components can consume semantic values without hardcoding hex.
- Mapped the complete approved foundation into `frontend/tailwind.config.ts`: semantic and brand colors, bilingual font families, typography roles, spacing, radii, shadows, and easing.
- Loaded Archivo, Reem Kufi, Readex Pro, and JetBrains Mono through `next/font/google` in the root layout; established Readex Pro and semantic canvas/foreground/focus defaults globally.
- Added accessible light-theme semantic tones from the approved tonal ramps. Brand primitives remain unchanged; normal-size text/focus/status tokens now clear WCAG AA rather than incorrectly treating every display primitive as text-safe.
- Reconciled `PRODUCT.md` and `UI_UX_SYSTEM_GUIDE.md`: removed the obsolete “brand not approved” state and documented the authority chain (`UI_UX_SYSTEM_GUIDE.md` policy → `DESIGN.md` approved token/rule record → `design.pen` visual source → frontend token mirror).
- Kept `.impeccable/design.json` as the existing ignored local tooling sidecar and synchronized its accessible semantic metadata; the committed durable record is `DESIGN.md`.

### Validation
- Impeccable detector on all changed frontend targets: `[]` (0 findings).
- Contrast calculation for semantic normal-size text: minimum light-theme ratio **4.76:1**; dark-theme semantic text/status ratios remain **≥5.40:1**. Primary action contrast is **15.64:1**.
- Frontend TypeScript: `tsc --noEmit` ✅.
- Frontend lint: `eslint .` ✅.
- Frontend tests: Vitest **3 passed** ✅.
- Frontend production build: Next.js **15.5.22** build ✅; `/`, `/_not-found`, and `/api/health` generated successfully.
- Repository checks: `git diff --check` ✅; **154** internal Markdown links checked, **0 broken** ✅.

### Environment note
The Codex pnpm wrapper repeatedly attempted a non-interactive dependency reinstall after its bundled runtime changed. A single approved `pnpm install --frozen-lockfile --ignore-scripts --child-concurrency=1` restored the locked workspace from cache (402 packages reused, 0 downloaded); validation then ran through the same local package binaries. No dependency or lockfile changed.

### Unfinished / intentionally out of scope
- Theme-selection UI/persistence is not wired yet; the token contract and `.dark` override are ready for it.
- Runtime logo/app-icon exports and reusable Aperture React components have not been created yet.
- No auth, database table, RLS policy, or B2B/B2C/Admin workflow was implemented. This session is frontend design-system foundation, not product-feature implementation.

---

## Session — Approved Missing Variant Completion Pass
**Date/time:** 2026-08-01
**Agent/tool:** Pi design/coding agent
**Branch:** `chore/repository-architecture-foundation`

### Objective
Complete faithfully derivable missing device/theme variants in the live `design.pen` using copied canonical screens and locked reusable components only; replace ambiguous missing placeholders with validated screens or precise decision blockers.

### Completed
- Added 87 product-screen variants, increasing the live product-screen count from 120 to 207.
- Completed Sign In Tablet Dark and the OTP main flow across Desktop Light/Dark, Tablet Light/Dark, and Mobile Dark.
- Completed Mobile Dark registration, Desktop Dark Basic Profile, Mobile Light Consent, Mobile Dark Basic Profile, Desktop/Mobile Dark Account Type, Mobile Dark Consumer Onboarding, Desktop/Mobile Dark Professional Onboarding, Mobile Dark Business Onboarding, Mobile Dark Verification, and faithful Dark mirrors of existing Subscription screens.
- Added workspace-only traceability notes recording source, reused hierarchy/components, target, content changes, and unresolved items.
- Replaced every generic `MISSING —` placeholder: current count is 0. Forty-eight remaining gaps are explicitly labelled Partial, Blocked, Responsive Decision, Unresolved Product Requirement, or Not Required.
- Updated `00I — Current Design Status Report` with actual per-device/theme completion, partial, blocked, needs-review, and not-required status.

### Validation
- 207 product screens; 8 top-level groups; 0 top-level overlaps; 0 organizational sibling overlaps.
- Representative new screens visually compared with their sources after each family pass.
- Existing source screens and component masters were not modified.
- Newly copied screens retain canonical dimensions, token bindings, RTL behavior, hierarchy, and component instances.
- Known layout warnings reproduced from locked source screens are documented as inherited and were not repaired inside product UI.

### Backup
`UI-UX/design.BACKUP-BEFORE-MISSING-VARIANT-COMPLETION-20260801-143042.pen`

### Remaining decisions
- Consumer Experience and Business Operations require approved workflow behavior before screen production.
- Admin Tablet/Mobile needs an approved responsive shell; Admin Light is not required in current scope.
- Tablet onboarding/profile variants require responsive composition approval despite the general responsive specification.
- Several Desktop onboarding sequences remain partial; Subscription pricing/payment and omitted product-step scope remain unresolved.

---

## Session — Permanent Device/Theme Canvas Governance
**Date/time:** 2026-08-01
**Agent/tool:** Pi design/coding agent
**Branch:** `chore/repository-architecture-foundation`

### Objective
Reorganize the live private `UI-UX/design.pen` workspace into a permanent Product Surface → Flow → Device → Theme → Sequence hierarchy without changing any existing product-screen internals, document missing coverage explicitly, add a device/theme status matrix, and make the rule durable in project policy.

### Changes
- Reparented 120 existing product-screen frames intact into eight top-level areas: Authentication, Consumer, Professional/Talent, B2B/Business, Admin, Shared/System, Foundation/Components/Documentation, and Archive.
- Added explicit Desktop → Tablet → Mobile and Light → Dark lanes, with separate Main Flow, Supporting States, Error States, Responsive Test Variants, and Specifications/Annotations lanes.
- Kept 360px/430px responsive tests separate from canonical Mobile 390px.
- Added 56 workspace-only missing-coverage placeholders; no missing UI was fabricated.
- Added `00I — Current Design Status Report` with per-flow Desktop Light/Desktop Dark/Tablet Light/Tablet Dark/Mobile Light/Mobile Dark status.
- Added the permanent policy to root `PRODUCT.md` and mirrored the operational UI rule into `UI-UX/UI_UX_SYSTEM_GUIDE.md`.

### Validation
- Live tree: 8 top-level groups, 120 product-screen frames, 56 missing-coverage placeholders.
- Variant ancestry audit: 0 device/theme/responsive-lane mismatches.
- Canvas audit: 0 top-level overlaps and 0 organizational sibling overlaps.
- Product screen internals, dimensions, names, content, components, and styling were not edited; only complete frames were repositioned/reparented.
- Existing inherited product-screen layout warnings remain intentionally untouched because those screens are locked.

### Backup
`UI-UX/design.BACKUP-BEFORE-PERMANENT-VARIANT-ORGANIZATION-20260801-104124.pen`

### Unfinished / blocked
None for workspace organization. Missing variants remain explicit placeholders and require separately approved screen-design tasks.

---

## Session — Foundation Review, Hardening & Pre-Merge Validation
**Date/time:** 2026-07-30 (single session)
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `chore/repository-architecture-foundation` (off baseline `main` @ `643eb61`)

### Objective
Independently verify the architecture foundation is correct, clean, executable, internally consistent, and merge-ready — review generated docs, run full local validation (frontend/backend/Supabase), security + repo-quality review, and confirm the canonical memory system. **No product feature.**

### Starting state
HEAD `18dc7f5`, 14 commits ahead of `main`, working tree carried one pre-existing generated diff (`frontend/next-env.d.ts`).

### Findings & fixes
- **3 stale SQLAlchemy references (genuine defect):** `docs/database/migration-strategy.md`, `docs/database/naming-conventions.md`, `docs/guides/backend-setup.md` still described SQLAlchemy as the current data-access mechanism — contradicting ADR-0005. **Fixed** to `supabase-py` + PostgreSQL RPC (RLS/JWT preserved).
- **gitignore gap:** no generic `logs/`, `*.log`, `*.transcript`. **Added.**
- **Generated file drift:** committed the Next-regenerated `next-env.d.ts` (typed-routes reference) so the tree is clean.
- **CI readiness:** added a documented recommended CI command sequence to `README.md`.
- **No other defects:** no duplicate headings/paragraphs, no truncation/garble, no broken links (152 checked, 0 broken), no competing lockfiles, empty files are only legitimate `__init__.py`/`.gitkeep`.

### Stale-term classification (section 11)
- `active profile` / `Use As` / `Profile Switcher`: all remaining hits are **valid current rules** (the "no profile switcher" rule) or **intentional historical** (verbatim founder brief `design-idea.md`, covered by a supersession note). No stale conflicts.
- `SQLAlchemy` / `Alembic`: after the 3 fixes, remaining hits are **ADR/deferred/historical** (ADR-0005 defining the decision, "deferred" statements, append-only log, the non-authoritative `agents/commands/db-migrate.md` marked superseded). No stale current-tense claims.
- `WCAG 2.1`: only **supersession/log records** ("2.1 → 2.2"); active target is **WCAG 2.2 AA**.
- `product-direction.md` / `agent-work-log.md`: only in **historical log + change-history** entries (the `git mv` records). Valid.

### Tests & validation (commands + results)
- Frontend: `pnpm install --frozen-lockfile` ✅ · `typecheck` ✅ · `lint` ✅ · `test` 3 passed ✅ · `build` ✅ (production build; `/`, `/_not-found`, `/api/health`).
- Backend: `uv sync --frozen` ✅ · `ruff check .` ✅ · `pytest` 3 passed ✅ · fail-fast (staging+missing secrets → `ValidationError`) ✅ · `/health` → `200 {"status":"ok","service":"backend","env":"local"}` ✅.
- Backend **Docker build BLOCKED** — `ghcr.io` TLS handshake timeout / `tls: bad record MAC` (reproduced 3× incl. `docker pull`). Dockerfile statically correct (non-root uid 10001, healthcheck, minimal COPY).
- Supabase: `--version` 2.110.0 ✅ · `config.toml` valid TOML ✅ · **full stack BLOCKED** — required images (Postgres 17 etc.) uncached and unpullable in this environment. Partial state cleaned via `supabase stop`.
- Extensions migration reviewed ✅ (pgcrypto/pg_trgm/vector/postgis into `extensions` schema); seed empty; **no `CREATE TABLE` anywhere** ✅.
- Security: no `.env`/secrets tracked ✅ · `.env.example` placeholders only ✅ · no service-role in `frontend/src` ✅ · browser client uses anon key only ✅ · `.pen` untracked + hashes unchanged ✅ · tracked-file secret scan clean ✅.

### Commits
- `7d3c280` docs: correct three stale SQLAlchemy data-access references to supabase-py
- `f6ad9d6` chore: harden ignore rules for logs/transcripts; sync generated next-env.d.ts
- `adbea03` docs: add recommended CI command sequence to README
- (this entry) docs: refresh runtime state and record foundation-review session

### Unfinished / blocked
- **Environment-only:** backend Docker image build and Supabase local stack (`start`/`db reset`/`db lint`) not executable here (registry unreachable). Run in CI / stable network. No code change required.
- Git remote + push — none configured (branch stays local; not pushed).
- CI/CD pipeline — commands documented; not wired.
- First product migration + RLS + isolation tests — the next authorized step (not started).

### Blockers
Container registry unreachable in this sandbox (`ghcr.io` TLS timeout; `public.ecr.aws` Supabase images uncached). Not a foundation defect.

### Rollback notes
All on `chore/repository-architecture-foundation`; baseline `main` @ `643eb61` untouched. Revert a slice with `git revert <sha>`. No `.pen` modified; no live DB touched.

### Next recommended action
Foundation is verified merge-ready (with the two registry-dependent checks to be run in CI). Await explicit direction to merge or to begin the implementation roadmap (identity & multi-tenancy → orgs/memberships/branches → RLS + isolation tests → 05C Sales).

---

## Session — Core Project-Memory Consolidation
**Date/time:** 2026-07-30 (single session)
**Agent/tool:** Claude Code (Opus 4.8)
**Branch:** `chore/repository-architecture-foundation` (off baseline `main` @ `643eb61`)

### Objective
Establish four canonical persistent project-memory files + a live runtime-state file, reconcile all documentation/ADRs with them, defer the unused SQLAlchemy dependency, and add session-hygiene rules — **without** implementing any product feature, editing any `.pen` file, merging, or pushing.

### Starting state
10 commits ahead of `main`, working tree clean, HEAD `6f63867`. Existing memory docs: `product-direction.md`, `agent-work-log.md`. Contradictions present: profile-switching model in 6 files; WCAG 2.1; hardcoded component count; SQLAlchemy listed as a dependency but unused.

### Files moved (history preserved via `git mv`)
- `docs/product/product-direction.md` → `docs/product/PRODUCT_DIRECTION_GUIDE.md`
- `docs/operations/agent-work-log.md` → `docs/operations/AGENT_WORK_LOG.md`

### Files created
- `docs/architecture/ARCHITECTURE_GUIDE.md` (core memory — current-state architecture)
- `UI-UX/UI_UX_SYSTEM_GUIDE.md` (core memory — design system moved out of `UI-UX/AGENTS.md`)
- `docs/operations/RUNTIME_STATE.md` (core memory — mutable live snapshot)
- `docs/README.md` (documentation index)
- `docs/decisions/ADR-0005-python-data-access.md`

### Files modified
- Rewritten: `docs/product/PRODUCT_DIRECTION_GUIDE.md` (metadata, dual roadmap, decision process, change history, account-model correction); `UI-UX/AGENTS.md` (slimmed to operational).
- Reconciled: root `AGENTS.md` (reading order + persistent-memory policy + dependency policy), `CLAUDE.md`, `README.md`, `docs/AGENTS.md` (layout + end-of-session checklist), `docs/architecture/system-context.md`, `docs/product/mvp-scope.md`, `frontend/AGENTS.md`, `backend/AGENTS.md`, `supabase/AGENTS.md`, `docs/decisions/ADR-0002` (cross-ref) and `ADR-0003` (reading order).
- Backend (SQLAlchemy defer): `backend/pyproject.toml`, `backend/uv.lock`, `backend/app/database/__init__.py`, `backend/.env.example`.

### Decisions made
- **Account/navigation model corrected** from "active-profile switching" to canonical **one current primary account type / no Profile Switcher / derived navigation** across all product, architecture, and UI docs. This is a wording/consistency correction of the identity model, **not** a product-strategy change.
- **ADR-0005:** Python data access uses **`supabase-py`**; **SQLAlchemy deferred** (was an unused scaffold dependency), **Alembic** stays excluded, complex ops via **PostgreSQL RPC**, user-facing ops preserve the caller JWT so **RLS applies**, service-role limited to trusted workers.
- **Accessibility target** raised WCAG 2.1 AA → **WCAG 2.2 AA**; removed the hardcoded "~127 components" count (design.pen is the source of truth).
- **Reading order** now mandates the four core-memory files + `RUNTIME_STATE.md` before scoped AGENTS/ADRs.

### Tests & validation
- `uv sync --python 3.12` → `sqlalchemy` removed, `supabase` 2.31.0 added, `uv.lock` regenerated. ✅
- `uv run ruff check .` → All checks passed. ✅
- `uv run pytest` → 3 passed, 1 benign warning. ✅
- Residual `sqlalchemy` in source: only the intentional "deferred" note in `app/database/__init__.py`. ✅
- Documentation-link validation and `.pen` hash re-check: run at session end (see final report). 
- Frontend suite **not** re-run — no frontend source changed (Markdown docs only).

### Commits
- `cf1e0cc` docs: establish canonical project-memory files
- `d4a52dc` docs: reconcile product, architecture, and UI guidance with core memory
- `da6c69a` refactor: defer unused SQLAlchemy; adopt supabase-py for Python data access
- (this entry) docs: add runtime state and session hygiene

### Unfinished work
- Supabase local stack + `db reset` + RLS/organization-isolation tests (needs Docker) — still pending.
- Git remote + push — none configured (branch is local-only; not pushed per task).
- CI/CD pipeline — deferred.
- design.pen → Tailwind token bridge — deferred to first UI feature.

### Blockers
None for documentation/memory work. Docker required for the full Supabase RLS test pass.

### Known warnings (benign)
Frontend pnpm peer-dep warning (`unrs-resolver`/`@emnapi`); backend `StarletteDeprecationWarning` under pytest. No functional impact.

### Rollback notes
All changes are on `chore/repository-architecture-foundation`; baseline `main` @ `643eb61` is untouched. Revert a slice with `git revert <sha>` (commits are focused: memory files / reconciliation / SQLAlchemy / runtime+hygiene). `git mv` renames are reversible via `git mv` back. No `.pen` file was modified. No live DB/migration was applied.

### Next recommended action
Await explicit authorization to begin the implementation roadmap: **architecture hardening → identity & multi-tenancy → organizations/memberships/branches/permissions → RLS + tenant-isolation tests → 05C B2B Sales**. Do not start product implementation autonomously.

---

## Session — Repository Architecture Foundation
**Date:** 2026-07-29 → 2026-07-30
**Agent:** Claude Code (Opus 4.8)
**Branch:** `chore/repository-architecture-foundation` (off baseline `main` @ `643eb61`)

### Objective
Establish the repository architecture foundation only — audit the repo, consolidate agent instructions, build the AGENTS hierarchy + ADRs + docs, and scaffold the approved stack (Next.js + Supabase + specialized FastAPI) — **without** implementing product features, connecting production services, or touching any `.pen` file. Two follow-on requests were completed in the same session: the UI-UX design-system guidelines and the product-direction guide.

### Changes Made
- **Git:** initialized the repo (`git init -b main`), committed the as-found baseline, branched. 10 commits, WHAT/WHY messages. Working tree clean.
- **Ignore/config:** authored `.gitignore` (secrets, `.claude/`, `*.pen`, node/python/supabase artifacts), `.gitattributes` (`*.pen binary`, LF normalization), `.editorconfig`.
- **Agent instructions:** rewrote root `AGENTS.md` (filled empty Stack section, added reading-order + composition rules, migrated the git-discipline rule in); added scoped `AGENTS.md` for `frontend`, `backend`, `supabase`, `docs`, `data`, `UI-UX`; added `agents/README.md` marking `agents/` as non-authoritative source material; recorded the source→destination map in `docs/decisions/agent-instruction-migration.md`.
- **Docs/ADRs:** ADR-0001..0004; architecture (×6), security (×3), database (×2), operations (×2), product (mvp-scope + moved design-idea/client-brief); rewrote the 3 setup guides. Later added `product-direction.md`.
- **Frontend:** Next.js 15 App Router scaffold (strict TS, Tailwind, ESLint flat config, Zod env module, Supabase browser factory, EN/AR i18n constants, `/api/health`, domain-oriented `features/lib/server` structure, one vitest test).
- **Backend:** specialized FastAPI scaffold (`aladdin-backend`) — app factory, Pydantic-Settings config (fail-fast in staging/prod), `/health`, capability-module boundaries, Dockerfile (non-root + healthcheck), health/config tests; removed stale Alembic/Vite-referencing artifacts.
- **Supabase:** kept `config.toml` (`project_id=aladdin`); added extensions migration (pgcrypto/pg_trgm/vector/postgis), `seed.sql`, functions/tests conventions.
- **Cleanup:** rewrote root `README.md`, `data/README.md`, `assets/brand/README.md` (canonical-source vs runtime-export rule); corrected `CLAUDE.md` stack (React+Vite → Next.js).
- **UI-UX:** appended a 24-section Design System & UX guideline to `UI-UX/AGENTS.md` (token-driven; consultation-first, passwordless, RTL, light/dark, anti-patterns).
- **Product:** added `docs/product/product-direction.md` (vision, positioning, philosophy, priority rules, "agents must never" guardrails).

### Files Modified
124 files changed vs baseline (`git diff --stat main..HEAD` → +8439 / −62). By area:
- Root: `AGENTS.md`, `CLAUDE.md`, `README.md`, `.gitignore`, `.gitattributes`, `.editorconfig`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`
- `agents/README.md` (+ existing personas/commands retained)
- `frontend/**` (~49 files: configs, `src/app`, `src/lib`, `src/features/*`, `.env.example`)
- `backend/**` (~26 files: `app/*`, `tests/*`, `pyproject.toml`, `uv.lock`, `Dockerfile`, `.env.example`)
- `supabase/**` (migrations, seed, functions, tests, `AGENTS.md`)
- `docs/**` (~26 files: AGENTS, ADRs, architecture, security, database, operations, product, guides) — incl. this file
- `assets/brand/README.md`, `data/**`, `UI-UX/AGENTS.md`
- Moved (history preserved): `docs/architecture.md`→`architecture/overview.md`; `docs/design_idea.txt`→`product/design-idea.md`; `docs/client-brief.md`→`product/client-brief.md`

### Architectural Decisions
- **ADR-0001** Approved architecture: modular monolith — Next.js App Router (no Vite/SPA) + Supabase + specialized FastAPI + workers.
- **ADR-0002** Supabase SQL migrations are the only schema source of truth; no Alembic; no `create_all()` in staging/prod; SQLAlchemy read-side only.
- **ADR-0003** Agent-instruction hierarchy + mandatory reading order.
- **ADR-0004** Deployment: Vercel (web) · Railway (FastAPI/workers, Docker) · Supabase (data) · Sentry.

### Remaining Work
- Stand up the local Supabase Docker stack; run `supabase db reset` + first RLS/organization-isolation tests (pending — needs Docker image pull).
- Add a git **remote** and push (currently local-only).
- Build CI/CD pipeline (deferred).
- Extract `design.pen` design tokens into `frontend/src/styles` + Tailwind theme (token bridge).
- Optional: `docs/README.md` index; persist a `runtime-state.md`.
- **Next feature phase:** 05C — B2B Sales operating workflow (start with the first authenticated tenant table migration + its RLS + isolation tests).

### Risks / Warnings
- **Toolchain:** `uv` installed via pip (at `…/pythoncore-3.14-64/Scripts/uv`; add to PATH). System Python is **3.14**; backend deliberately uses a uv-managed **3.12** (`uv sync --python 3.12`) to avoid missing 3.14 wheels.
- **No remote/push** yet; if this becomes a public repo, verify ignore rules still hold before first push (`.claude/`, `.env*`, `*.pen` are covered).
- **`.pen` files are gitignored** — ensure they are versioned in **private** storage (they are not in git).
- Benign only: pnpm peer-dep warning (`unrs-resolver`/`@emnapi`), pytest `StarletteDeprecationWarning`. No functional bugs.

### Testing Status
- Frontend: `tsc --noEmit` ✅ · `eslint .` ✅ · `vitest run` ✅ (3 passed)
- Backend: `uv run pytest` ✅ (3 passed) · `uv run ruff check .` ✅
- Supabase: `supabase --version` ✅ (2.110.0) · `config.toml` valid TOML ✅ (full `db reset`/RLS tests pending Docker)
- Repo: internal markdown links ✅ (0 broken) · secret scan ✅ (clean) · `.pen` sha256 ✅ (all 5 identical to baseline; none tracked)

### Rollback Notes
- All foundation work is on `chore/repository-architecture-foundation`; baseline `main` @ `643eb61` is the repo **as-found**.
- Revert everything: `git checkout main` (or delete the branch). Revert a slice: `git revert <sha>` — commits are logically grouped (baseline / AGENTS / docs+ADRs / frontend / supabase / backend / cleanup / UI-UX / product).
- No `.pen` file was modified, so there is nothing to restore there; backups remain on disk.
- Deleting the whole scaffold is safe (nothing external was connected; no migrations were applied to any live DB).

---

## 2026-08-09 — Sprint 10: Orders → Projects → Completion (branch `feature/mvp-orders-projects`)

Completed the B2B execution workflow: **accepted quotation → order → start → project → activate → complete → PROJECT COMPLETED** (no invoice/payment — out of scope). Built on the Sprint 9 commerce spine reusing the ADR-0008 trusted-write-path architecture unchanged.

- **DB** (`20260811090001_orders_projects.sql`): `orders` (immutable commercial snapshot of an accepted quotation, one per quotation), `order_items` (frozen lines, no write path), `projects` (one per order). Enums `order_status` (confirmed→in_progress→completed/cancelled), `project_status` (planned→active→completed). New caps `order.create`/`order.manage` (project.* pre-existed). 6 security-definer RPCs (actor from `auth.uid()`, capability + scope + version + in-txn audit). `order_list`/`project_list` invoker views. Actor model: requester creates order; supplier starts + runs the project; completing the project completes its order.
- **Proof**: pgTAP `24_orders_projects_test.sql` (30 assertions) — full journey, RPC-only boundary, duplicate-order/duplicate-project denied, cross-tenant denial, invalid-quotation→no-order, lifecycle gates, audit. Test 23 updated (accept still creates no order). Full suite **25 files / 579 tests pass**. `supabase db lint`: no Sprint 10 findings.
- **Frontend**: routes `/b2b/orders`, `/b2b/orders/[orderId]`, `/b2b/projects`, `/b2b/projects/[projectId]`; Orders+Projects in nav; `server/{queries,actions}/execution*.ts`, `mapExecutionError`; `features/execution/*` (badges, lists, order detail w/ snapshot table + timeline + inline create-project, project detail w/ activity trail + PROJECT COMPLETED). Accepted-quotation view now has a live **Create order / View order** handoff. Full EN/AR, responsive, no overflow.
- **Validation**: typecheck ✅ · lint ✅ (0 errors) · vitest ✅ (157, +`execution.test.ts`) · build ✅ · pgTAP ✅ · targeted E2E `orders-projects.spec.ts` (pages/nav/bilingual/overflow/not-found).
- Docs: `docs/frontend/sprint-10-orders-projects.md`. PR to `main`, not merged.

---

## 2026-08-15 — Sprint 13: Personal Experience + Sales Affiliation + Type Separation (branch `feature/pilot-personal-sales-readiness`)

Three things: the person/business type separation became structural, a Salesperson gained a way to reach the Sales tools of a business they do not own, and personal `/home` stopped looking like a form under review.

### A — The shared enum is gone, not documented
`public.account_type` typed BOTH `users.primary_account_type` and `organizations.org_type`. Sprint 12 fixed the meaning in comments and RPC guards; a rule that lives only there is a rule a future `update` can violate. Migration `20260815090001` replaces it with two **disjoint** types — `public.persona_type` (a person: consumer, engineer, interior designer, installer/technician, contractor, salesperson, **trainer, trainee** — the legacy training personas are legitimate and preserved) and `public.organization_type` (a business: showroom/dealer, supplier, manufacturer, importer, wholesaler, contractor_company, design_office) — then **drops** `account_type`, which is also the completeness check: `DROP TYPE ... RESTRICT` fails and names anything still referencing it.

`users.primary_account_type = 'supplier'` and `organizations.org_type = 'engineer'` are now **22P02** in every path, including a direct statement by a superuser.

Two things the audit forced:
- **Two organizations legitimately carried a persona spelling as their classification** (a design studio typed `interior_designer`, a contracting company typed `contractor`). They are preserved under business-shaped names — `design_office`, `contractor_company` — inside the `USING` cast, since the new label is not a value of the old enum. An organization holding any *other* persona value stops the migration with an instruction rather than being assigned a guessed type.
- **`onboarding_progress.selected_account_type` held either taxonomy depending on the track** — the debt's last hiding place. Split into `selected_persona` + `selected_org_type`, mutually exclusive and track-consistent by CHECK. The union survives only as a TypeScript read-boundary type, because the registration *choice* genuinely spans both.

**Bug found and fixed en route:** `apply_account_upgrade` tested the persona VALUE for presence and raised *"verification subject has no identity row"*. Since Sprint 12 made the column nullable, a professional's persona is legitimately null until that function applies it — so Admin approval of every individual professional created after Sprint 12 was failing. It now locks and tests the ROW, as `request_account_upgrade` already did.

### B–G — Salesperson affiliation
Migration `20260815090002`. Canonical rule: **a Salesperson's personal account is usable immediately; a showroom's Sales tools need an ACTIVE affiliation with that showroom.** Account status, profile completeness, personal verification, showroom affiliation and showroom verification are five states that move independently and are never merged into one number or badge. Verification is not an activation gate anywhere.

- **Showroom on Aladdin** → `organization_join_requests`. Search returns only the approved public directory columns (min 2 chars, capped, includes `pending_verification` showrooms — hiding unverified ones would push their staff into referring duplicates of businesses already present). An Owner/Manager of *that* organization decides, on the existing People surface, under the existing `org.members.manage` capability. No second permission architecture.
- **Showroom not on Aladdin** → `organization_referrals`. Submitting creates nothing; an Admin reviews it on the existing verifications surface and prefers **linking** to an existing organization (exact case/whitespace-insensitive match auto-links; a trigram shortlist is shown for the human's judgement) over creating a duplicate. Company name stays non-unique — two real showrooms may share one.
- Both approvals converge on `app.membership_grant_sales`, so "approved" means one thing and a returning salesperson reactivates their existing membership row instead of accumulating duplicates.
- **The owner question, answered explicitly:** the model has no invariant requiring an organization to have an owner (`assert_not_last_owner` protects one that exists; nothing demands one exist). So a referred showroom is created with its primary branch and the referrer's **Sales** membership and **no owner membership at all** — a platform-managed business, claimable later. No ownership is faked, and `created_by` is the reviewing Admin rather than the referrer, because that column feeds the creator RLS policy and would read as ownership.
- **Attribution only** (part G): `organizations.source` + `organizations.referred_by_user_id`, write-once by trigger. No wallet, balance, leaderboard or reward calculation — a reward paid on a mutable field is paid to whoever wrote last.

### H–M — Personal home product pass
The UAT findings traced to two concrete facts: the shell capped content at 900px, and the `h1` used `text-title` (1.25rem, 1.4× body). Both were reaches for the wrong end of an existing scale rather than missing tokens.

- Content column 900px → **1120px**; page title `text-title` → **`text-headline`** (2rem); identity + real actions lead; completeness and verification become a compact secondary strip at the end, still separate from each other and never averaged into an "account health" figure.
- **Consumer** leads with the project brief — real data this account owns — and the three prominent "coming soon" cards collapse to one footnote. `Add a business` stays available: a consumer may own a business without becoming a second user.
- **One professional structure** serves all five personas with persona-aware content. The Salesperson variant adds the affiliation panel, which reports a *connection*, never an account state.

### Validation
- frontend typecheck ✅ · lint ✅ (0 errors, 0 warnings) · unit **204/204** ✅ · bilingual parity gate ✅
- `supabase db reset` ✅ from clean with both seeds · pgTAP **729/729** ✅ across 29 files (79 new in `28_persona_sales_affiliation_test.sql`, covering all fourteen required DB acceptances)
- Targeted production Playwright — see the Runtime State snapshot for the measured counts. Repo-wide E2E, Lighthouse and the full persona matrix deliberately **not** run; this is not the final Integration Gate.
- No `.pen` file touched.

### Rollback
Two migrations and three commits on `feature/pilot-personal-sales-readiness`; `main` @ `e7fc5e0` is untouched. Reverting the type-separation migration is **not** a simple `git revert` — it changed column types and dropped an enum, so a down-migration would have to recreate `account_type` and re-cast four columns. The safe rollback is `supabase db reset` to the previous migration set on a local/staging database; nothing has been applied to production.

---

## 2026-08-15 — Sprint 14: Showroom MVP Completeness

**Branch:** `feature/showroom-mvp-completeness` (from `main` @ `678ba32`) · **Migration:** `20260816090001` · No `.pen` change.

**Goal:** make the Showroom/Dealer the strongest, most complete MVP account — audit the implemented
surfaces against the supplied reference images, reorganize the IA, raise UI quality, add the missing
modules.

### Audit first (the required first step)
Full write-up: [`../frontend/sprint-14-showroom-mvp-completeness.md`](../frontend/sprint-14-showroom-mvp-completeness.md).

The reference images arrived as a loose `showroom/` folder at the repo root with no home; there was
no existing reference-asset convention under `UI-UX/`, so they moved unmodified to
**`UI-UX/references/showroom/`**.

Two findings shaped everything after:

1. **The "طلباتي / مشترياتي" confusion was not a labelling bug.** `/b2b/rfqs` and `/b2b/quotations`
   each rendered the buy side and the sell side stacked in one page, so *no* label could be correct
   for both halves. Renaming would have moved the ambiguity, not removed it.
2. **Several reference patterns contradict the approved product direction** and were deliberately
   NOT copied, with the reason recorded rather than left implicit: points/rewards tiers (no such
   model, and Sprint 13 kept referral attribution *without* rewards), add-to-cart on product cards
   (Aladdin is consultation-first, explicitly not a cart marketplace), supplier/technician star
   ratings (no ratings model), paid-membership card (no subscription model), and "add new
   supplier/technician/institution" buttons (these are directories of real registered organizations
   and people — creating one from the buyer side would fork business identity).

### What shipped
- **IA:** eleven flat nav peers → five capability-derived sections (Overview · Buying · Network ·
  Selling · Business); empty sections drop rather than render. Renamed `rfqs`→`purchaseRequests`,
  `quotations`→`offers`, `organization`→`team`. **Route paths unchanged** — the ambiguity was in
  structure and labels, and renaming paths would churn every detail route, back-link and spec for
  no user-visible gain.
- **Perspective separation** on RFQs, Quotations, Orders and Projects: one side leads, the other is
  a tab shown only to an organization that holds that role or has records on that side.
- **Six new modules:** Suppliers, Institutions (one component, two org-type slices), Technicians,
  Saved products, Reports & analytics, Settings. Dashboard rebuilt buyer-first with a
  "What do you want to do today?" ramp; Projects strengthened.
- **One canonical UI set** — `data-table` (semantic table ≥ tablet, stacked cards below, from the
  same column definitions), `stat-tiles` + `TabLinks`, `filter-bar`, `breakdown`. The per-feature
  list components were rewritten onto it rather than kept alongside it.

### Three defects the browser caught that the type system could not
- **Directory ACL destroyed.** Adding `persona` changes the function's return type, forcing
  DROP+CREATE — which drops the ACL. The first version reasserted only the REVOKE, so the
  `security_invoker` view had no executable reader and Suppliers/Technicians/Institutions returned
  **42501 for every caller**, anon and authenticated alike.
- **Mobile lost eleven modules.** Grouping the nav while keeping a five-item bottom bar silently
  made Projects, Team, Reports and Settings unreachable on a phone. Fixed with a **More sheet**
  carrying the same sections as the desktop rail — not by editing the test that caught it.
- **Self-listing dead end.** A business appeared in its own Suppliers directory, where the only
  action leads to "this is your own product".

### Validation
- frontend typecheck ✅ · lint ✅ (0/0) · unit **208/208** ✅ (incl. rewritten `nav/modules.test.ts`) ·
  bilingual parity gate ✅
- `supabase db reset` ✅ from clean, both seeds · pgTAP **729/729** ✅ across 29 files
- Playwright `showroom-mvp` + `orders-projects`: **21 passed / 0 failed / 0 retries**, desktop and
  Pixel 5, English and Arabic
- **Attribution done honestly:** two `sales.spec.ts` failures were verified **pre-existing on
  `main`** by checking out `678ba32` and re-running; a third is a cold-build flake in an untouched
  module. **pgTAP must run from a clean reset** — a preceding Playwright session leaves sales rows
  and capability grants behind that fail two unrelated files.

### Rollback
One migration and three commits; `main` @ `678ba32` untouched. Reverting `20260816090001` drops
`saved_products` and its RPCs and restores the seven-column profile directory — the two pgTAP
approved-column guards must be reverted with it.

---

## 2026-08-15 — Sprint 14 acceptance: Showroom workspace loading latency

Manual review reported the Showroom workspace loading "noticeably too slowly". Scoped to the
Sprint 14 routes only; **PR #23 not merged**.

### Measured first, so the fix aimed at the real cost

Local Supabase, seeded demo data, identical harness for every number (time to last byte, medians of
5–7 samples per route).

| Mode | Cold (first hit) | Warm (repeat) | In-app RSC nav |
| --- | --- | --- | --- |
| `next dev` | 1.0 s – 27 s, wildly variable | 458–715 ms | 282–486 ms |
| `next build && next start` | 150–340 ms | 160–221 ms | 156–221 ms |

The dev cold figures are **on-demand webpack compilation, not a product regression** — the same
route drops from 27 s to sub-second on its second hit, and production never pays it. Production warm
render was already ~185 ms.

**The real finding came from a decomposition, not from the route table.** A B2B page with ONE data
query cost 178 ms; the dashboard with NINE cost 195 ms; the framework floor is 15 ms. So ~160 ms of
every Showroom page was fixed identity/workspace-context cost and the page's own data was nearly
free. Counting Supabase round trips per render (Kong access log) showed why: `2x /auth/v1/user`,
`2x rpc/my_workspaces` — **the layout and the page each resolved the workspace context
independently**, in a five-deep sequential chain, on every navigation.

### Root causes and what changed

1. **Context resolved twice per navigation, five hops deep** — the dominant cost on EVERY route.
   `getServerSupabase`, `loadWorkspaces`, `loadWorkspaceContext` and `getPageContext` are now
   `cache()`d per render, so layout and page share one resolution; `getUser()` and `my_workspaces()`
   start together instead of chaining, as do the capability and branch reads. Request-scoped
   deduplication only — no cross-request or cross-user caching, and RLS still governs every read.
2. **Dashboard fetched record sets to read `.length` off them** — up to 100 RFQs, 100 quotations,
   100 orders and the whole joined shortlist, for four numbers and two five-row panels. Panels now
   ask for five rows *and* the exact count in one request; the tiles with no panel behind them are
   head-only counts. Lead labels read the customers those leads name, not the org's 500-row book.
3. **Reports read the same order set twice** — `topSuppliers` re-fetched what `purchaseSummary`
   already had; folded into one read (3 order reads → 2 across the page).
4. **Technicians ran the directory list three times**, one run byte-identical to the table's own
   query, purely for two tab counts; now two head counts.

### One optimization was measured and REVERTED

Replacing the directories' single two-column count query with per-tile `head` counts turned one
request into six and made `/b2b/suppliers` **slower** (167 ms → 209 ms). Round trips cost more here
than the columns they save. Reverted to the single narrow read, with the reasoning recorded in the
function; the scale answer is a `group by` aggregate in the database, which is a migration this page
does not need yet.

### `force-dynamic` kept

Every B2B route reads cookies for auth and org context, so Next.js requires dynamic rendering
regardless. The declarations were left in place (and the dashboard's now says why): they cost
nothing and they state that these panels must never be served from a shared cache.

### UX

Only `b2b/loading.tsx` existed, so every route flashed a dashboard-shaped skeleton before becoming a
table. Added `page-skeletons.tsx` (list / grid / panel archetypes, built from the existing
`Skeleton` primitive — no new design language) and a `loading.tsx` per Showroom route. Verified in
the browser: every route's prefetch payload carries its own `aria-busy` skeleton.

### Result

| Route | prod warm before | prod warm after |
| --- | --- | --- |
| median of all 11 | 185 ms | **168 ms** |
| `/b2b/reports` | 193 ms | 187 ms (14 → 12 round trips) |
| `/b2b/settings` | 178 ms | 168 ms |
| `/b2b/projects` | 185 ms (p95 460) | 161 ms (p95 173) |
| `/b2b` | 197 ms (p95 426) | 221 ms (p95 279) |

`/b2b`'s median is unchanged-to-slightly-worse **at seed scale** — with one record per table there
is no payload to save, so the count queries only add statements. The change is deliberate anyway:
it makes the dashboard's cost flat as a real showroom's records grow, where the old shape grew with
them. Real-browser production navigation measured 142–194 ms per route.

### Validation
- frontend typecheck ✅ · lint ✅ (0/0) · unit **208/208** ✅
- Playwright `showroom-mvp`: **7 passed / 1 skipped** desktop **and** **7 passed / 1 skipped**
  Pixel 5 (each project skips the other's viewport-specific test) — 0 failures
- Dashboard counts verified against the database with temporary fixtures (7 RFQs across four
  statuses, 3 shortlisted): tiles read 5 open / 3 saved, panel showed the 5 open rows and excluded
  draft and closed. Fixtures removed afterwards.
- Full-repo performance gate deliberately NOT run (out of scope for this acceptance).

### Rollback
One commit on `feature/showroom-mvp-completeness`, frontend-only, no migration. Reverting it
restores the duplicate context resolution and the list-for-count dashboard reads.

---

## Sprint 14 — Showroom product-completeness pass (2026-08-15)

Branch `feature/showroom-mvp-completeness` (PR #23). Not a new sprint: depth, usability, analytics
and client-presentable quality on top of the module structure Sprint 14 already established.
Reference set: `UI-UX/references/showroom/`. No `.pen` file touched.

### The finding that mattered

The Showroom modules were not sparse because of the components. `app._organization_public_directory()`
filters on `is_verified`, and **every** pilot organization was seeded `is_verified = false` (with every
pilot profile `hidden`) specifically so global `count(*)` assertions in pgTAP stayed frozen. Distributors,
Institutions and Technicians were therefore **structurally empty** for the acceptance account no matter
how good their UI was. Freezing global counts in tests had made the seed untouchable, which made the
product undemonstrable.

Fixed by scoping the two most brittle assertions to the record under test (`where id = …` /
`where display_name like 'Nadia%'`) instead of a global count. Those assertions now prove *more* — the
specific org/person leaves the directory — and stop blocking seed growth.

### Acceptance account

Switched from Delta Interiors Studio / Org A to the real Showroom/Dealer org, **Cairo Ceramics
Showroom** (`hana@example.test`), in both manual UAT and the e2e suite. Org A is a supplier and Org B a
design office; testing the buyer-first showroom IA through them only ever proved the pages render empty.

### Seed (deterministic, synthetic)

Extended `seed-pilot.sql`: 5 verified counterparties (3 distributors + 2 institutions) with owners,
branches and published catalogues; 7 listed professional profiles; 12 purchase requests, 10 offers,
7 orders (**EGP 1,103,100** over 6 months), 5 projects, 8 shortlisted products, and a sell-side chain.
Product imagery is 12 local SVG **material swatches** under `frontend/public/demo/products` — a
finishing catalogue is a catalogue of surfaces; no external host, no licensing question, deterministic.

The showroom's sales book was split into `seed-showroom-sales.sql` (also in `config.toml` sql_paths).
The e2e global setup truncates the four sales tables before every run; while that data lived inside
`seed-pilot.sql` the truncate silently deleted it for good, leaving the acceptance account with empty
pipeline panels after any e2e run. Global setup now re-applies that one file, from the same source of
truth as `db reset`.

### Terminology

User-facing **Supplier → Distributor / المورّد → الموزّع** across every surface, applied to message
VALUES only (keys, `{supplier}` placeholders, routes, columns and RPC identifiers are internal and
unchanged). `showroom_dealer`'s Arabic label moved to "معرض / تاجر" so it no longer collides with the
new meaning of موزّع. No schema terminology migration.

### Charts — hand-written, no new dependency

`components/ui/charts.tsx`: trend line, donut, ranked bars, funnel. Inline SVG renders on the server,
ships no JavaScript, and inherits the theme because its fills are token variables. Required a
categorical palette, added through governance as `--series-1…6` + `--chart-grid` in `tokens.css`
(both themes, every value an existing brand primitive) and exposed as `series-*` in Tailwind. Every
chart is `role="img"` with an `sr-only` transcript of its actual values; colour is always a second
channel behind a text label.

### Analytics data path

One additive migration (`20260817090001`): `order_category_spend` resolves order value to product
category through the quotation lines an order was created from — the only honest link, since an order
line is a frozen snapshot carrying no `product_id`. Verified exact: the category split sums to the
order total to the piastre. `order_list` and `project_list` gained appended columns (requester branch;
branch + order value) so branch filtering and project value are real rather than approximated.

### Defects found and fixed during browser review

- `DataTable` clipped columns wider than their container (`overflow-hidden` with no scroller) — inside
  a half-width dashboard card it hid the money column outright. Now scrolls within its own wrapper.
- Money in a `StatTile` overflowed the two-column mobile grid and pushed the page sideways (23px).
  Tiles now use the compact money format, with `truncate` as a guard.
- `Projects` showed a branch column that was always "—" on the executing tab (it is the *client's*
  branch, which this caller cannot name). Column is offered only where it resolves.
- Arabic mixed numeral systems in one row (Arabic-Indic money beside a Latin `57%`). Added
  `formatPercent`; shares now match the values beside them.
- Fixture labels ("Nadia (Org B Owner)", "Hana (Cairo Ceramics Owner)") were reaching the client as
  display copy. Replaced with plain synthetic names.
- Team rendered **raw capability keys** (`org.manage`, `sales.read`) as chips. Replaced with localized
  work groups via `capabilityGroups()` — a display mapping only; authorization is untouched.

### Deliberately NOT built

No ratings, no availability, no professional phone numbers, no geographic map, no project
percentage-complete, no product price, no company location — none of those exist in the model, and a
directory that invents them is worse than one that admits what it knows. No billing / notifications /
integrations in Settings.

### Validation
- frontend typecheck ✅ · lint ✅ (0 errors, 0 warnings) · unit **216/216** ✅ (incl. new
  `lib/org/roles.test.ts`, 8 tests, guarding that no raw capability key can reach the client)
- pgTAP **729/729** ✅ after a clean `db reset` (5 files reconciled to the enlarged pilot world)
- Playwright `showroom-mvp` **16 passed / 1 skipped** on chromium-desktop **and** chromium-mobile
- Real-browser UAT as Cairo Ceramics across all 13 acceptance routes, EN + AR

### Pre-existing failures, NOT caused by this pass (verified against a stashed baseline)
- `shared-onboarding.spec.ts:44` and `business-onboarding.spec.ts:56` — a chain of assertions left
  stale by an earlier sprint's onboarding copy rename. Three of them were repaired here (the specs had
  to be touched anyway); the remainder are further down the same flow and are out of this pass's scope.
- `pilot-uat-round-1.spec.ts:64` — two "Pending review" badges on the personal `/home` trip a
  strict-mode locator. Fails identically at HEAD.

---

## 2026-08-17 — Staging cloud audit & catalog view hardening

Short audit of the ACTUAL hosted staging state after the owner's manual Vercel / Supabase / Resend
changes. Scope was deliberately narrow: verify live state, fix only confirmed blockers.

### Verified as already correct (no change made)
- Hosted staging migration parity is **exact** — 28/28 local migrations applied remotely, zero drift.
- Vercel project `aladdin-staging` is `framework: services`, one root `vercel.json`, no per-service
  `vercel.json` and no `.vercel` overrides. Latest production deployment READY on `1c6b002`
  (`lambdaRuntimeStats: nodejs 4, python 1` — both services genuinely deployed).
- `/api/health`, `/api/backend/health`, `/auth/sign-in` and `/` all return 200 anonymously.
- Vercel holds **only three env vars**, all `NEXT_PUBLIC_*` (Production + Preview). No service-role
  key, no Resend key, no backend secret is stored on Vercel at all. `SUPABASE_SERVICE_ROLE_KEY` is
  `.optional()` in `frontend/src/lib/env` and referenced by zero runtime modules, so its absence is
  correct rather than an oversight.
- No secret-shaped value in the rendered HTML or any JS chunk; nothing secret-shaped in Git.
- Deployment Protection = Vercel Authentication, `all_except_custom_domains` (previews protected,
  production alias public). Left as-is.

### Fixed — `public.catalog_published_products` (Advisor rule 0010, CRITICAL)
Created `with (security_invoker = false)` in `20260810090001` (NOT edited — forward-only migration
`20260817100000_catalog_view_invoker_hardening.sql`).

The flag could not simply be flipped: the view joins `products` to `organizations`, and under invoker
rights the `organizations` half collapses to the caller's own orgs, silently emptying the cross-tenant
marketplace. But the definer rights were only ever buying the supplier's **public identity** columns —
policy `products_select_published` already grants every authenticated caller cross-tenant SELECT on
`status='published' and deleted_at is null`, byte-for-byte the view's own filter.

So the fix applies the established public-directory pattern (`20260805100000`) at the narrowest
possible scope: the view becomes `security_invoker = true` and reads `products` under the caller's own
RLS, and **only** the supplier-identity half moves into `app._catalog_supplier_identity()` — SECURITY
DEFINER, `search_path` pinned empty, four approved columns, PUBLIC execute revoked, EXECUTE granted to
`authenticated` only. An `exists (published, non-deleted product)` clause keeps the set of revealed
organizations exactly equal to what the old view revealed. Dependent `public.saved_product_list` was
dropped and recreated verbatim (explicit drop, not CASCADE).

Net effect: products RLS is now genuinely enforced instead of bypassed, so a future policy narrowing
product visibility is honoured here automatically.

### Validation
- clean `supabase db reset` ✅ · pgTAP **747/747** ✅ across 30 files, including the pre-existing
  catalog assertions in `23_catalog_rfq_quotation_test.sql` (cross-tenant published visible, draft
  hidden, supplier identity resolves) and new `29_catalog_view_invoker_hardening_test.sql` (18 tests)
- Advisor rule 0010 replicated as SQL over `pg_class.reloptions`: **zero** SECURITY DEFINER views
  remain in `public` / `graphql_public`
- `EXPLAIN ANALYZE` on the rebuilt view: hash join, function scanned once (not per-row), index scan on
  `ix_products_org_status` — no correlated-call pathology
- No frontend/backend code changed, so typecheck/lint/E2E were not rerun (view contract is identical)

### Flagged, not changed
- Backend health reports `"env":"local"` (APP_ENV unset on Vercel). Safe for a health-only service;
  clean up when the first real backend endpoint lands rather than provisioning secrets to change a
  string.
- FastAPI is currently request-driven only and appropriate as deployed. **Boundary to hold:** the
  planned AI/OCR/RAG/document work must not become blocking HTTP work inside these request handlers.
- Hosted Supabase SMTP/Resend settings and the hosted Magic Link template are dashboard-only state and
  cannot be read with the repo's authenticated tooling — listed as manual owner checks.

---

## 2026-08-17 — Sprint 15: shared SUPPLY-SIDE B2B workspace (Distributor · Manufacturer · Importer)

Branch `feature/supply-side-b2b-mvp`. Reference set: `UI-UX/references/Distributor/` (12 screens,
now tracked, matching the existing `references/showroom/` convention). No `.pen` file touched.

### The audit finding the sprint turned on
`listRfqs`, `listQuotations`, `listOrders` and `listProjects` have **always** taken a side parameter
(`"requester" | "supplier"`), and every commerce record names both parties. The supply side was never
missing from the backend — it was buried as a secondary tab behind a buyer-first IA built for the
Showroom. So this was not "build a second app"; it was "make the seat a first-class derived property".

Reference → Aladdin mapping: Dashboard/Products/Quotes+Orders/Analytics/Sales reps → REORGANIZE or
IMPLEMENT over existing modules · "New Opportunities" → the existing RFQ domain presented as incoming
demand, **no new marketplace domain invented** · customer network → new `/b2b/buyers` · Messages,
Reels, invoices/collections, wallet, commissions, carrier tracking, Egypt map → **DEFERRED, not faked**.

### What was built
- **`lib/workspace/supply-side.ts`** (pure, 11 unit tests) — `commerceStance(orgType)`, `supplyVoice()`.
  `OrgContext` gained `orgType` at **zero extra reads** (the workspace entries already select it).
  Stance is a PRESENTATION DEFAULT: it grants no authority, hides no module, never touches `users`.
- **One shared sidebar, two orderings.** `lib/nav/modules.ts` now returns stance-ordered sections;
  the commerce trio keeps the same hrefs/gates and swaps labels (Incoming demand / Quotations /
  Orders). `SidebarShell`, its three display modes, RTL geometry, the mode cookie, tooltips and the
  mobile sheet are **unchanged and shared** — no Showroom/Distributor split exists.
- **`CardRail` reused as-is** for the dashboard KPI group and quick actions. No second carousel.
- **Supply dashboard** (`features/home/supply-dashboard.tsx`), sibling to the extracted
  `buyer-dashboard.tsx`; `/b2b/page.tsx` is now a thin stance selector.
- **`supplySummary()`** — one call covering tiles, funnel, trend, top products and top customers from
  three list-view reads plus one conditional line-item pass. Deliberately NOT `purchaseSummary` with
  columns swapped; the seats are asymmetric (see the type's doc comment).
- **Products** rebuilt on shared `DataTable`: KPI rail, status tabs, search + category filter, media,
  and per-product **demand** (`productDemand`, counted per REQUEST not per line).
- **`/b2b/buyers`** — customer network from `customerOrganizations()`. Every figure counts records the
  caller is a party to; the only counterparty columns come from the hardened public directory.
  Unlisted customers are MARKED, never dropped.
- **`SupplyReport`** leads `/b2b/reports`; the purchasing report stays below in full.
- **Team page** gained an honest roster KPI strip (zero extra reads). The reference's per-rep sales
  TARGETS and leaderboard were refused — no quota/commission model exists, and a leaderboard built
  from fiction would be used to manage real people.

### Deliberate refusals (each has a concrete reason, not a scope preference)
No stock/warehouse/reorder/margin on Products · no Egypt sales map (`locality_id` has no locality
table and no coordinates) · no AI "smart insight" · no invoices/collections/wallet · no carrier
tracking on fulfilment (order + project state only) · no growth badges anywhere (no comparison period
exists) · supply-side report offers **no branch filter** because `requester_branch_id` is the BUYER's
branch and filtering by it would answer the question wrongly rather than not at all.

### Seed — `seed-pilot.sql` section 11
Sections 1-10 only ever reached the supply side as the far end of chains the showroom had already
FINISHED, so `submitted` RFQs, undecided quotations and in-progress orders were all unreachable and
each org had exactly one customer. Section 11 adds commerce **between businesses that already exist**
— no new orgs, people, branches or memberships — plus one published and one draft product each.
Result per acceptance account (published/draft/awaiting/undecided/active orders/completed/customers/projects):
Distributor 3/1/**3**/1/2/2/**3**/1 · Manufacturer 3/1/2/2/1/1/2/1 · Importer 3/1/2/2/1/1/2/1.

Acceptance accounts: `rania@example.test` (Suez Paints, Distributor) · `mahmoud@example.test`
(Alexandria Glass, Manufacturer) · `fady@example.test` (Cairo Sanitary Ware, Importer).

### Validation (feature-first, as scoped)
typecheck ✅ · lint ✅ · vitest **254/254** ✅ · clean `supabase db reset` + pgTAP **747/747** ✅
(seed change disturbed no fixture) · new `e2e/supply-side-mvp.spec.ts`: **31 desktop + 30 mobile** ✅
across all three org types, EN + AR, asserting real data, no console errors, no horizontal overflow,
all three sidebar modes with cookie persistence, the shared CardRail by test id, and that `Supplier`
never reaches user-facing copy · showroom regression `showroom-mvp` + `showroom-interaction`
**26/26** ✅ — the buyer seat is untouched.

Not run, per scope: full repository E2E, final cross-account integration gate, performance gate.

### One assertion corrected during validation, worth recording
The first spec demanded the purchasing trend CHART on a supply-side report. It failed for all three —
correctly: none of them has bought anything, so `TrendLine` renders its honest "no committed spend"
panel. The assertion was wrong, not the code, and was changed to assert the purchasing SECTION plus
that empty state. Demanding the chart would have been demanding the page draw data that does not exist.

### Unfinished / next
- Cross-account integration gate (Showroom publishes → RFQ → quote → accept → order → supply-side
  progresses → Showroom observes) is now manually testable end to end but was **not** run, per scope.
- `sellSummary()` is now redundant with `supplySummary()` on the seller path; it still backs the
  buyer-seat report's small sell-side card. Collapse the two when the buyer report is next revisited.

---

## 2026-08-18 — Pre-UAT shell + supply-side visual pass (`feature/supply-side-b2b-mvp`, PR #34)

One correction pass over the authenticated shell and the seller surfaces, on the same branch and the
same PR. **No migration, no schema change, no seed change, no RLS change.**

### Global shell
- **One shared `AppHeader`** replaces three drifting header bars (B2B · personal `/home` · Admin).
  Everything surface-specific arrives as a SLOT (`context`, `actions`), so there is no persona clone.
  It is deliberately NOT applied to sign-in / sign-up / OTP / onboarding — those keep their own
  minimal chrome and the standalone language/theme switches. **No notification bell**: no
  notification model exists, and a bell that opens nothing is a lie in the chrome.
- **Global search / command palette** (`Ctrl/Cmd+K`, click, Escape, ↑/↓, Enter). Two result families:
  navigation results are LOCAL (from the same `allowedNavSections` the sidebar draws from, so they
  are instant), record results are server-side, debounced 250 ms, request-id guarded, RLS-scoped,
  pinned to the active organization, and **capability-gated per entity group**. The gate is a pure
  module — `lib/search/scope.ts` — unit-tested against `lib/nav/modules` so search can never become a
  back door into a module the sidebar hides. Platform-admin destinations are gated by a
  SERVER-resolved role, never a client flag. A personal account issues no record query at all.
  Bounded: 6 rows per group, minimum 2-character query, `sanitizeSearchTerm` on every term.
- **Profile/account menu**: signed-in identity (display name + the ONE verified contact — the auth
  model verifies email OR WhatsApp, so an email row is not assumed), work context as read-only
  CONTEXT (not a second workspace switcher), profile + preferences links, AR/EN language,
  System/Light/Dark appearance, log out. Theme preference gained `system` with a blocking pre-paint
  script in `<head>` and a `ThemeSync` listener; one theme system, not two. Language and sign-out
  moved OUT of the header row into this menu on every authenticated surface.
- **Collapsed sidebar**: the floating hover caption is gone; hover/focus now lights the icon's own
  tile. `aria-label`, active state and every capability-derived module are unchanged. The caption was
  painting over page content and, in expand-on-hover mode, racing the reveal to show the same word twice.
- **CardRail**: one arrow click = exactly ONE card, measured from real adjacent-child geometry rather
  than `cardWidth × cardsPerView` (which on a wide desktop jumped to the end). RTL falls out of the
  same measurement; six unit tests cover both directions and a mid-rail position.
- **Scrollbars, globally**: stepper arrows removed, dark-mode track/thumb tokenised, Firefox served
  via `scrollbar-width`/`scrollbar-color`. **The trap:** Blink IGNORES every `::-webkit-scrollbar-*`
  rule the moment `scrollbar-width` or `scrollbar-color` matches the element — setting both, the
  obvious "belt and braces" version, silently disables the arrow removal. The standard properties are
  therefore fenced behind `@supports not selector(::-webkit-scrollbar)`.

### Supply-side visual fidelity (reference: `UI-UX/references/Distributor`, structure only)
New shared, server-safe `components/ui/workspace-layout.tsx`: `PageHead` (banded head + module
glyph), `KpiStrip` (ONE bordered instrument with hairline seams), `WorkPane` (wide working column +
narrow context column), `Panel`/`PanelRow`, `NextSteps`, `Band`. `PageHeader` is now a thin adapter
over `PageHead` and moved out of the `"use client"` module so pages can pass a glyph; `StatTiles`
gained `layout="strip"`. The supply dashboard was rebuilt to the reference SHAPE — banded head, five
KPIs (not nine railed tiles), a demand queue with a status/catalogue context column, a performance
band, and a real next-steps row. RFQs/quotations/orders gained a real status donut beside their
tables. Reports (both the buyer strip and `SupplyReport`) moved from the rail to the strip.

**Still deliberately absent, each because no model backs it:** wallet · invoices/collections · Reels ·
chat/messages · carrier tracking · maps · quotas · warehouse/ERP · growth badges (no comparison
period exists in the database).

### Two real defects found and fixed during validation
1. **The language switch never re-rendered the page.** `revalidatePath` clears the server cache but
   does not pull a fresh RSC payload for the ROOT layout, which owns `<html lang>`/`<html dir>` — so
   the cookie flipped, `dir` flipped imperatively, and every string stayed in the old language: an
   RTL shell full of English. Both language controls now reload the document. This was pre-existing
   (it is behind the long-standing `sales.spec` language-switch failure), not introduced here.
2. **`truncate` on a KPI value is a correctness bug, not a layout one.** `EGP 289,600.00` clipped
   mid-string renders as a perfectly plausible smaller number. The strip's value now wraps, and
   money on a KPI is formatted compact at the caller.

### Validation
typecheck ✅ · lint ✅ (0/0) · vitest **266/266** ✅ (new: `lib/search/scope`, rewritten `card-rail`,
extended `sidebar-shell`) · new `e2e/global-shell-uat.spec.ts` **16 passed** across desktop + Pixel 5
(Distributor AR, Manufacturer EN, Importer AR, collapsed-rail hover, one-card rail, header search +
account menu, locale switch, personal `/home` palette exposing no business records, Admin gating,
non-staff never offered Admin, mobile) · regression `supply-side-mvp` + `showroom-mvp` +
`showroom-interaction` **122 passed** after four assertions were updated to the intended new
behaviour (no collapsed tooltip, KPI strip instead of the dashboard rail, language control now in the
account menu, Reports money-figure check rewritten to assert the FIGURE rather than the container).
Real-browser review as `rania@example.test` in Arabic, light and dark.

Not run, per scope: full repository E2E, Lighthouse/performance, pgTAP (no schema or RLS change).

### Unfinished / next
- `/b2b/settings` still carries the binary `ThemeSwitch`, which cannot express "System". Harmless
  (same cookie, same action, and it now reads the live theme) but worth reconciling with the account
  menu's three-way control next time settings is touched.
- The reference's per-product media/thumbnails are placeholders; no image pipeline exists yet.

---

## Session · Visual UAT round 2 — global shell + Pilot scope
**Branch** `feature/supply-side-b2b-mvp` · **PR** #34 (updated, NOT merged)

Seven product-wide findings from UAT round 2. Discovery was deliberately scoped to the shared
components named in the brief — no second repository audit.

### Dark mode rebuilt on a neutral ground (the largest change)
The dark theme was painted on **Basalt**, which is a BRAND colour — a cool blue-black stone that is
right for the Aperture mark, the auth panel and every modal scrim, and wrong as a workspace ground.
At `#0e1113` it is close enough to pure black that a full-height sidebar and an empty table region
both read as dead space, while the jump up to `#1b2226` was large enough that every card looked like
it was floating in a hole.

A new **Carbon** primitive ramp is now the dark ground: neutral (no blue cast), starting at charcoal
rather than near-black, stepping a few points of lightness at a time. Borders sit only just above the
surface they divide — that is what removes the drawn-grid look — and contrast is carried by the TEXT,
where the ratios actually have to hold (`15.7 / 7.7 / 4.8 : 1` on both canvas and surface). Basalt is
untouched; the brand does not move.

**Shadows are now theme-aware tokens** (`--shadow-raised` / `--shadow-card` / `--shadow-overlay`,
mapped onto Tailwind's `sm` / `card` / `lg`). The old `shadow-card` was one fixed warm near-black at
4%, tuned against Limestone and invisible on a charcoal ground — which is the real reason dark cards
had no edge and dropdowns did not lift off the page. Overriding Tailwind's own `sm`/`lg` is
deliberate: every menu, popover and rail in the product already reaches for those names.

Light mode is unchanged (verified: `body` still resolves to `#f4f1ea`).

### CardRail — the defect was consecutive clicks, not the step size
One card per click was already correct **at rest** (a previous session replaced the pager arithmetic
with geometry). What was still broken was clicking faster than the smooth scroll animates: 150ms in,
the cards are at drifting intermediate positions, so a second click concluded that "the next card
from here" was the one the first click was already travelling to, and commanded a move that merely
finished it. **Three fast clicks advanced one card.**

The rail now holds the travel distance it COMMITTED to and reasons about which card is next from
where it is *headed*, while still measuring the distance it commands from live geometry (which is the
frame `scrollBy` works in). The commitment is released on arrival and on any user-driven scroll
(wheel / touch / pointer / keys), so an arrow can never fight a swipe. The rail's own scroll-padding
is now read rather than assumed, so a card lands on its snap position instead of 4px past it and
drifting further with every click.

### Invitations by EMAIL or PHONE (schema + RPC change)
The people a showroom or distributor needs in their workspace — a branch salesperson, a fitter, a
driver — are on WhatsApp and frequently have no work email. `organization_invitations` now carries a
`phone` column, `email` is nullable, and **exactly one** is set per row (`ck_invitation_contact`), so
acceptance always has one rule to check.

**Nothing claims a message was sent that was not.** Email invitations reuse the existing email path.
There is no SMS/WhatsApp sender configured here, so a phone invitation is created, tokenized, and the
link handed back with a one-press copy and copy that says plainly: *"we don't send text messages yet
— copy this link and send it on WhatsApp or however you normally reach them."* No new paid provider
was introduced, and tokens are never logged.

**The acceptance rule, stated honestly.** An email invitation stays bound to its verified address. A
phone invitation binds to a confirmed phone WHEN THE ACCEPTOR HAS ONE — which starts protecting these
invitations the day WhatsApp OTP is enabled, with no further migration — and otherwise rests on the
unguessable single-use token, with a verified contact of some kind still required. That second branch
is a bearer credential and is documented as one in the migration header and pinned by a pgTAP
assertion, so weakening or tightening it later is a conscious decision rather than a silent drift.

**A regression introduced and caught in validation:** the first version of `invitation_create` put
`p_phone` third, which silently rebound every existing POSITIONAL caller — a branch uuid arriving
where a phone was expected. `20_account_registration_test.sql` went from green to 10 failures. The
parameter now goes LAST, and the migration also drops the intermediate 4-arg signature so a database
that ran the earlier version does not keep both overloads and fail every named-argument call as
ambiguous.

### Finance / accounting in Pilot: there was none to remove
Audited and confirmed: **no** invoice, collection, payment, receivable, wallet, payout, commission,
settlement or accounting module exists in this repository — no route, no nav entry, no table, no
i18n block. The Arabic strings quoted in the brief appear nowhere in the codebase; they are in the
Distributor REFERENCE screenshots, which were never built.

Two real vocabulary problems did exist and are fixed:
- `WalletIcon` was the glyph beside **order value**, **quotation total** and **project value** — the
  commercial figures the brief explicitly says to KEEP. A purse next to "total order value" invites a
  manager to look for a balance, a top-up and a payout that do not exist. Replaced everywhere with a
  neutral `MoneyIcon` (banknotes), and `WalletIcon` deleted so it cannot drift back into a value slot.
- One string named a finance artefact even while denying it ("No invoice or payment is created") —
  reworded in both catalogs.

### Header, theme switch, sidebar
- A direct **Light/Dark** switch now sits in the shared header, immediately before the avatar, at
  every width. It is a pair of segments rather than one toggle because a lone moon icon cannot say
  whether it means "you are in dark" or "press for dark", and either reading is common enough that
  half the audience would read the current theme backwards. It owns **no state**: both it and the
  profile menu now write through one `applyThemePreference` helper and one cookie, and the menu keeps
  the full System/Light/Dark preference.
- The B2B header's workspace switcher now shows the organization's **user-facing type** under its
  name (*Distributor*, *Showroom / Dealer*, …) from the `orgType` catalog. Never the internal
  `supplier` identifier; an unrecognized type renders nothing rather than a raw key.
- **Sidebar bottom control.** Two defects. It sat 4px inboard of the navigation icons because its
  padding was set in `sidebar-shell` while the nav rows' was set in `workspace-nav`; both now derive
  from one `lib/ui/nav-geometry` module, so they cannot disagree by construction and Arabic is the
  mirror of English with no direction-specific rule. And per the round-2 follow-up it is now
  **icon-only in every mode, expanded included** — a control captioning a state the user can see is
  noise. The mode names live in the menu it opens; the `aria-label` still names the control AND the
  active mode.
  The trap worth remembering: icon-only must not become icon-CENTRED. An expanded panel is 15rem
  wide, so `justify-center` would have moved the glyph ~120px out of the column — trading a 4px
  misalignment for a far worse one. The row keeps its start inset and simply has nothing after the
  icon.

### Validation
typecheck OK · lint OK (0/0) · vitest **301/301** (4 new CardRail regressions incl. mid-animation
consecutive clicks, boundary, and manual-scroll release; 2 new sidebar assertions incl. the inverted
icon-only contract) · pgTAP `20_account_registration` and new `30_invitation_contact_channel`
**16/16**, both re-run on a **from-scratch database** (all migrations replayed in order + all three
seeds).

Real-browser acceptance (Chrome, local dev): Distributor `rania@example.test` AR+EN, dark and light —
header theme switch, org type in the header, invitation Email/Phone with a real phone invitation
created end-to-end (`+201002003040` stored normalized, no email, pending) and shown masked as
`+20•••40`; Showroom `hazem@example.test` — CardRail proven one-card-per-click **and** one-card-per-
click when clicked 90ms apart mid-animation, in BOTH directions, with the boundary arrow disabling
correctly and no page overflow; sidebar icon column measured at **33.5px for the control and all 17
nav icons** in LTR and **1444.5px** in RTL, in expanded, collapsed, and mid-hover-reveal.

**Environment notes for the next session:** `supabase db reset` fails on this machine — the CLI times
out reaching `127.0.0.1:54322` even though the container is healthy, and on one run it dropped the
database and left the `auth` schema a stub. Recovery: apply migrations via
`docker exec -i supabase_db_aladdin psql`, then `docker restart supabase_auth_aladdin` so GoTrue
re-runs its own auth migrations, then load the seeds. Also: `pnpm dev` and Playwright's `next build`
share `.next`, so running both concurrently poisons the build with a `Cannot find module './NNNN.js'`
— stop dev and `rm -rf .next` first.

### A third defect, found by the new e2e assertion
The e2e test written for "do the two theme controls agree" failed on its first run, and it was right
to. The header switch and the profile menu each seeded local state from `<html>` once, at mount —
fine while only one is mounted, wrong the moment both are: change the theme from the header, open the
account menu, and the menu still showed the previous choice. Neither component owns theme state now;
`lib/theme/use-theme` subscribes to `<html>` via `MutationObserver`, `applyThemePreference` is the
only writer, and every reader updates in the same microtask. Also fixed while there: under `system`
the OS could change with the app open and nothing re-applied it, so a workspace left open past sunset
stayed light.

Final e2e: `global-shell-uat` **21 passed / 0 failed** across desktop + Pixel 5 (9 skipped are the
pointer/tablet-only rail and sidebar cases on the mobile project).

### Unfinished / next
- `/b2b/settings` still carries the binary `ThemeSwitch` that cannot express "System" — now a THIRD
  theme control alongside the header switch and the account menu. All three share one cookie and one
  helper, so it is correct, but it should be reconciled to the three-way control next time settings
  is touched.
- Phone invitations are bearer-token invitations until phone identity exists. The matching branch is
  already written and tested; enabling WhatsApp OTP turns it on with no migration.

## Session · One icon hover state across all three sidebar modes
**Branch** `feature/supply-side-b2b-mvp` · frontend only, no schema change

The lit icon tile (`group-hover:bg-surface-2 group-hover:shadow-sm group-focus-visible:bg-surface-2`)
existed only behind a `narrow &&` guard, so it was a COLLAPSED-only affordance. Expanded answered a
pointer with a row tint alone, and expand-on-hover answered both ways inside one gesture — the panel
flips 3.5rem→15rem under a cursor that never left the icon, so the icon's own cue appeared and then
vanished mid-reveal. The brief was to reuse the existing state, not invent a second one.

- `lib/ui/nav-geometry` now exports **`NAV_ICON_HOVER_CLASS`** — the one definition of that state —
  and `navIconClass()` lost its `narrow` argument: the 36px tile is the icon's box in every mode,
  because the hover classes have nothing to paint without it.
- Both call sites (`workspace-nav` NavLink, `sidebar-shell` mode control) spread the same constant
  with no mode guard. The expanded row keeps its `hover:bg-surface-2/60` tint — the tile is additive.
- Consequence, deliberate: `navRowClass` expanded `py-2 → py-0.5` and `gap-3 → gap-1`. Height now
  comes from the tile in BOTH states (40px), which is what stops expand-on-hover jolting the list
  vertically as it opens; the tighter gap keeps the label's optical distance where the bare glyph put
  it, since the tile carries ~8.5px of its own side padding. Expanded rows 35px→40px, labels 9px
  inward. Per-mode column alignment is unchanged by construction — both call sites still ask the same
  functions. Cross-mode, the reveal now slides icons 14px instead of 5.5px (collapsed tile centre
  28px, expanded 42px); reducing it would need the expanded row's start inset, which
  `sidebar-shell.test.tsx` guards at `px-3`.
- Active items keep today's behaviour: the accent tile stays `narrow && active`, so an expanded
  active row still reads as a tinted row, not an accent tile.

**Validation:** `pnpm typecheck`, `pnpm lint`, `pnpm test` — 30 files / 307 tests green (three new
`sidebar-shell.test.tsx` cases assert the same class string reaches a nav icon and the mode control
in expanded, collapsed and hover, and survives a reveal). Not yet eyeballed in a real browser.

### Follow-up: the bottom control's tile was armed by the wrong element
Scoping the tile to the icon column was right; driving the CONTROL's tile from the row was not. The
mode control is `w-full` so its CLICK target matches a nav row, but unlike a nav row it has no label,
so `group-hover:` lit the 36px tile from anywhere along the footer — a pointer resting 200px away
over empty space made the bottom of the sidebar glow.

`lib/ui/nav-geometry` now exports the same paint under two triggers: **`NAV_ICON_HOVER_CLASS`**
(row-driven — correct for a nav link, whose label, icon and padding all navigate to one href) and
**`NAV_ICON_SELF_HOVER_CLASS`** (`hover:` on the tile itself). The control uses the self-scoped one in
all three modes; its icon colour moved from `group-hover:text-fg` to `hover:text-fg` for the same
reason. `group-focus-visible:` stays in BOTH constants on purpose: a span cannot take focus, so the
group it reads is the single focusable control that owns the tile — that is the control's own focus,
not an area-wide trigger, and dropping it would cost keyboard users a cue mouse users keep.

The button keeps `!narrow && hover:bg-surface-2/60`, so an expanded footer row still tints on hover.
That is the only feedback the full-width click target has left; if the target should shrink to the
tile, the tint goes with it. **Open decision, deliberately not taken here.**

**Validation:** typecheck, lint, 308 unit tests green — including a regression guard asserting the
control's icon carries no `group-hover:` in any mode, and an assertion that the two constants differ
only in trigger (identical declarations once the variant prefix is stripped). Tailwind emits
`.hover\:bg-surface-2:hover` and `.hover\:shadow-sm:hover` (verified against a real
`npx tailwindcss` compile of this config, not assumed). Still not eyeballed in a real browser.

### Follow-up 2: the control's ROW lost its hover state entirely
The open decision above was taken: `!narrow && "hover:bg-surface-2/60"` is gone, and so is the
button's base `hover:text-fg` (dead anyway — the control paints no text) and its now-purposeless
`transition-colors`. The button keeps `w-full`, so the CLICK target still matches a nav row; what it
no longer does is PAINT across that width. A nav row may tint on hover because its whole width is
label and icon; this row is a 36px tile followed by up to 200px of nothing, and tinting that emptiness
announced a control the pointer was nowhere near — the same defect as the group-driven tile, one
element out. All visible hover feedback now originates on the tile (`hover:` on the span). The
`focus-visible` ring stays: it is a keyboard affordance, not hover feedback, and it lands on the
button because the button is what takes focus.

**Validation:** typecheck, lint, **309** unit tests green. New guard asserts the control's own
className matches no `hover:`/`group-hover:` variant in expanded, collapsed or hover mode while still
carrying `focus-visible:ring-2`; the regex was checked against the removed rule so it fails if the
tint returns. Still not eyeballed in a real browser.

## Session · UAT round 3 — full-row nav hover + WhatsApp invitation hand-off
**Branch** `feature/supply-side-b2b-mvp` · **PR** #34 (updated, NOT merged) · frontend only

### 1. Navigation items highlight as a ROW again — and a dead opacity modifier is why they did not
A wide nav row now paints one subtle surface behind icon AND label, matching the supplied
references; the icon tile paints only on the COLLAPSED rail, where the 40px row IS the tile. Never
both — a tile inside an already-highlighted row draws a second box around the icon and splits one
target in two.

The row hover was not merely weak, it was ABSENT, and had been for a long time. `hover:bg-surface-2/60`
compiles to **nothing**: the semantic colours are `var(--…)` values with no `<alpha-value>` channel,
and Tailwind silently emits no rule for an opacity modifier on those. Verified twice — a real
`npx tailwindcss` compile of this config produces no `/60` utility at all, and in the running app a
CSSOM scan for `bg-surface-2\/60`, `bg-surface-2\/70` and `accent-solid\/15` returns **0 rules**. So
the fix is a real token: `--surface-hover` (light `#f1ede5`, dark `#1e2122`) sits one step short of
`surface-2`, mapped as `bg-surface-hover`, so hover whispers and the current row (`surface-2` + accent
marker + accent glyph) still reads clearly stronger.

**This is systemic and NOT fixed here (out of scope for this round).** Every `/xx` modifier on a
`var()` token across the app is dead in the same way — `admin-nav`, the sidebar mode MENU
(`hover:bg-surface-2/70`), profile menu, workspace switcher, tables, cards, and the collapsed ACTIVE
tile's `bg-accent-solid/15`. Each is an invisible state, not a broken build, which is why it survived
review. Fixing it properly means either more hover/active tokens or re-expressing the semantics as
channel triples so modifiers work — a design-system change that deserves its own pass.

The bottom mode control is unchanged and stays the exception: no row paint in any mode, hover only on
its own 36px tile (`NAV_ICON_SELF_HOVER_CLASS`), icon-only in all three modes.

### 2. Phone invitations: copy the link, or hand it to WhatsApp
The phone success state now offers exactly two actions — **Copy invitation link** and **Send via
WhatsApp** — over the honest hint ("nothing has been sent yet… you press Send there"). Email is
untouched, including its "Copy link" label, because its invitation really was dispatched.

`lib/contact/whatsapp.ts` builds a `wa.me` deep link and nothing more: no WhatsApp Business API, no
SMS gateway, no server call, no external service. It addresses the NORMALIZED number (E.164 with the
plus stripped — `inviteMemberAction` now echoes it back in its state) and carries a locale-aware
template with the REAL organization name and the ABSOLUTE invite URL, URL-encoded so the link's own
`?`/`&` and the newlines cannot become wa.me query structure. With no usable number it falls back to
WhatsApp's contact picker rather than erroring. The WhatsApp button is strictly a shortcut over the
copy path — the link stays selectable and copyable if WhatsApp will not open — and the token is
rendered, copied and drafted but never logged.

### Validation
`pnpm typecheck` · `pnpm lint` · targeted units (sidebar-shell 24, whatsapp 4, i18n 20, format) — all
green. Full E2E deliberately NOT re-run.

**Real browser (Chrome, local dev), confirmed visually:**
1. Expanded — hovering a nav item paints the whole row; active is clearly stronger. ✔
2. Expand-on-hover — after the reveal, same full-row highlight. ✔
3. Collapsed — icon tile lights, rail still coherent. ✔
4. Bottom control — pointer over empty footer paints NOTHING; pointer on the tile lights the tile. ✔
   (Verified in expanded/light; the collapsed re-check was blocked by the Next dev-overlay badge
   sitting over that corner, and the unit tests assert the wiring in all three modes.)
5. AR/RTL — mirrored, hover and active correct. ✔  6. Light + Dark — both. ✔
7. Phone invitation shows exactly "نسخ رابط الدعوة" + "الإرسال عبر واتساب". ✔
8. `wa.me/201002003040?text=…` — normalized number, real org name ("Zayed Home Showroom"), absolute
   `/auth/invite/…` URL, 3-line Arabic template, correctly encoded. ✔

**Environment note:** a `tailwind.config.ts` change needs a dev-server RESTART; touching
`globals.css` is not enough, and the utility silently stays missing until then.

### Follow-up: the scrollbar gutter is gone — thumb only
Global, both axes, both themes. The track was a permanent 10px stripe down the edge of EVERY scroll
container — the page, the sidebar, each table, dropdown and rail — and nested containers stacked
those stripes into seams that read as borders nobody drew. `::-webkit-scrollbar`,
`::-webkit-scrollbar-track` and `-track-piece` (Blink paints the piece above and below the thumb
separately, and omitting it puts the gutter back in some builds) are all transparent now, and
Firefox's `scrollbar-color` takes `transparent` as its track half. The `--scrollbar-track` tokens are
deleted rather than left unused, so nothing invites their return.

Unchanged on purpose: the 10px width (the bar still RESERVES its space, so nothing reflows when a
container becomes scrollable), the thumb colours and their hover/active step, the pill radius and the
2px transparent inset border, the hidden stepper arrows, and every scrolling behaviour.

Verified in Chrome: injected a deliberately over-flowing box and read it in both themes — horizontal
and vertical thumbs only, no track, no arrows, container surface showing through the gutter; plus the
real sidebar and page bars in light. typecheck, lint, 315 unit tests green.

## Session · One shell: full-width top header, sidebar beneath it
**Branch** `feature/supply-side-b2b-mvp` · **PR** #34 (updated, NOT merged) · frontend only

### The hierarchy was inverted, and the brand paid for it
The header used to be a child of the CONTENT column, so the sidebar was the page's top-level element
and the header a component of one region inside it. That is backwards — the header is global chrome,
the sidebar navigates the region below it — and it had consequences: the brand lived in the sidebar,
so a collapsed rail reduced the product's mark to a 26px glyph and a `brand` prop existed purely to
decide which component was drawing it.

Now, on **all three** authenticated surfaces (B2B workspace, personal `/home`, Admin console):
header → then a row of sidebar/rail + main. The header spans the viewport, always carries the mark
(a link to `/`), and `--app-header-h` (3rem) is a token because two things must agree on it — the
header's own height and the sticky offset/height of the rail beneath it.

### Supabase-direction density, Aladdin tokens
One 48px row; 28px controls; breadcrumb `/` separators (`HeaderSeparator`) between the mark, the
workspace and the branch — the branch is a scope INSIDE the organization, so it reads as the next
crumb, not a second unrelated chip. The workspace trigger lost its border and its second line (the
org type moved into `title`, still reachable, no longer costing a two-line control); the branch
control is a 28px select or a plain label; search is 28px and narrower. Their hover states now
actually paint, via `surface-hover` — every one of them was carrying a dead `/60` modifier.

### The theme control is one icon again
`ThemeSwitch` — the control the auth, onboarding, business-creation and settings surfaces already
used — is what the header carries, with a `compact` variant for the 48px row. The two-segment pill
(`theme-toggle.tsx`) is deleted. ThemeSwitch was rewired to `useThemeState` + `applyThemePreference`
first: its old local-state-at-mount is exactly the defect fixed in 742f599, and promoting it into the
header unfixed would have brought the disagreeing-controls bug back with it. e2e updated to press one
button twice rather than two segments.

### NOT built, because there is nothing real behind them
- **Chat** — no messaging model. No table, no query, no component, nothing in git history.
- **Notifications** — same. `src/features/notifications/` is an empty scaffold (a README only).
- **System Points** — no points model anywhere: not in `supabase/migrations` (33 tables, none), not
  in the frontend, not in history. The only "points" in the codebase are chart data points.
The brief itself said to use real data only and invent no counters, so each of these would have to be
a control that opens nothing. `actions` (header) and the nav module list (sidebar) are the slots they
belong in the moment the data exists. **Help** WAS added: it points at `/auth/support`, which exists,
stays reachable while signed in, and shows a real support contact or an honest unavailable state.
**Feedback** was not: there is no feedback destination to point at.

### Trade-off taken deliberately
`/home`'s header row was constrained to the 1120px content column (a fix from an earlier round, so the
avatar did not sit at the window edge while content started inboard). "Spans the full viewport width"
overrides that: one shell, one geometry, on every surface.

### Validation
typecheck · lint · 315 unit tests — green. Full E2E not run.
Real browser: **B2B** (light EN, dark AR/RTL) — header 49px full-bleed, sidebar top exactly 49px,
brand in the header, breadcrumb separators, mirrored correctly in RTL. **Admin** (light) and
**personal /home** (dark) — same shell, rail top at 49px, one-icon theme switch showing the theme you
would GET. Admin/home were driven headlessly against the running dev server in a throwaway context,
so the acceptance browser session was untouched.

### Follow-up: Chat, Notifications and Points as UI SHELLS (no backend, by instruction)
Scope decision taken by the product owner mid-round: build the three entry points now, attach data
next sprint. No migration, no table, no RPC, no realtime subscription, no local persistence, no
hardcoded demo record was added — and none may be until the persistence sprint.

- **Header** — `components/layout/header-panels.tsx` mounts `ChatMenu` and `NotificationsMenu` in the
  SHARED `AppHeader`, so every authenticated surface gets both and no persona has its own copy. One
  `HeaderMenu` primitive owns everything that is not content: trigger, panel, outside-click and
  Escape to close, `aria-haspopup`/`aria-expanded`, `role="dialog"` + accessible name, RTL anchoring
  (`end-0`), and a `max-w-[calc(100vw-1.5rem)]` clamp so a 320px panel cannot overflow a phone. Each
  opens a FINISHED empty state — "No conversations yet" / "No notifications yet" — and **no badge or
  count**, because every number available today would be invented.
- **Sidebar** — `points` is a real nav key (`nav.points` · "Points" / "النقاط", `GaugeIcon`) in the
  Business section of BOTH stances, ungated (`NAV_CAPS.points = null`): points are the caller's own
  standing, not an organization record, so no capability could sensibly decide who may look. It is
  also registered in the command palette, like every other module.
- **`/b2b/points`** — page shell with the same honest empty state. No balance, no tier, no rewards,
  no transactions, no leaderboard.
- **Next sprint attaches here:** replace `<EmptyPanel/>` with a list and pass a real count to
  `HeaderMenu`; fill the Points page body. Neither the trigger, the panel mechanics, the nav entry
  nor the route moves.

**Feedback** is still absent: unlike Help (`/auth/support`, a real destination), there is nothing for
it to open, and it was not among the three shells requested.

**Validation:** typecheck · lint · 315 unit tests green (the ungated-nav test now pins `points`).
Real browser: EN/light and AR/RTL/dark — both panels open with translated empty states, Escape closes,
the panel stays inside the viewport in both directions, the Points entry shows its active state, and
the page renders in both locales.

---

## Global shell closeout — Feedback, live opacity tokens, fluid content column (`349ad7f`)

Final pre-UAT pass on `feature/supply-side-b2b-mvp` (PR #34). Three items only; no supply-side
business logic, no schema, no migration, no RLS touched.

### Feedback — the shell of a COMPOSER (the note above is now superseded)
Mounted in the shared `AppHeader` beside Chat and Notifications, on the same `HeaderMenu` primitive,
so all three behave identically (Escape, outside click, `role="dialog"`, RTL anchoring, phone clamp).
Chat and Notifications are inboxes, so their honest shell is an empty state; Feedback has nothing to
be empty OF, so it shows the composer it will become — heading, field, submit — with sending plainly
marked as not open. **No counter, no history, no persistence, no claim of submission.**

Two deliberate a11y choices: the textarea is `readOnly`, NOT `disabled`, because a disabled control
leaves the tab order and takes its `aria-describedby` explanation with it — a keyboard or screen
reader user would meet an apparently empty panel. The BUTTON is genuinely `disabled`, which is what
a control that cannot act should be. The `/auth/support` link is included because it is the one path
that works today; a shell that only says "not yet" is a dead end.

**Next sprint attaches here:** a server action on the form plus dropping `readOnly`/`disabled`. No
header geometry moves.

### Opacity modifiers on token colours were DEAD — fixed at the root
`bg-surface-2/60`, `bg-accent-solid/15`, `bg-danger/10` and ~40 more **emitted no CSS rule at all**.
Tailwind cannot split `var(--surface-2)` into channels at build time, so it dropped each utility
SILENTLY — no warning, no error, just an element with no background. Proven by compiling a probe:
`.bg-surface-2` was emitted, `.bg-surface-2\/60` was not.

Fix is one helper in `tailwind.config.ts` — every token resolves through
`color-mix(in srgb, var(--t) calc(<alpha-value> * 100%), transparent)`, using Tailwind's own
`<alpha-value>` substitution (`/60` → `0.6`, absent → `1`). **46 dead utilities returned with the
alphas the code always intended: zero token edits, zero class rewrites.** `color-mix` composites
against the ACTIVE theme's token, so one rule is correct on Limestone and Carbon alike — which a
hardcoded rgba fallback could never be. Applied to semantic, series AND brand primitives so no
future `/NN` can quietly evaporate.

Restored: admin navigation · sidebar mode menu · profile menu (items + language/appearance
selection) · workspace switcher · table header and row hover · cards and every soft badge tone ·
collapsed active rail tile.

**A latent inversion surfaced once the rules compiled.** In the sidebar mode menu and the workspace
switcher, `hover:bg-*` sat alongside a conditional `selected && "bg-accent-solid/10"`. A hover
variant always outranks a base utility in the emitted sheet, so a selected row would have washed to
grey under the pointer — invisible before only because NEITHER rule existed. Both now branch on
`selected` and deepen the accent (`/10` → `/20`) instead. Profile-menu items moved to the named
`surface-hover` so all three menus agree on one hover ground.

> **Rule for future work:** never write an opacity modifier and a conditional base background for the
> same property on one element. Branch on the state instead.

### Content column — fluid, not a laptop-era literal
`<main>` carried three hardcoded caps (1200 / 1120 / 1200) in three files. On a 1874px display that
left ~600px of dead margin around the densest content in the product. New
`components/layout/content-column.ts` replaces all three with `contentColumnClass`: fluid between
sidebar and viewport edge, padding opening 16 → 24 → 32px, and a 1920px cap that engages only on
ultrawides. Measured: B2B main 1200 → **1808px**, `/home` 1120 → **1864px**, Admin fluid, with
**0px horizontal overflow** everywhere (tables already scroll inside their own container).

Forms do NOT inherit that width. `readableColumnClass` (768px) is for single-column data entry, and
the two in-shell forms that had no measure of their own — showroom referral, org invite — now take
it. The shell uses the display; the form stays fillable. The full-width `/home` header is unchanged.

**Validation:** typecheck · `eslint .` · 315/315 unit tests green. Real browser, real Email-OTP
sign-in (no bypass), three identities: B2B English Light + B2B Arabic Dark RTL (`rania@`), Admin
(`admin@`), personal `/home` (`consumer@`). Feedback opens/closes and anchors inward in RTL; admin
nav hover now paints and is clearly lighter than the active fill; selected rows keep their accent
under hover; dark tints stay subtle. Per instruction: no full E2E, no pgTAP, no perf, no persona
matrix. Only console error is a Grammarly extension hydration mismatch — environmental, pre-existing.

---

## Supply-side dashboard — visual fidelity against the Distributor reference

**Scope:** the shared Distributor / Manufacturer / Importer dashboard only. Global shell frozen — no
change to header, sidebar, scrollbars, CardRail, theme, search, profile menu, Chat/Notifications/
Feedback/Points shells, `contentColumnClass`, invitations or the Tailwind colour architecture.

### The problem, stated precisely
The page was functionally right and structurally a Showroom dashboard: it used the MODULE page's
shape — a wide list column with a fixed `18rem` context rail (`WorkPane`). Measured on a 1874px
display: the rail held **300px of content inside a 790px row**, so ~490px × 288px of the page was
blank from its last panel down. Nothing on the page was unavailable elsewhere, so nothing led.

### What changed
**Rows, not a column with a rail.** New `Row` + `Panel fill` in `workspace-layout.tsx`. `Row` takes
PROPORTIONS (`lead` 1.55:1, `wide-lead` 2.5:1, `even`, `thirds`) rather than a rem aside, so the
operational block absorbs a wide display and gives the room back on a laptop — a fixed rail can do
neither. `fill` makes panels in a row end level. Both are opt-in; `WorkPane` is untouched and the
rfqs / quotations / orders module pages are unchanged.

**The attention queue (`features/home/supply-attention.tsx`) — the one genuinely new block.** A
cross-stage triage list: requests nobody priced → prices nobody chased → accepted prices with no
order → orders nobody progressed. No module owns that list, which is why it belongs here and nowhere
else. Drawn as the reference's wide row cards (severity rail, labelled cells, per-row verb) rather
than a table, because a table forces ONE header per column and these four record types have four
different dates ("Required by" / "Valid until" / "Accepted on" / "Confirmed on") and four different
jobs. Ordered by STAGE — the order a seller works — because "soonest first" across a required-by, a
valid-until and a confirmed-on compares nothing. Three per stage, six total.

`quotationsWithOrders()` (execution queries) makes "ready for order" exact: accepted quotation ids
are asked about directly rather than inferred from a capped order page, where an old acceptance would
read as "ready" forever. On the seed data it correctly returns **empty** — all four acceptances have
orders.

**Pipeline panel** replaces two stub cards: demand / quotations / orders statuses grouped under stage
captions, each row carrying a proportion bar (`PanelRow share`) — share of its OWN stage, never of
the page. Catalogue state moved to the new `Panel foot`, because as a fourth bar group it made the
SUPPORTING panel taller than the operational queue beside it, inverting the row's whole point.
Measured after: queue 423px / pipeline 426px, row 709 → **568px**, so head + KPIs + the entire
attention band now fit the first viewport.

**Rows 2–4.** Incoming demand and latest quotations as peers side by side; trend (lead) beside the
funnel; top products / top customers / quotations-by-status three-up and level.

### Two real defects found by measuring, not by looking
1. **Columns did not line up.** The attribute block had no `min-w-0`, so a flex item defaulted to
   `min-width: auto` = its content's minimum: a row carrying "EGP 628,800.00" refused to shrink to
   its basis while a row without a money cell shrank freely. Rows landed on different vertical lines.
   Fixed; verified identical lefts across all six rows at 1440 / 1600 / 1920 in both locales.
2. **Arabic clipped the identifying half of every Latin name.** `text-overflow` clips at the end of
   the element's own direction, so in the RTL workspace "Cairo Ceramics Showroom" rendered as
   "…ics Showroom" and "Basins - New Cairo apartments" as "…sins - New Cairo apartments". Titles and
   counterparties now CLAMP (line box) instead of truncating, so the beginning survives in either
   script. Dates and money still truncate — a wrapped "EGP 132,000.00" reads as two numbers.

The counterparty also moved from its own column into the record's second line (as every other list in
the workspace already does via `RecordCell`): as a column it was the longest value in the row, so it
set the floor for every other cell. The single-line row now engages at `wide` only; below that it
uses the same stacked form the phone gets, which is readable at any container width.
`QuotationTable` gained `compact`, which drops the counterparty column that was ALREADY the record
cell's meta line — in a half-width panel that duplicate forced every cell to wrap over three lines.

### What was NOT added
No wallet, invoices, collections, payments, carrier tracking, maps, Reels, message or notification
counts, AI recommendations, rewards or commissions. **No comparison-period percentages** — nothing in
this database produces one, and the reference's "+18% from last month" badges have no honest
equivalent here. The page is denser because real records are organised better.

### Validation
typecheck · `eslint .` · 81/81 dashboard-related unit tests (includes exact EN/AR key parity, "no
Arabic in the English catalog", "no unintended English in the Arabic catalog"). Real browser, real
Email-OTP sign-in, no bypass: **`rania@` (Distributor) Arabic desktop Light AND Dark** as primary,
plus `mahmoud@` (Manufacturer) English and `fady@` (Importer) Arabic — all three inherit the same
composition, differing only in organization identity and org-type voice. Instrumented for truncation
and overflow at 1280 / 1440 / 1600 / 1920: **zero truncated elements, zero horizontal overflow**. One
mobile viewport (390px) checked for breakage only — stacks correctly, `scrollWidth === clientWidth`.
Per instruction: no full E2E, no pgTAP, no perf, no persona matrix.

## Supply dashboard — eight modules, a period scope, and the real logo

Branch `feature/supply-side-b2b-mvp`, PR #34, not merged. A focused refinement pass on the
Distributor / Manufacturer / Importer dashboard only — one shared implementation, no second surface,
no route deleted.

### The composition problem, stated honestly

The previous version answered five questions in sequence and gave each a full-width band. It was
correct and it was four screens long, which for a surface whose whole purpose is the morning glance
is a design failure that no amount of per-block polish fixes. It also **transcribed two modules onto
the home page**: the incoming-requests table and the quotations table repeated, in full, lists that
are one sidebar click away — while the attention queue directly above them had already named the rows
that needed work.

The page is now **eight modules on four rows**, and every one of them says something no module page
says: ROW 1 the period-scoped strip · ROW 2 `ينتظر تصرفك الآن` + `فرص جديدة مناسبة لك` · ROW 3
`حركة السوق` + `أحدث الإشعارات` + `مسار عملك` · ROW 4 `فيديوهات لمنتجاتك` + `أعلى منتجاتك` +
`أعلى عملائك`. The two duplicated tables, the value trend, the funnel, the quotations-by-status
breakdown, the fulfilment band and the next-steps row are gone from the DASHBOARD. **No route,
query or feature was removed.**

### The comparison percentages, which used to be refused

The last pass recorded "no comparison-period percentages — nothing in this database produces one".
That was true of the QUERY, not of the data. `supplySummary` already pulls every request, quotation
and order in order to tally them by status, and those rows carry `created_at` / `confirmed_at`. Two
windows over rows already in hand is arithmetic; adding one column to two `select` lists was the
entire cost. `compareDays` → `PeriodComparison`, and the strip renders `↑٤٠٪ من الشهر الماضي`.

The rule that keeps it honest is in `KpiDelta`: a delta renders **only** where a real previous window
with a **non-zero baseline** exists. First month of trading gets no percentage — not 0%, not ∞%, not
"new" dressed up as growth — and the tile silently falls back to its context line. Orders are dated by
`confirmed_at`, not `created_at`: confirmation is when the money became real, and dating won business
by creation would credit a deal to the month it was drafted.

Four cells are period-scoped FLOWS; the fifth (`طلبات تنتظر السعر`) is a live STATE and deliberately
carries no delta — it would be false to shrink an unanswered six-week-old request because the reader
chose a 30-day window. Period lives in the URL (`?period=`), so it survives a reload and is shareable.

### The four blocks whose honest form is an empty state

`supply-blocks.tsx`. The reference's opportunity feed is a cross-marketplace matching engine, its
market panel a regional demand index, plus a notification stream and a Reels rail with view counts.
This repository has **no matching engine, no market data provider, no `notifications` table and no
video model** (`products` carries one `image_ref`). Each block is therefore rebuilt on the one dataset
that is real — the requests buyers addressed to this org and the lines inside them — and where even
that does not exist it renders an empty state that says so. `حركة السوق` counts **distinct requests**
per product, never lines (a request itemising SPC twice is one business asking once), and its bars are
a share of the BUSIEST product rather than of the window's total, because one request naming four
products counts once for each and a "% of all demand" would exceed 100%. `مسار عملك` is explicitly
**not a funnel** — this month's orders came from last month's quotations — so each bar is a share of
the largest stage, never a conversion rate.

### Iris — a second accent, because one was measurably not enough

Lumen (amber) is the ACTION colour and earns that by being the only warm high-chroma note. Building a
real operational dashboard out of it made every icon tile, bar, ranking and panel glyph amber, so the
page read as one enormous call to action with no ranking inside it. `--iris` (#5b4ad9 / #9b8cf5 dark)
is a MEASUREMENT colour, not a second brand colour. The single largest lever was the nine
"more" links: as `text-accent` they were nine amber calls to action for what is navigation. Amber is
now spent only on the primary button and the warning/danger tones.

### Four defects found by measuring, not by looking

1. **Every date in the queue truncated** (`١٠ سبتم…`, `تاريخ الت…`). The queue switches to its
   single-line row form at the `wide` VIEWPORT breakpoint, but that form needs a CONTAINER of ~800px;
   a 3:2 track at 1440 gave it ~700px. Row 2 is now `wide-lead` (5:2) → ~820px, every cell whole.
2. **The RTL start-clip, again, in the new block.** `line-clamp-1` cuts at the end of the element's
   own direction, so in the Arabic workspace "New Cairo Design Studio" rendered as `…ew Cairo Design`
   — not a shortened name but a different one. Opportunity fields now wrap over two lines.
3. **Empty states left ~150px voids.** `StatePanel` is a fixed-height page-level box sitting at the
   top of a panel that stretches to match a taller neighbour. `BlockEmpty` fills and centres instead.
4. **The iris KPI tiles looked unrendered** beside their neighbours — 12% alpha where the others had
   15%. Raising everything to a single 18% removed EVERY tile background on the strip instead, because
   Tailwind's opacity scale runs in steps of five and an off-scale `/NN` emits no rule at all,
   silently. Sampling the rendered pixels found it; a grep then found **14 dead classes**, including
   the whole `Panel` header-wash feature (`/8`), which had never rendered since the day it was
   written — the tone prop was threaded through every panel and did nothing. All on-scale now, and
   `styles/opacity-scale.test.ts` fails the build on any future off-scale modifier. This trap has now
   cost this repository visible UI three separate times.

### Logo

`logo.png` (1254×700, gold lockup) → `frontend/public/brand/aladdin-logo.png` (384px lockup) and
`aladdin-mark.png` (192px emblem), both trimmed to their content box and downscaled with a
premultiplied-alpha box filter by a one-off pure-Node script (no dependency added; `zlib` is built
in). The emblem is cut at the lamp foot: below y≈576 the wordmark's letter apexes sit INSIDE the
emblem's x-range, so a naive alpha-bbox crop left specks. `Brand` now draws the emblem via
`next/image` beside the **localized** name — using the whole lockup would put a Latin wordmark in the
Arabic UI and print the name twice in the English one. The auth/onboarding `ApertureMark` panels are
out of this pass's scope and unchanged.

### Validation

typecheck · `eslint .` clean. Unit: **14 new** (`demand-signals.test.ts` proves distinct-request
counting, window splitting and the unpriced-only rule; `period.test.ts` proves the URL resolver
rejects junk and that "all time" yields no window; `opacity-scale.test.ts` guards the trap above) plus the i18n parity/《no Arabic in EN》suite green.
Real browser, real Email-OTP, no bypass: `rania@` Arabic Light **and** Dark, `mahmoud@` English,
`fady@` Arabic, and one 390px phone — all eight module headings asserted present per seat, Arabic-Indic
vs Western digits asserted per locale, `scrollWidth === clientWidth` at every stop.

**The one finding that is a real defect and is NOT fixed here.** Driving the period select or a stage
chip and waiting for the URL to change was never dependable — it failed at three different points
across three runs. The controls are not broken: instrumented directly, a chip click does land
`?stage=price` and the select does land `?period=90d`, each with a 200 RSC response. The problem is
HOW LONG it takes. Both navigate to the same route with a different query, which is a full server
render of a `force-dynamic` dashboard behind seven Supabase queries, and the URL does not move until
that render commits. To a user this reads as "I clicked and nothing happened".

Three attempted fixes were wrong and were reverted rather than left in the tree: re-firing the
interaction (it cancels the in-flight RSC request and restarts the clock — it turned an occasional
failure into three-out-of-three), removing `useSearchParams()` from `period-select.tsx` on a
Suspense-deopt theory (it broke that control the same way), and a hand-rolled `QueryLink` on the
theory that `<Link>` refuses query-only navigations (it does not). **The dashboard's render cost is
the actual bug**, and it wants a pass of its own — the seven queries, and ~30 prefetchable links each
pulling the whole page.

The acceptance test therefore asserts the CONTRACT — that the server reads both parameters, that they
compose, that a filtered queue really is filtered, and that every chip's `href` is exactly the URL
being driven — rather than the latency of a synthetic click. 5/5, no retries, twice consecutively.

Per instruction: no full E2E, no pgTAP, no Lighthouse, no persona matrix.

### Final independent review addendum — 2026-10-14
Standards: CTA contrast and stale shared-module documentation corrected. Spec: quotation accepted transitions now enforce seller eligibility; RFQ remains open on denial and rejection allowed, verified by3newpgTAP assertions. Sequential taskDB119/119; focusedauth114/114. Direct business contact RPC country metadata validation remains missing, confirmed by rolled-back synthetic diagnostic; added as second merge blocker alongside native quota. No hosted writes. Reviewed build/renderedcontrast/screenshots checked before final push.

Final packaging: implementation05c4eec8 and reviewfix4ae03891 pushed; [PR84](https://github.com/hmohamed080/aladdin/pull/84) verified OPEN/DRAFT targeting main. Additional journey rerun aborted due stalled Docker, not counted as pass; final non-mutating contrast/layout2/2passed and typecheckpassed. Preview3341HTTP200, localAPI63321; original14hashesunchanged. External untracked frontend/e2e/auth-captcha.spec.ts appeared and remains excluded/preserved. No merge/deployment/worktree cleanup. Native quota and direct contact metadata remain merge blockers.
## 2026-10-21 — Harden engineer quotation composer

User invoked Impeccable harden on the new-request route. Added shared-parser
quantity validation with accessible field help and focus, guarded repeated saves,
disabled fields during pending operations, protected the final item from removal,
wrapped long summary content, and focused save errors without clearing input.
Five focused composer tests pass, including invalid quantity boundaries, Arabic
decimal input, duplicate submission, failure retention and publication confirmation.
TypeScript passes. Browser access was refused by URL security policy, so no new
visual/mobile verification is claimed. Existing uncommitted shell/navigation work
was preserved. Full-stack work remains paused; no data published or deployed.


## 2026-10-22 — Public engineer portfolio reference

Public engineer profiles now use a standalone responsive portfolio with light/dark palette, architectural hero, published-work statistics, projects, specialties, services, reviews and clean-link sharing. Empty public sections are omitted. Identity placement follows language direction. No private owner fixtures, contact details, avatars or fabricated achievements are imported; direct profile chat/quotation controls await a supported destination model.

Validated TypeScript, focused lint, 29 component/query/media tests and 196 rollback-based local pgTAP tests (public professional fields, portfolio/certificates, reviews). Browser verified English/light, Arabic/dark, mobile and copy-link success. Existing public projections, publication checks, media proxy and no-store boundaries retained. No hosted schema/data changes or deployment. Other concurrent settings/auth changes remain untouched.

### Cloudflare migration, PR #97 — 2026-10-22
Merged five audit branches (cost, R2/DNS/credentials/cutover, video on Containers, security, Redis) into `claude/cloudflare-workers-2ibvgs`, fixed stale E2E specs and classified the 51 shared Node/Workers failures. Validated: frontend typecheck, lint (0 errors), targeted unit suites, `cf:build` + `wrangler deploy --dry-run`; backend pytest and ruff. Unfinished: everything hosted (preview unreachable on a workers.dev certificate), Sign In CAPTCHA decision, 17 Showroom RC2 spec drifts for product review. See [status report](cloudflare-migration-status-2026-10-22.md).

### Cloudflare migration, PR #97 — 2026-10-24
Preview became reachable (certificate issued). Fixed its 500s (empty `NEXT_PUBLIC_TURNSTILE_SITE_KEY` inlined as `""`), made the smoke check fail on 5xx with `wrangler tail` evidence, pinned `TURNSTILE_ALLOWED_HOSTNAMES`, fast-forwarded to #100's 180-migration baseline, ported pyjwt 2.15.1, added `auth-captcha-e2e.yml` (CAPTCHA suites on a GitHub runner with Cloudflare's public test keys). Unfinished: Worker secrets (owner), Workers Builds disconnect (owner), Sign In CAPTCHA decision, 17 Showroom RC2 spec drifts, transcoding originals over 7.5 GB (in progress).

### Acceptance ACL mismatch — 2026-10-24
The owner's hosted rebuild applied 180 migrations, but `default_acl`/`table_acl` failed. Cause: hosted default privileges (ALL to client roles in public) versus the local image's (Dxtm only); 19 objects never stripped them. Reproduced both hosted hashes locally, then added forward-only `20261024090001_revoke_platform_default_privileges` and pgTAP 100. Validated: 5,797/5,797 pgTAP under both default sets; fresh, upgrade and hosted-like fingerprints identical; gate 18/18 and 635 contracts; lint 0 errors. Kit scripts now exit nonzero on mismatch. Unfinished: apply to acceptance (owner approval), re-verify, then GO/NO-GO; Production untouched.
## 2026-10-22 — FastAPI on Cloudflare Containers (ADR-0022, draft PR)

- Built `edge/backend-worker` (Worker + `BackendContainer`, `@cloudflare/containers` 0.3.7) on top of #97; optional `BACKEND` service binding in the frontend proxy (agreed with the #97 thread); backend fails closed on Cloudflare without `APP_ENV`; Dockerfile compiles bytecode, pins uv, fixes the health-check path.
- Measured locally: 59 MB RSS; ready in 26.5 s on 1/16 vCPU and 4.5 s on 1/4 vCPU (41.1 s / 8.2 s before bytecode); binding → container 200 through `wrangler dev`.
- **Unfinished:** preview deploy and real cold-start/latency numbers (owner approval, Workers Paid); bind `BACKEND` in `frontend/wrangler.jsonc` after the backend preview exists; production at cutover.
- Sandbox notes: Docker Hub rate-limits (use `mirror.gcr.io/library/...`), ghcr blobs are blocked, builds need a local base image that trusts the proxy CA (never shipped); `wrangler dev` with containers works with `dockerd` started by hand.


## 2026-10-24 — FastAPI preview prep on hold (Option B), PR #98

- Merged #100 (180-migration baseline, retired-version gate) into #98 and retargeted #98 onto #100; #98 adds no migrations and none of the 15 old versions remain.
- `pip-audit`: upgraded pyjwt 2.13.0 → 2.15.1 (15 advisories, auth path), cryptography, h2, multidict, certifi; 0 known after; backend 106 passed.
- Dry runs for `preview`/`production` pass; image 396 MB, non-root, no secrets; cold start median 5.2 s at 1/4 vCPU; prices unchanged.
- **Unfinished:** gates in [fastapi-preview-prerequisites.md](fastapi-preview-prerequisites.md): frontend preview HTTPS, Acceptance rebuild, then separate approvals for Workers Paid and the preview.

## 2026-10-24 — #98 merged into #103, backend preview wired, Installer migrations on Acceptance

- Merged #98 into `claude/project-thread-724t0d` and added the `BACKEND` service binding to the frontend `preview` env only. Redeployed the frontend preview (run 40100666573); `/api/backend/health` answers from the container.
- Applied `20261024090002..11` to Acceptance (owner approved). Rehearsed first on a local DB reset to `20261024090001`, including a CRLF copy: all apply, 688 function permission contracts pass. Each migration ran inside a DO block that strips CR, checks the md5 of the repository file, executes it and records it, so a paste error aborts instead of drifting.
- **Unfinished:** latency numbers (the sandbox cannot reach workers.dev); an authenticated backend route to test refusal against; the `schema_migrations.statements` placeholder for `20261024090001` on Acceptance (metadata only); Production stays untouched until the owner's GO after the stack merges.

## 2026-10-25 — R2 on the workers.dev preview (stage 2, first half)

- Owner approved R2 for the preview. `R2_STORAGE_ENABLED=true` in `env.preview` only (bucket `aladdin-r2-acceptance-20261011-private`, `R2_PRODUCTION_WRITES_APPROVED=false`, account ID from the workflow). Redeployed (run 40105354885, smoke green).
- Bucket checked in the dashboard: CORS already matches `docs/operations/r2/cors-acceptance-private.json`; r2.dev URL disabled; no custom domain; one lifecycle rule `expire-acceptance-pending` (pending/, 1 day). The 7-day multipart-abort rule is still to be added by the owner.
- Real upload by the owner (avatar, 57,902-byte JPEG): `media_storage_locations` row with provider `r2`, sha256 receipt, verified 3 s after reservation, variant manifest (thumb 320, card/full 512); no new Supabase Storage object.
- **Unfinished:** media Worker + Hyperdrive (edge delivery), cross-tenant/revocation checks against real R2, multipart abort rule, Production rehearsal (owner runs `scripts/hosted-db/production-rehearsal.sh`, pinned to 2ce6e10; local test mode passed).

### 2026-10-25 — Phase B: 26 migrations applied to Production

- Owner GO for Phase B (12:37Z). Owner ran it themselves: manifest `f76c64c2…`, `migration list` (165 + 26 local-only), dry run (exactly 26), `db push --linked` (all applied; a post-push CLI `failed to cache migrations catalog` timeout warning only), then `scripts/hosted-db/production-post-migration-check.sh` → PASS at 12:59:03Z (191 versions, latest `20261024090011`, 9 known CRLF-only function bodies).
- Claude (read-only): advisors before/after saved under `/mnt/project-files/reports/phase-b/` — security 300→369, performance 191→221, nothing resolved, every new finding on an object created by the 26 migrations (6 anon security-definer findings are the intended public read RPCs). Supabase edge/auth logs: no 5xx; Postgres: no errors; Vercel runtime errors: none.
- **Unfinished:** owner smoke test with a real account (sign in, dashboard, registration); Phase C (production config, retarget/merge #103 after turning off Vercel auto-assign) needs a separate GO. Not approved: main merge, deploys, DNS, cutover.

### 2026-10-25 — Phase C: pre-merge review and merge of #103

- Owner confirmed: Production smoke test PASS (sign in, dashboard, registration, sign out); Vercel *Auto-assign Custom Production Domains* OFF; `STAGING_PROMOTION_ENABLED=false` (so a push to `main` runs `deploy-staging.yml` plan-only).
- Found: on 2026-10-20 `deploy-staging.yml` ran in DEPLOY mode for `a9723a0` (db push + `vercel promote`); its live check then confirmed auto-assign was already OFF.
- Release content `ad2dabf` contains #88 #89 #91 #92 #94 #95 #97 #98 #101 and all of `main`; merge tree identical. #93 and #104 stay separate; branch `claude/project-thread-724t0d` is kept (base of #104).
- CI, pgTAP and migration-policy green on `ad2dabf`. `auth-captcha-e2e`: 34 passed, 10 failed (never green; first run on #97's head failed 11). **Owner rule:** these failures block any new application-code Production promotion (Vercel or Cloudflare) until fixed or explicitly accepted. Review: `/mnt/project-files/reports/phase-c-pre-merge-review-2026-10-25.md`.
- Owner GO (15:18Z) to merge #103 into `main` with a merge commit. This entry is the only change after `ad2dabf`; it re-runs the required pull-request checks.

### 2026-10-25 — Auth CAPTCHA E2E remediation (branch `claude/auth-e2e-remediation`, from `main` 5720d0c)

- Owner GO (15:43Z) for isolated remediation only: no merge, deploy, promotion, DNS or Production change.
- **App fix 1 — submitting before the security check finishes.** Sign In (email and installer phone) and the email-code send forward a Turnstile token and refuse an empty one. The interaction-only widget mints it a moment after the form appears, and again after every attempt (single-use token, `resetKey`). A fast submit, including a retry right after a wrong password, got "complete the verification challenge" instead of its real answer, and no code was sent. `TurnstileWidget` now holds such a submission and replays it (same submit button) once the token arrives; if the challenge errors or no token arrives within 8 s, it goes through and the server refuses it exactly as before. No server-side check changed.
- **App fix 2 — installer Settings for an email account** (`/home/settings`, `InstallerSettings`): it said "this number is also how you sign in" and never stated how the account signs in. It now shows the sign-in method sentence the personal Settings page uses (phone + password, or email + password) and shows the phone hint only to phone accounts.
- **Stale tests:** the installer shell's sign-out label is "تسجيل خروج"; Next 16 answers an RSC request without `_rsc` with a 307 cache-busting hop before page code runs (the phone account was never sent to the migration form); the refresh test typed before hydration.
- Test infra: `E2E_STUB_TURNSTILE_DELAY_MS` (offline stub only) reproduces the real widget's delay; the email specs use the offline stub when `E2E_STUB_TURNSTILE=1`. CI keeps both stubs off.
- **Unfinished / owner decision:** the canonical docs (CLAUDE.md, PRODUCT_DIRECTION_GUIDE, ARCHITECTURE_GUIDE, `docs/frontend/auth-password-preview.md`) say Sign In has no CAPTCHA, but since PR #84 / 05c4eec Sign In and the email-code send require a token that, with `[auth.captcha]` off, nobody verifies (presence check only). Either drop it from Sign In (docs win) or verify it; this branch keeps the current behaviour.

### 2026-10-26 — Real Turnstile verification, Option B (branch `claude/auth-turnstile-verification`, stacked on #105)

- Resolves the owner decision left open above. Owner chose Option 2 (real server-side verification), then Option B on the proposal: **Supabase Auth verifies** the tokens of every operation it processes (Sign In included); the app keeps Siteverify (hostname + action) only for the phone sign-up's Admin-API creation. [ADR-0023](../decisions/ADR-0023-supabase-auth-verifies-turnstile.md), [auth-captcha.md](../frontend/auth-captcha.md).
- Audit: every token except the phone sign-up's account-creation token was presence-only, live Production included (05c4eec moved verification to Supabase Auth while `[auth.captcha]` stayed off).
- Code: the Installer password-change probe now asks `account_password_confirm` instead of making a token-less password grant. Comments in `turnstile.ts`, `auth-password-preview.ts` and `config.toml` corrected.
- CI: `auth-captcha-e2e.yml` turns `[auth.captcha]` on with Cloudflare test secrets (`scripts/ci/enable-gotrue-captcha.sh`) for the browser suites, and `frontend/e2e-gotrue-captcha/` calls `/auth/v1` directly with the public key (missing, forged, rejected 2x, spent 3x tokens).
- CI evidence (run 40291171352, 4ee9a7a, Supabase Auth CAPTCHA on): 44/44 browser tests; direct `/auth/v1` pass/fail/spent 10/10 each. Cloudflare's 1x test secret answers `success:true` even for a made-up token, so forged tokens are proven refused through the 2x job.
- Owner GO (08:32Z, 2026-10-26): merge #105 then #106 once every check, migration-policy included, is green against `main`. Not covered: deploy, promotion, hosted CAPTCHA switch.
- **Unfinished / owner steps:** merge #105, then this PR; deploy; then the owner enables CAPTCHA protection (Turnstile, real secret) on Acceptance, smoke test, then Production. Until then hosted projects remain presence-only. The current hosted setting was not readable from here (owner to check). Real replay can only be observed with real keys.

### 2026-10-27 — Hosted acceptance E2E runner and Sales Manager branch read (branch `claude/project-thread-ytjg02`)

- Owner GO: hosted E2E against the isolated Acceptance environment only. Owner chose a read-only runner: `.github/workflows/hosted-acceptance-e2e.yml`, `frontend/playwright.acceptance.config.ts`, `frontend/e2e-acceptance/`. It targets only the Cloudflare preview Worker, aborts any request to the live Supabase project or domain, stubs Turnstile in the browser (valid only while hosted CAPTCHA is off on Acceptance), records no traces/screenshots, and reads three test-account passwords from the GitHub Environment `acceptance-e2e` (added by the owner).
- Run 40513984829 (407459d): 10/11. The failure is real: a Sales Manager (sales.manage, no branch rows) reads zero branches because `branches_select_member` opened all branches only to org.manage/branch.manage, while the frontend and the Sales policies treat sales.manage as org-wide. Owner chose "Managers read all branches": migration `20261027090001_sales_manager_branch_read.sql` adds `app.can_manage_sales()` to that SELECT policy (writes and `app.current_branch_ids()` unchanged), pgTAP `115_sales_manager_branch_read_test.sql`.
- The 17 Showroom RC2 drift points were recorded on the hosted preview (report: project file `reports/hosted-acceptance-e2e-2026-10-27.md`); hosted matches the local RC2 shell. Workspace switcher and consumer `/business/new` still need product review.
- **Unfinished / owner steps:** review + merge the PR; apply 20261027090001 to Acceptance (`supabase db push --linked`, separate GO), rerun the hosted suite; Production only after its own GO.

- 2026-10-27 14:29Z follow-up: on owner GO, the owner applied `20261027090001_sales_manager_branch_read` to Acceptance (`nxossqhdfltcqdwvbewi`) with `supabase db push --linked` (dry-run listed only this migration). Live policy verified. Hosted E2E rerun: 11/11 PASS (Sales Manager sees all 3 org branches; Rep still Cairo only). Production NOT applied; needs its own GO after #109 merges.

### 2026-10-27 — PR #110 Showroom E2E and Cloudflare cutover (branch `claude/project-thread-ytjg02`)

- PR #110: Personal row in the Showroom workspace menu (owner decision); `/business/new` now checks entitlement before the application slot, so a Personal account lands on `/home`; the RC2 E2E assertions were rewritten from what CI rendered (error contexts printed in the job log), with the membership-revoking suite run last. All checks green on `9f653bd` (Showroom RC2 E2E run 40556658325, CI, supabase-rls, Auth CAPTCHA E2E). Two sessions pushed to this branch; a push cancels the in-progress E2E run.
- Owner pushed `20261026090001` and `20261027090001` to Production (193 migrations).
- Stage 10: `aladdindecore.com` zone moved to Cloudflare (zone `c90ddcdec7bacd2485e1e5bcbac8afce`, active 17:09Z). 12 records imported DNS only; mail both ways and DKIM confirmed by the owner. Rollback: GoDaddy nameservers back to `ns1/ns2.vercel-dns.com`.
- Stage 11 (owner chose not to wait 24 h): `next.aladdindecore.com` Custom Domain on `aladdin-frontend-production`; `TURNSTILE_ALLOWED_HOSTNAMES` includes `next` (dashboard and `wrangler.jsonc`). Owner signed in; Admin and Showroom work.
- Stage 12 on owner GO (17:40Z): Custom Domains `aladdindecore.com` and `www` on `aladdin-frontend-production`; the apex CNAME to `cc39f6c51d632b81.vercel-dns-017.com` was deleted to allow it. Owner reports no errors after ~35 min. Routes are not listed in `wrangler.jsonc` (the deploy token has no zone permission; wrangler leaves dashboard domains alone).
- Team preview: `aladdin-frontend-preview.bstalent9.workers.dev` behind Cloudflare Access (All traffic; policies `Aladdin team` Allow by email, `GitHub preview smoke` Service Auth). The preview smoke check sends `CF_ACCESS_CLIENT_ID/SECRET` (environment `cloudflare-preview`).
- **Unfinished / owner steps:** add the One-time PIN login method so teammates without a Cloudflare account can sign in; monitor (stage 13, proposed 7 days) before any Vercel change; the stage 12 rollback (detach domains, re-add the apex CNAME DNS only) stays ready; DMARC record is a separate later task; merge PR #110.

## 2026-10-28 — Vercel retired, Resend live, hosted CAPTCHA on

- Owner chose to retire Vercel at once (ADR-0024). #110 and #111 merged; the owner deleted the Vercel project, uninstalled its GitHub app and removed its DNS rows. Rollback is a Cloudflare Worker version rollback only.
- Resend: domain `aladdindecore.com` verified (DKIM, SPF, MX). Worker secret `RESEND_API_KEY` plus `EMAIL_FROM` and `APP_PUBLIC_ORIGIN` on both Workers (also in `wrangler.jsonc`). A test email was delivered, and the installer contact-email verification flow worked on aladdindecore.com. Dashboard variable edits only upload a version: they go live after **Promote version**.
- `next.aladdindecore.com` removed (Worker domain, Turnstile, Supabase redirect, repo). Cloudflare DMARC Management enabled (`p=none`).
- Supabase Auth CAPTCHA protection (Turnstile) turned ON by the owner on Acceptance and Production. Checked: a token-less or fake-token password grant answers `captcha_failed` on both; the owner's browser smoke test (email sign-in, installer sign-in, forgot password) passed. Rollback: switch it off in the dashboard.
- Follow-up (same day, PR #113): `backend/app/config.py` no longer reads `VERCEL_ENV`; comments, env examples, current guides and the privacy policy (Cloudflare + Resend named) updated; historical records keep their Vercel mentions.
- **Unfinished:** DMARC can tighten after a few weeks of clean reports.

### 2026-10-28 — Landing page 2026 and one sign-in design (branch `feat/landing-2026`, from `main` 586389e)

- Context: PR #99 (public Marketplace) was closed after conflicts and dropped. The owner restarted from `main` and asked to bring back **only** the landing page work from that branch, with every Marketplace link showing "coming soon".
- Landing: 2026 logo; four-colour palette scoped to the landing (`styles/brand-2026.module.css`, `tokens.css` untouched, so #93 stays the separate site-wide palette change); header account-type menu → `/auth/sign-up?type=<key>`; Marketplace navbar link; home Marketplace section on sample data (labelled preview); `/marketplace` is a coming-soon page. Not ported: cart, Marketplace pages, DB, favicon, `/sign-in` showroom route.
- Sign-in / sign-up: the showroom page composition became `features/entry-auth/auth-stage`, now used by the `/auth` layout, the showroom pages and the installer pages. `?type=` only pre-selects an open account type (shown as the badge); the server action still validates it. `CraftsmanAuthShell` is no longer mounted.
- `next` redirect check: every entry page and server action passes `next` through `sanitizeNext` (internal allowlisted paths only, no `//host`), so `?next=%2Fb2b` cannot redirect off-site.
- Release order (owner rule): acceptance Supabase + Cloudflare preview first; Production only after verification and an explicit owner GO.
- **Unfinished:** preview/acceptance check of this branch; decide whether to close #93; installer pages lost their worksite imagery (owner may want a per-type photo).

### 2026-10-28 — Instagram-style sign-in and sign-up (branch `claude/project-thread-1bi6x0`, PR #113)

- Owner asked: sign-in like Instagram ("Mobile number, username or email"), centred Instagram-like sign-up without the photo, birthday and username, no password-rule list or consent checkboxes, Google/Facebook visible, and the "Craftsman? / Showroom phone sign-in" links and routes removed. Owner decisions: mobile sign-up for **every** account type, verified by WhatsApp; provider **Meta WhatsApp Cloud API**.
- Built ([ADR-0025](../decisions/ADR-0025-one-field-sign-in-whatsapp-sign-up.md)): `lib/auth/sign-in-identifier.ts`, server-side username/phone → auth email (`resolveSignInEmail`) behind the phone limiter; `server/auth/phone-sign-up.ts` + `whatsapp-otp.ts` (HMAC codes in `public.phone_verification_challenges`, sealed cookie, account created only after the code); `users.birth_date` (18+, private); general Google/Facebook callback; auth pages restyled with an Instagram-style card (sign-in keeps the photo; sign-up is centred without it, owner correction); four phone routes deleted with permanent redirects; sign-out always to `/auth/sign-in`; privacy policy names WhatsApp and the birthday.
- Assumption sent to the owner: birthday required, 18+, private.
- **Unfinished:** apply the migration to Acceptance (approval asked), owner adds the WhatsApp template and two Worker secrets, owner enables Google/Facebook on Acceptance, preview check, then merge #113 and production on the owner's GO (migration first). Google/Facebook sign-ups have no birthday yet (finish-registration could ask). Phone Forgot Password still deferred.

### 2026-10-28 — "Complete your account" onboarding (same branch, PR #113)

- Owner asked for onboarding for every account collecting phone, location (governorate, town) and category, reusing what existing onboarding already holds. Owner clarified category = the installer specialties list (`public.trades`), for all accounts.
- Built ([ADR-0026](../decisions/ADR-0026-account-basics-onboarding.md)): migration `20261028090002_account_basics.sql` (profile location columns, `public.user_specialties`, `account_basics_set`, `my_account_basics`), permission contract, pgTAP `117_account_basics_test.sql`, `/onboarding/basics` page and form, redirects in `postSessionRedirect`, `entryLandingPath` and `/onboarding`, E2E helpers complete the screen automatically.
- **Unfinished:** pgTAP not run locally (no Docker; CI runs it); migration needs the Acceptance approval; phone collected here is unverified.

### 2026-10-28 — Interrupted registration recovery and pending-username lease (branch `claude/registration-resume`, from `claude/project-thread-1bi6x0` cfd9fe12)

- Owner asked: let a person with an unfinished email registration get a new code without re-entering the password, and stop two unconfirmed registrations from both choosing the same username. Root cause with evidence, tests, docs, PR; Acceptance first; nothing to Production without GO.
- Root cause (evidence in `docs/frontend/auth-password-preview.md` §Interrupted registration): SMTP 535 with a deleted Resend key (Production `/recover` 15:21/15:35 UTC, fixed 15:36), a 2/hour project email limit on Acceptance until custom SMTP (14:59:59 UTC), GoTrue's per-address interval (429), CAPTCHA failures, and the app keeping the code step only in React state. Verified locally: a repeat `signUp()` for an unconfirmed address keeps the FIRST password and metadata.
- Built: migration `20261028090003_registration_username_lease.sql` (30-minute non-renewable username lease on `app.pending_registrations`, per-name advisory lock shared with `profile_set_username`, `username_available` honours leases, `email-resend` limiter action) + permission contract; `/auth/continue-registration`; `reg_email` httpOnly routing cookie; server throttle on resend; entry links on sign-in/sign-up.
- Tests: pgTAP `118_registration_username_lease_test.sql` (44/44 locally), two-session `registration_username_lease_concurrency_test.sh` (PASS locally, added to CI), Vitest action + component tests.
- **Unfinished:** the WhatsApp/phone sign-up does not take a lease; Acceptance is missing PR #113's `20261028090002` too (ordering note for whoever pushes migrations).

### 2026-10-29 — Onboarding steps and a specialty list per account type (PR #113, migration `20261029090002`)

- Owner, from Preview testing: specialties from a dropdown; phone / location / specialties as onboarding steps, not a separate page ("Steps inside onboarding"); a Showroom must not see the installer specialties; then gave the lists per account type.
- Built ([ADR-0026 amendment](../decisions/ADR-0026-account-basics-onboarding.md)): step wizard for `/onboarding/basics`; business registrations answer inside business setup (phone step when missing, business activity for every business type with a list); Engineer list Civil engineer / Architect in `public.activities`; `user_specialties` dropped; a professional's first location seeds their service area; refused saves no longer clear the governorate; sign-up never shows a raw validator message.
- Local: pgTAP 145 files pass, permission gate PASS 694, migration policy clean (reviewed drop), vitest all pass, tsc and lint clean (warnings only, pre-existing).
- **Unfinished:** apply `20261029090002` to Acceptance (needs the owner's own-words approval; device runs `supabase db push --linked`), redeploy Preview and re-test; lists for Sales Team, Contractor and Personal later; clean up test accounts +t1/+t2/+t3.

## 2026-10-31 — R2: registration integrated with the phone verification authority (Draft PR, nothing merged or applied)
- Branch `integration/unified-registration-r2-20261031` = #116 (on #113) + #119→#125 + #124, no conflicts (disjoint files). `phone-sign-up.ts` now uses `start/verify/attach` of the authority and creates the Auth user only with its grant; retired `whatsapp-otp.ts`, the grant-less creators and the legacy challenge helpers; forward-only migration `20261031090001` drops `public.phone_verification_challenges`; permission contract regenerated (711).
- Local evidence: pgTAP 148 files / 6651 tests pass; R1 security matrix 6 cells clean on the combined tree; phone sign-up E2E (outbox) passes on desktop and mobile; interim `before_user_created` hook probe 31/31 on GoTrue v2.193.0 and v2.197.0 × confirmations on/off. Details and open items: `docs/security/PHONE_SIGNUP_R2_INTEGRATION.md`, `…_INTERIM_ALIAS_HOOK.md`, `…_AUTH_HARDENING_RECOMMENDATIONS.md`.
- **Unfinished / needs the owner:** hosted clearance record (Worker secrets unverified), taken-number UX decision, the window in which phone sign-up is unavailable, hook / leaked-password / redirect-allow-list approvals, GitHub Actions runs (§7 of the R2 doc), merge order. Not done: any hosted change, any real message.

## 2026-10-31 (round 2) — R2 after the owner's review: nothing approved for merge/deploy/activation
- Owner decisions: neutral code-screen copy kept (+ "Already have an account? Sign in"); no unplanned loss of phone registration → phased plan (`docs/security/PHONE_SIGNUP_R2_RELEASE_PLAN.md`); hook, leaked-password and redirect changes prepared only; merge only on a green final candidate.
- Done: contract-step DROP moved out of `supabase/migrations` (a migration cannot be guaranteed to wait for the compatible app); B1 + R1 permission contracts reconciled (GitHub `supabase-rls` found the gap); five unit failures resolved (proved not R2 on a #116 baseline worktree); installer profile-completion failure investigated (dev-mode timeout + spec drift vs ADR-0026), fixed; dedicated `PHONE_SIGNUP_COOKIE_SECRET` + AEAD binding; `weak_password` UI handling; exact redirect allow-list comparison + `--only migrations` in the inspection tool; hook runbook + rollback drill; new workflow `phone-signup-security.yml`.
- GitHub (head `9a0b1430`): CI, supabase-rls, Auth CAPTCHA E2E, Showroom RC2 E2E, Phone sign-up security — all green.
- **Unfinished / needs the owner:** hosted clearance record; exact hosted migration history (read-only run by someone holding the token); real redirect allow-list values; plan support for Auth Hooks / leaked-password protection; delivery adapter (activation); approvals for Acceptance hook/migrations. No hosted change, no real message, no merge.
## 2026-11-01 — WhatsApp sign-up review (PR #116 branch, code only)

- **Root cause of the permissions blocker.** `public.profiles` has no `service_role` UPDATE (20260804090001 revoked it) and `phone_verified_at` is writable by no API role (20261024090004), so a table update from the app can never work. Replaced by the service-role-only definer function `phone_sign_up_mark_verified(uuid, text)`, which requires a sign-up challenge for exactly that number consumed in the last 30 minutes and marks only the user's current primary number. Verification of ownership only; it authorizes nothing (login, recovery, MFA are separate decisions).
- **Atomic send budget.** `phone_challenge_issue(...)` takes one advisory lock, checks the number's hourly cap and the rolling-24h global budget, and inserts the challenge in the same transaction. `provider_accepted_at` is stamped by `phone_challenge_mark_sent` when Meta accepts (billable); a rejected send deletes its row (budget slot released).
- **Fail closed everywhere.** `WHATSAPP_ALLOWED_RECIPIENTS` and `WHATSAPP_DAILY_SEND_LIMIT` are required in every environment, production included. Local token-less development keeps its console-printed code.
- **Template.** `aladdin_otp`, Arabic only (`WHATSAPP_OTP_LANGUAGE=ar`). Application code lifetime is now 5 minutes to match the expiry the owner reported on the template; the template itself was NOT inspected or changed (owner step).
- **Migration `20261102090001` is NOT applied** to Acceptance or Production; it awaits the owner's approval. Permission contract `20261102090001.json` extends 20261029090002 with the three functions; replay, pgTAP `119_*` and `phone_code_budget_concurrency_test.sh` run in the supabase-rls workflow.

## 2026-11-02 — WhatsApp OTP: Super Admin-controlled limits (stacked on #127, code only)

- Owner asked: the Primary Administrator controls the Daily Send Limit, a Super Admin-configurable Hard Ceiling and the 70 % / 90 % thresholds from the Admin Dashboard with no redeploy; admin-only in-app notifications (no email); stronger controls for the ceiling.
- Built on `feat/whatsapp-otp-admin-settings-20261103` (off #127 `512c3e52`): Worker `0002_otp_admin.sql` (settings, audit, replay claims, alert state, outbox), signed admin routes with a separate admin secret, scheduled maintenance, Supabase `20261103090001` (three permissions, three audit actions, four notification events, ledgers, service-role-only begin/finish/reconcile/notification_record), the page and form, the server action and the notify callback.
- A security review of the first draft found two real flaws (the ceiling permission rested on a caller-supplied old value, and finish was callable from a browser session). Fixed in `195e956b`: begin and finish are service-role only, the database judges the actor the server verified, and the Worker refuses an unauthorized ceiling change itself.
- Tests: pgTAP 121 (103), Worker 109, frontend 4447 plus 23 new negatives, tsc and eslint clean. Existing pgTAP files run against the migrated schema pass (14 and 49 fail identically without the migration: clone ownership artifacts).
- **Unfinished / needs the owner:** CI on the final commit, hosted migration approvals, Production secrets and config (see the Production release plan), the real Meta messaging limit check, the Acceptance rehearsal.

## 2026-11-04 - WhatsApp OTP B3 preparation and security hardening (PR #136, code and docs only; no hosted change)
- Read-only hosted inventory: Production D1 `30a16841-...` matches migration 0001 exactly (SQL compared), 0 rows, no `d1_migrations`; no Production OTP Worker; Secrets Store holds the eight expected secrets (the owner created the admin and notify secrets for both environments on 2026-11-04). `OTP_ALLOWED_RECIPIENTS_PRODUCTION` is not in the store (not needed).
- Added the private Production Worker config + guard + tests, exact-SQL D1 schema verification, and `ci.yml` now runs `migration-policy` on pull requests into `integration/**` (it was skipped on the stacked PR).
- Owner decisions applied (C-1..C-5, F-1/F-2/F-4/F-5): database-issued 5-minute grant per settings request (`OTP_ADMIN_GRANT_SECRET[_PRODUCTION]`, held by the database and the Worker, never the app) so a leaked admin signing secret cannot authorize or impersonate; unmatched-change detection with `whatsapp_otp.audit_unmatched` Admin notifications; Cloudflare Service Binding `OTP_WORKER` with a private Worker (workers_dev off) and a production policy that never falls back to a public URL; notification `source_env` bound to the receiving app (403); Worker-originated `notify-check` and Admin button as the callback reachability gate; non-secret runtime facts on the Admin page.
- Tests: Worker 134/134, pgTAP 121 (127 planned) plus 33/42/108 against the edited migration, frontend admin suite 38+ negatives, permission contract replayed (718 functions), tsc and eslint clean (0 errors).
- **Needs the owner (nothing was done):** create the two grant-key secrets and insert the same bytes in each Supabase database, verify the real Meta messaging limit, approve the Acceptance sequence A0-A10 in docs/operations/WHATSAPP_OTP_PRODUCTION_B3_PREPARATION.md step by step.


## 2026-11-05 Admin Staff invitations: review follow-ups (PR #137, draft; no hosted change)
- Review finding 1: acceptance now requires the CURRENT terms, privacy and pilot consent receipts inside `staff_invitation_accept` (`consent_required`, nothing written); `verifyStaffSignUp` checks `record_consent` and retries once; the invitation page shows a consent recovery step (`recordStaffConsentAction`) driven by the new `consent_complete` column of `staff_invitation_lookup`. Marketplace sign-up unchanged.
- Review finding 2: new internal `app.admin_prepare_platform_account_core(user, reason, source, invitation_id)` with a closed source allow-list; the DBA helper keeps its signature, grants and audit shape (test 85 unchanged) and delegates. Invitation activations are audited `source = staff_invitation` plus the invitation id.
- Tests: pgTAP 122 = 117/117; full local suite 150 files / 6,897 tests; concurrency script A/B/C (its fixture invitees needed consent receipts); permission manifest regenerated (+1 function, compare = 0); frontend 1,758 passed in the auth/registration/i18n/staff scope, tsc and eslint clean; migration-policy clean.
- Lesson: local evidence must use the CI-pinned CLI (`supabase@2.110.0`, postgres 17.6.1). `npx supabase` resolved to 3.0.0 / postgres 17.11 and produced 26 false grant differences in the permission comparison.
- Added `docs/operations/ADMIN_STAFF_INVITATIONS_ACCEPTANCE_READINESS.md` (checklist, owner preflight queries, rollback). Hosted state not verified by this session (no authorized read access); observed Acceptance frontend `45db2715-d9f9-4951-8210-0f63446de2cc`, to be re-read before any deploy.

## 2026-11-05 - WhatsApp OTP delivery ON/OFF switch (PR #136 branch, code only)

- Audit of the Production readiness tasks: A9 CLOSED / A10 OPEN is recorded in the B3 tracker (local commit `8b08d5a5`, unpushed). Nothing was pushed, merged, deployed, migrated or enabled.
- Built the Super Admin delivery switch end to end: Worker D1 `0003_delivery_switch.sql`, `src/delivery.ts` and `POST /v1/admin/delivery` (v1d grant, atomic audit, prerequisites); the send path now requires the environment permit AND the D1 switch (fail closed). Supabase `20261105100001` (begin/finish/reconcile, three audit actions, permissions manifest derived by hand). Frontend action, change flow, `role="switch"` component with a reason-required confirmation, i18n en/ar, Administrator read-only; `ConfirmDialog` gained an optional `renderTrigger`.
- Consequences recorded in docs/operations/WHATSAPP_OTP_PRODUCTION_B3_PREPARATION.md section 13: Production now lists EIGHT migrations; #137's `20261105090001` sorts before the new version; an environment with the permit already "true" is OFF until a Super Admin turns the switch on.
- Validation: Worker 172/172 and tsc; frontend tsc, eslint, 58 focused tests; migration-policy clean. NOT run: pgTAP 123 (54 planned), full pgTAP, permission gate, browser (no free Docker network pool for a second Supabase stack). Two image-processing tests fail in the full frontend run; this change does not touch them and they were not checked on the base branch.
### 2026-10-29 — Phase 1 backups and IDs-only R2 keys (branch `claude/project-thread-yjnwej`)

- Owner decisions: "Start Phase 1" on the backup plan (audit and plan: Claude Doc "R2 media and backups", 2026-10-28), then "Use stable IDs only, with separate user (`u/`) and organization (`o/`) namespaces … Existing keys must remain valid." [ADR-0027](../decisions/ADR-0027-r2-id-keys-and-backups.md).
- Backups: `ops/backups/` (db-backup, media-backup, restore-test, freshness, selftest, build-repo, three workflows, R2 lock and lifecycle rules, runbook README). The jobs run from a separate private repo `aladdin-backups` so their secrets stay out of this repo's workflows. Local proof: `selftest.sh` 17/17 against a local stack and a SeaweedFS S3 stand-in, exact restore (schema fingerprint, every table's row count, media sha256).
- Keys: migration `20261029120001` adds the immutable `media_storage_locations.storage_key`, minted by trigger for new backend R2 reservations; `app.media_edge_grant` returns it; service-role `media_storage_object` serves the app (`media.ts`, `delivery.ts`, `r2-provider.ts`) and the cleanup command in `scripts/media-storage.mjs` (which now also deletes variants). The media Worker accepts ids-only keys only in the namespace's own folder. pgTAP `104_media_id_storage_keys_test.sql` (37 checks); full suite 6,370 green.
- Local testing note: the selftest seeds two Storage files and removes them on exit; files left in local Storage break `100_historical_media_purge_test.sql` test 48.
- **Unfinished / owner steps:** review and merge the PR; the backup setup steps in `ops/backups/README.md`; Acceptance run; then a separate Production GO. Push `20261029120001` to Acceptance, then Production, before R2 uploads are switched on anywhere. Follow-ups: video keys under `u/`/`o/` if video ships; an R2 source for the media copy once Production media is on R2.


- 2026-10-29 17:22Z follow-up (owner review of #118):
  - **Numbering.** Renumbered to migration `20261029120001` and ADR-0027, because #113 holds `20261029090001` and `20261029090002` (both on Acceptance) and ADR-0025/0026. The WhatsApp OTP branch also uses ADR-0025; that branch needs its own renumbering.
  - **Permissions.** New permission contract `20261029120001.json` with exactly three reviewed additions. Once #113 merges, merge `main` into #118 and regenerate this contract from the combined replay, because the gate reads only the newest contract.
  - **Workflows.** Rebuilt around `plan.sh`/`plan-test.sh`:
    - a matrix decided by a plan job (`matrix` is not available in a job-level `if`);
    - a Production switch plus a typed confirmation, checked again in the scripts;
    - two cron firings for Cairo daylight saving.
  - **Labels.** Each label is pinned to its project ref, database host, Supabase URL, service-key claim and bucket.
  - **Snapshots.** Each snapshot's media inventory comes from its own dump and is stored next to it (same lock and expiry). Media copies are locked 365 days and never expired. The restore test checks inventory coverage, and freshness fails on an incomplete media step and, for Production, on uncovered R2 media.
  - **CI.** A new `backup-kit` CI job runs actionlint 1.7.7, shellcheck and the plan tests. actionlint could not be downloaded in the session container, so CI is the evidence.

### 2026-10-31 — Backup consolidation (PR #118 stays the source; branch `claude/project-thread-yjnwej`)

- Owner asks: use the new private repo `hmohamed080/aladdin-backups` (empty, inactive code only), no shared backup bucket, resolve the 90-day versus 366-day retention mismatch, reuse the Acceptance R2 media buckets, separate GitHub environments per project.
- `lib.sh`: the hardcoded shared bucket is gone. `expected_bucket` pins Production to `aladdin-production-db-backups` and Acceptance to `aladdin-acceptance-backups`; each is refused under the other label. R2 rules are now per bucket (`r2/production/{lifecycle,lock}.json`, `r2/acceptance/lifecycle.json`); workflows use per-project environments (`backup-<label>`, `backup-check-<label>`, `restore-test-<label>`).
- Retention: database 366 days, R2 media copies 90 days after they are written. A copy can be up to 31 days older than a snapshot that uses it, so the **guaranteed full-restore window is 59 days**; older snapshots are database-only and `media-verify.sh` reports `DATABASE-ONLY` instead of failing on expired copies. `retention-test.sh` (offline, in CI) fails if rules, constants and README drift.
- `build-repo.sh` builds INACTIVE by default (no `schedule:` trigger); `--scheduled` is for the activation GO.
- **Not done / owner steps:** nothing hosted was created or changed. `aladdin-acceptance-backups`, its tokens, the GitHub environments and the `--scheduled` build await the Acceptance GO. ADR-0027 is also used by the WhatsApp OTP worker branch (#127): renumber that one.

- 2026-11-01: owner chose Western Europe for Acceptance backups. The Acceptance backup bucket is **`aladdin-acceptance-backups-weur`** (private, Standard, r2.dev off, no lock; created by the owner). An earlier empty `aladdin-acceptance-backups` was created in ENAM by mistake of region and is left untouched, unused, pending the owner's decision. All config, tests and docs use the `-weur` name.

- 2026-11-01 first Acceptance backup (run 41291273477): database backup passed (155 tables, 2,189 rows, 197 migrations); the R2 media step was correctly marked incomplete (9 originals, 7 copied, 2 unreadable). Both unreadable rows are `avatar_uploads` in state `deleted` (superseded avatars of one test user; the current avatar copied fine), still `cleaned_at is null`, so the snapshot lists originals the app already retired. `r2-media-backup.sh` now classifies a failed read (not_found, access_denied, transient, other), retries only transient errors, logs counts without any object or bucket name, and still marks the snapshot incomplete (`r2-read-diagnostics-test.sh`). Decision pending: how to treat retired originals.

- 2026-11-01 retired-media handling (owner approved Option A, code and local tests only): the failed Acceptance backup's two "unreadable" originals were deleted avatars (state `deleted`, `cleaned_at` null). `ops/backups/r2-eligibility.sql` is the one rule for which R2 originals a backup requires; `snapshot-objects.py`, `r2-media-backup.sh` and `media-verify.sh` share it; the record reports `excluded_retired`. Tests: `r2-eligibility-test.sh` (real PostgreSQL parity), `r2-retired-media-test.sh` (deleted vs active avatar, shared references, missing active original, replacement race, restore verification). **Why `cleaned_at` stays null:** `removeMedia` (`frontend/src/server/storage/media.ts`) deletes the bytes inline after an avatar/cover/organization-image replacement and never calls `media_cleanup_complete`; the only caller of that function is the operator script `scripts/media-storage.mjs cleanup --execute`, which is manual and has no schedule. Not changed here (no hosted writes). **Unfinished:** decide whether the app should call `media_cleanup_complete` after an inline delete (or a scheduled cleanup run); the extra portfolio original in R2 is unreferenced by the database (6 ready portfolio rows, none pending or deleted) and was left alone.

- 2026-11-01 restore-test stack pin: the first Acceptance restore stopped at the STACK MISMATCH guard because CLI 2.110.0 starts gotrue v2.193.0 / storage-api v1.66.4, older than Acceptance's managed Auth/Storage (auth migrations through 20260831180000: SCIM, MFA recovery codes, one-time-token expiry; storage migrations through 0073: versioning, bucket lifecycle). Verified read-only on Acceptance (postgres 17.11, 82 auth and 74 storage migrations) and against the upstream tags: CLI 2.119.0 pins gotrue v2.197.0 + storage-api v1.79.28 + postgres 17.11.0.002, the exact pairing (storage 1.84.19 would add migration 0074, which Acceptance lacks). `restore-test.sh` now pins `RESTORE_SUPABASE_CLI_VERSION=2.119.0`; the guard is unchanged; `db-backup.sh` keeps its dump-tool pin. The local container registry is blocked in the session, so the stack itself was not started; the first hosted restore run is the proof.

- 2026-11-01 **Acceptance manual backup/restore milestone PASS** (owner-verified): backup 41297677151, restore 41299245228 (CLI 2.119.0, schema and row counts exact, 7/7 R2 originals), freshness 41299846162, snapshot `aladdin-acceptance-20261101T102928Z`. No hosted change by Claude. **Remaining before automatic Acceptance backups:** wrong-project test; `--scheduled` rebuild; `ACCEPTANCE_BACKUP_SCHEDULE=daily` 7-night trial; freshness-alarm test; owner approval for each. **Before Production:** see the readiness list in the thread report (buckets, tokens, environments, retention review, media still on Supabase Storage, stack pin check, owner GO).

- 2026-11-01 restore schedule safety gate (owner GO, code and local tests only): `plan.sh restore` decides whether the Monthly restore test starts. Manual runs are unchanged; a scheduled run needs `PRODUCTION_BACKUP_ENABLED=true` AND the new `PRODUCTION_RESTORE_SCHEDULE_ENABLED=true` (default off). `restore-test.yml` gets a `plan` job; the restore job, environment isolation and guards are untouched. `plan-test.sh` 86 checks. Production blockers recorded: bucket has only the default 7-day multipart-abort rule, no Object Lock (owner-verified); a database-only backup is not complete Production protection (freshness checks only media kinds whose switch is on). Nothing hosted changed; `aladdin-backups` main stays `66c8ad6` until the diff is approved.

- 2026-11-01 Production media coverage fails closed (owner GO, code and local tests only): coverage is judged from each snapshot's manifest (`storage_objects`, new `r2_required_originals`), not from `LEGACY_MEDIA_BACKUP` / `R2_MEDIA_BACKUP`. Freshness, `snapshot_done`, the restore snapshot pick and the media steps of the backup job all use it (`media_coverage`); a Production snapshot with uncovered files fails the job and is never skipped as done; counts must match the record exactly; empty inventories pass; unreadable manifests fail. `media-coverage-test.sh` 44 checks (mutation-checked). No switch or hosted setting changed.

## 2026-11-01 — Unified Media & Assets, Stage 2 (R2 core, isolation, no fallback)
- Runtime environment guard in `createR2Client` (bucket vs APP_ENV, Supabase project, backup buckets, shared buckets); `MEDIA_LEGACY_STORAGE_WRITES` + `R2_STORAGE_ENABLED` close new Supabase writes with no fallback; `R2_SITE_BUCKET` and `site/` key builders; allow-list test for direct Supabase Storage access. See `docs/operations/r2/r2-only-media-stage2.md`.
- Open: purchase-request photos still on Supabase Storage (owner decision).


## 2026-11-07 - OTP Production rollout, round 5 (integration/otp-main-20261107, nothing applied)

- Production is now at 195 applied (latest `20261107090002`, both #139 migrations in). 8 pending, 7 older than the latest: `db push --include-all` is required (dry run lists exactly the 8). Read-only checks against the CURRENT schema found no created object already present and no overlap with #139's objects; #139's v3 functions only call the v2 functions the older migrations replace.
- `migration-policy` now accepts a reviewed out-of-order migration through a sha256 pin in `supabase/migration-policy-reviewed.json` (applied files stay byte-for-byte unchanged); 6 pins, test added.
- Added `scripts/hosted-db/production-recovery-snapshot.sh` (dump-only reuse of the rehearsal backup commands, refuses unless history is 195 / `20261107090002`). Checklist updated (P-0b, `--include-all`, first step, blockers).
- NOT done: any Production write, merge, deploy, secret or activation; script not run against a database (syntax checked only).
- Recovery-safety follow-up (PR #143 review): `production-recovery-snapshot.sh` now validates the dump's COPY row counts against Production's SELECT counts (bracketed before/after, because Production is live) and the migration history, and writes `snapshot-meta.txt` only if valid. New `production-p2-push.sh` + tested `p2-gate.mjs` (17 tests) are the only sanctioned P-2: they enforce snapshot age <= 60 minutes (re-checked after the confirmation), the encrypted copy's passed recovery check (`encrypt-backup.sh` now writes `<folder>.tar.gpg.verified`), the Production project, 195 applied and exactly the 8 expected pending migrations. Local test against a throwaway Postgres: valid snapshot passes, a dump missing one row is refused, the gate accepts everything but the test project; the `pending` gate passes on real Production data (read-only list and dry run). Nothing was pushed to Production.

## 2026-11-07 - OTP P-4 tooling (draft PR, nothing applied)

- Production P-2 (203 applied), P-1 (grant key, fingerprint f52afdd8b900) and P-3 (D1 current) were done by the owner and re-verified read-only (727 live functions equal the reviewed permission manifest; the live frontend's 297 RPC names all exist).
- Added `scripts/hosted-db/provision-frontend-otp-secrets.mjs` (+14 tests): P-4 as ONE undeployed frontend version via `wrangler versions secret bulk` with the JSON on stdin from hidden prompts (never `wrangler secret put`, which deploys immediately). It checks the live version is the only deployment at 100% and the latest version before and after, refuses the grant key, and verifies the new version's bindings are the live version's plus exactly the four new names. Its read-only preflight was run against Production and passed; the write path was only tested against a fake wrangler. Checklist P-4 rewritten. No Production change was made by this work.
- P-4 done by the owner (undeployed version 3fc37397-9157-4fa6-8fce-d32dffe0a194, live a3b08a22 still 100%). The script's postflight reported a runtime difference that was only Cloudflare's documented asset defaults; the comparison now normalizes only `assets.html_handling` (auto-trailing-slash) and `assets.not_found_handling` (none), plus a read-only `--verify-version=<id>` mode (28 tests). The created version was verified with it, read-only. Nothing else was created, promoted or deployed.
- P-6 verification plan corrected: `worker-preflight.mjs` is not a Production gate (needs a public URL, assumes allowlist mode; Production is private with recipient mode open). New read-only `edge/whatsapp-otp-worker/scripts/check-production-deployment.mjs` (+11 tests, Worker suite 197/197) checks the deployment, the deployed bindings against `wrangler.production.jsonc` and the safety variables, empty D1 switch tables, and that the Worker is not reachable from outside. The authenticated runtime probe is scheduled as P-7a after the frontend upload, and the expected `app_404` attestation failures until promotion are documented. Nothing was deployed or changed in Production.

## 2026-11-07 - PR #144 final review fixes for check-production-deployment.mjs (agent)

- Wrangler now runs as `node node_modules/wrangler/bin/wrangler.js` with `shell: false`, so the D1 SQL (spaces, parentheses) is one argument on Windows; verified with a real read-only Production D1 SELECT (sw 0, au 0, att 0, al 1, `changed_db:false`).
- Bindings are validated by exact type and structured fields (d1, secrets_store_secret, service, plain_text), not JSON substring matching.
- Privacy and cron are proven by read-only Cloudflare API calls (workers.dev and previews off, no custom domains, no routes in any account zone, cron equals config); needs a read-only `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`; HTTP probes are supplementary. Worker suite 202/202, tsc clean.
- No Production writes, no deployment, no P-4 rerun, nothing promoted. WhatsApp delivery OFF.

## 2026-11-07 - PR #144 final blockers (agent)

- BLOCKED cause: the ruleset (`required_review_thread_resolution`) with one unresolved Codex P2 thread (Wrangler secret logging); required checks were green. Fixed in code (child env forced) and the thread is answered on the PR.
- P-4 run assessed from Wrangler's local debug log (counts and masked structure only): request/response bodies omitted, no secret strings, sanitize unset; exposure ruled out, no rotation recommended.
- D1 binding validated by `database_id` (API-shaped fixtures); zone/route/domain discovery paginated and refuses partial results; owner commands given for Git Bash.
- No Production writes, deployment, merge, rotation or P-4 rerun. Delivery OFF.

## 2026-11-07 - P-6 recorded complete; P-7 prepared (agent)

- Recorded P-6 (private OTP Worker version `4415c515`) with the owner's independent Cloudflare API evidence and an agent read-only re-check (config, one version at 100%, bindings, D1 switch tables empty, frontend `a3b08a22` still alone at 100%).
- Verified `main` (`5861d879`) contains the integration branch, #143 and #144 with green CI. Found: `CLOUDFLARE_PRODUCTION_ENABLED=false`, no required reviewer on `cloudflare-production`, Acceptance preview on an older build (`47d4fe0b`).
- Added `scripts/hosted-db/verify-frontend-upload.mjs` (+7 tests): read-only post-upload check of secrets and bindings by name and type; checklist now has the A to D execution sequence, L3/L4/P-7a tests and rollback.
- No upload, deployment, merge, promotion, WhatsApp enablement or Production data change.

## 2026-11-08 - P-7 plan pinned to release candidate 78d1b5c0 (agent, Track B)

- Merged `origin/main` (`78d1b5c0`, includes Admin Backups #140) into the #145 branch. Targeted tests (verify-frontend-upload, provision-frontend-otp-secrets): 37 pass.
- Reviewed `verify-frontend-upload.mjs`: fixed the JSON extraction (a wrangler banner line containing `[` could be taken as the JSON start; now every line start is tried and it fails closed). Test added. The real read-only run still refuses the P-4 version as "not a new upload".
- Checklist: P-7 pinned to SHA `78d1b5c0c743ef3afb40285d01baeb8d62152692`; A1 to A3 must be redone (preview runs `5861d879`); new Gate M: the frontend depends on 4 migrations not yet in Production (`20261105090001`, `20261107090004` to `090006`), so upload/promotion is blocked until they are applied with `--include-all` (runbook in #148). Rollback stays `wrangler rollback a3b08a22...`, never delete.
- No Production write, upload, deployment, merge, secret change or WhatsApp enablement.

## 2026-11-08 - P-7 sequence finalized (Track B)

- Merged `origin/main` (`a0aa2296`, #148: migration runbook and P-2 gate scripts; no application code) into the #145 branch.
- `verify-frontend-upload.mjs`: new optional `--expect-sha=<40 hex>`; asserts the version annotation `workers/message` equals `upload-only <12 hex>` (what the workflow's `--message` writes). It is a label, not a build attestation; the run's head SHA stays a mandatory manual cross-check. 2 new tests (targeted suites: 39 pass).
- Checklist: RC rule (`main` HEAD, application-identical to `78d1b5c0`, proven by an empty diff of the application directories), single B0-B3 sequence with stop conditions, Gate M now blocks promotion (D1) only, since `frontend-upload` has no database access (confirmed from the workflow), rollback block clarified.
- No Production write, upload, deployment, merge, secret change or WhatsApp enablement.

## 2026-11-08 - Migration dry-run preparation (agent)

- Read live migration history of both hosted projects (read-only): Acceptance 203 / `20261107090002`, Production 203 / `20261107090003`. The Production P-2 gate and snapshot scripts still expected 195 / 8 pending; updated to 203 / 4 pending (`20261105090001`, `090004-090006`), ending at 207 (PR #148, merged as a0aa229).
- Wrote `docs/operations/MIGRATION_DRYRUN_RUNBOOK_20261108.md` (preflight, dry-run, backup gates, rollback). Review fixes: the permission gate is local-container only; `restore-acceptance.sh` is Acceptance-only and cannot restore into a new project.
- PR #153 adds `acceptance-preflight.sh` + `acceptance-gate.mjs` and `verify-permissions-readonly.sh/.mjs`; offline tests 106/106 across `scripts/hosted-db/*.test.mjs` and the history guard; doc links 0 broken.
- Outstanding: adapt `production-rehearsal.sh` (pinned to an old SHA and baseline) for the Production recovery rehearsal required before any Production GO; first real run of the new scripts is a read-only Acceptance baseline (needs owner GO). No hosted change was made.


## 2026-11-08 - Hosted Acceptance E2E: Cloudflare Access service-token support (agent)

- L1 run 42450831535 stopped at its preflight: the preview is behind Cloudflare Access and the workflow had no token (0 tests ran).
- Code-only fix on branch fix/acceptance-e2e-access-token-20261108: exact-origin Access headers (no global extraHTTPHeaders), no redirect following, fail closed on missing credentials or an Access redirect; tests in frontend/e2e-acceptance/access.test.ts; owner setup in docs/operations/ACCEPTANCE_E2E_ACCESS_TOKEN.md.
- No secret created or changed, no Cloudflare Access policy changed, nothing merged, deployed or re-run.

## 2026-11-08 - P-7 checklist re-pinned to RC fc62c4b5 (Track 1)

- Merged `origin/main` (`fc62c4b5`, #147 and #148) into the #145 branch; only `AGENT_WORK_LOG.md` conflicted (kept both sides).
- RC rule now precise: RUNTIME path list plus the exact `git diff --stat fc62c4b5... origin/main -- <paths>` command (must print nothing, else stop and re-fix the RC). Stale facts fixed: Production is 203 applied / 4 pending, rollback target `a3b08a22-f82e-4851-9786-9442c01e43c8` (not `39bdf3a2`; also fixed in the migration runbook and release plan). `production-post-migration-check.sh` (expects 191 versions) now exits 2 and the checklist says not to use it.
- `verify-frontend-upload.mjs`: `--expect-sha` is now required (without it an older version with identical bindings would pass); tests updated (39 pass). Checklist: B1 run lookup restricted to workflow_dispatch on main, switch-timing note, explicit "next executable step" (A1) and the gate list.
- No Production write, upload, deployment, merge, secret change or WhatsApp enablement.

## 2026-11-08 - Acceptance apply plan and readiness gates (agent)

- Owner ran the Acceptance dry-run on Scorpion: 203 applied, exactly 090003-090006 pending, no drift, permissions 731/731 vs `20261107090002`. Cross-checked read-only from the cloud session. Nothing applied.
- Added `acceptance-apply.sh`, `acceptance-postcheck.mjs`, `table-counts.sql`, `acceptance-structure.sql` and the gate `post` mode (PR #153). Offline tests plus a stubbed-CLI exercise of the apply script. Runbook sections F-H hold the evidence, gate status and exact plan.
- Open: backup freshness decision (4 auth rows touched since the 06:08Z snapshot), merge of #153 before the apply, owner GO. No push, merge or Production change.


## 2026-11-08 - #145 final review after #153 (Track 3)

- Merged `origin/main` (`7d965394`, includes #153) into the #145 branch; only `AGENT_WORK_LOG.md` conflicted (kept both sides). Targeted tests pass (56).
- Re-read `verify-frontend-upload.mjs` and the P-7 sections against the current `cloudflare-production.yml`: stage `frontend-upload`, environment `cloudflare-production`, `CLOUDFLARE_PRODUCTION_ENABLED == 'true'`, message `upload-only ${GITHUB_SHA::12}` all match what `--expect-sha` checks. No defect found.
- Checklist state lines: A1 done (preview `d8ff501d` from `fc62c4b5`); owner-reported manual L1/L2 summary PASS (per-row evidence incomplete, PR #151); next gate Gate M / B0-B3 per the owner's approvals. Nothing beyond what the owner reported is claimed.
- No Production write, upload, deployment, merge, secret change or WhatsApp enablement.

## 2026-11-08 - Production phone sign-up secrets tooling (agent, draft PR #145, nothing run against Production)

- Finding (read-only, names only, P-4 version `3fc37397`): Production lacks `PHONE_OTP_DELIVERY`, `PHONE_OTP_HMAC_KEYS`, `PHONE_VERIFICATION_ENABLED`, `PHONE_SIGNUP_VERIFICATION_ENABLED`, `PHONE_SIGNUP_COOKIE_SECRET`; the new sign-up cannot work without them. The old frontend ignores them and the database switches stay the instant gate.
- New `scripts/hosted-db/provision-frontend-signup-secrets.mjs` (+ test): dry run by default; apply needs a typed phrase naming `aladdin-frontend-production`; values generated in memory, stdin only, never printed; refuses unless live `a3b08a22` is alone at 100% and the latest version is the P-4 version; read-only post-check by names. Shared constants (`P4_VERSION`, `SIGNUP_SECRET_NAMES`) live in `provision-frontend-otp-secrets.mjs`; its `checkNewVersionContents` gained an optional `names` parameter (P-4 behaviour unchanged).
- `verify-frontend-upload.mjs`: expected secret set is now the P-4 set plus the five (exact names, secret_text); a missing one, an unknown extra, or the P-4-only set is refused; `--expect-sha` still required.
- Checklist: new section "Production phone sign-up secrets (5)" with the owner commands and the order provision, 0% upload, verify, override-header check, promote.
- Validation: `node --test` on the three hosted-db test files, 55 tests pass. No Production write, upload, deploy, secret creation, merge, dispatch or WhatsApp activation.

## 2026-11-08 - WhatsApp OTP release prep re-pinned to main d0517c2f (Track 3)

- Merged `origin/main` (`d0517c2f`, #152/#153/#156) into the #145 branch; clean merge, no conflicts. `node --test scripts/hosted-db/*.test.mjs`: 125/125 pass.
- Runtime diff `fc62c4b5..d0517c2f` over the RC runtime paths is exactly one line (`frontend/package.json` script `e2e:acceptance:headed`). RC baseline in the rollout checklist re-pinned to `d0517c2f`; A1 preview `d8ff501d` was built from `fc62c4b5` (not `d0517c2f`) and is runtime-equivalent to `d0517c2f`; L1 evidence (11/11) is preserved and L2 per-row evidence stays marked incomplete. L1 row now names the headed real-browser run (11/11) instead of the headless workflow.
- No hosted write, deploy, secret change, migration or OTP activation. Delivery stays OFF. Next owner-gated steps unchanged: B0 to B3 (0% upload + `verify-frontend-upload.mjs --expect-sha`), C, Gate M, D1.


## 2026-11-08 Track 2: Production recovery rehearsal adapted
- `production-rehearsal.sh` now takes `--sha`, expects exactly the 4 pending Production migrations, applies them with `--include-all`, and verifies history, structure, row counts and permissions (contract 20261107090006). Old 26-migration pins/manifest/fingerprint baseline removed. `rehearsal-selftest.sh` updated to Production's 203-applied state.
- Not yet executed with Docker (cloud container has none). Next: Scorpion self-test, then the real rehearsal against a fresh Production snapshot; Production push still needs a separate owner GO.

## 2026-11-08 - RC re-fixed to main b44061a1 (Track 3)

- Merged `origin/main` (b44061a1, #160/#161/#164) into the #145 branch; only `AGENT_WORK_LOG.md` conflicted (kept both sides).
- The runtime diff against `d0517c2f` is NOT empty: #160 (frontend phone sign-up delivery-availability gate) and #161 (OTP Worker `open` recipient mode for acceptance). Per the RC rule the baseline is re-fixed to `b44061a1`; preview `d8ff501d` (from `fc62c4b5`) is no longer equivalent, so A1/A2/A3 must be redone. Production Worker `4415c515` behaviour unchanged (production config untouched); redeploy decision is the owner's.
- No hosted write, deploy, secret change, migration or OTP activation. Delivery stays OFF.

## 2026-11-08 - A2 gate uses the headed run (Track 3)

- Codex finding on #145 (P2): the A2 command and gate list still dispatched the headless workflow, which cannot pass real Turnstile. A2 is now `pnpm --filter frontend e2e:acceptance:headed` (owner-run, real browser) everywhere in the P-7 sequence. Docs only; no hosted change.

## 2026-11-10 - Track A: Admin Backup & Recovery activation readiness (agent)

- Finding: #140 is deployed and migration 090006 is on both databases, but nothing could run `admin_backup_initialize` (service role only, no tooling), and `BACKUP_GITHUB_*` was undocumented. Added `ops/backups/admin-initialize.sh` (read-only preflight by default; `--apply` needs typed phrase, super-admin actor, pinned project/key), `admin-initialize-test.sh` (12 shimmed checks, wired into CI), `.env.example` entries, and `docs/operations/BACKUPS_ADMIN_ACTIVATION.md` with the exact owner GO list for Acceptance and Production.
- Local checks green: plan-test 86/86, restore-pin 7/7, target-guard 20/20, workflow-isolation, runtime-schedule 7/7. DB test 124 and vitest not run here (no Docker/deps).
- No hosted write, deploy, migration, dispatch, secret or schedule change. Backups stay OFF; Admin Backup initialization remains uninitialized pending GO-A1..A5.

## 2026-11-11 - Remove the registration 18+ age attestation (agent)

- Owner decision: remove the interim `ageConfirmed` requirement from every registration path. Removed the checkbox (`age-confirm-checkbox.tsx`), the schema field and form helpers in `password-policy.ts`, the server gates in email, phone, OAuth (`entryCallbackUrl`/`completeEntryOAuth`, callback route, OAuth buttons), staff invitation, onboarding and finish-registration, and the `ageConfirmLabel`/`ageNotConfirmed` copy. OAuth now applies a landing-page account type without an attestation. Privacy/Terms copy (EN/AR) no longer claims a sign-up confirmation.
- Tests: the age-required unit tests became works-without-it tests (password, phone, OAuth, staff); `age-attestation-gates` and `age-confirmation-copy` tests deleted; E2E helpers/specs no longer tick a box. `form-limits.test.ts` had passed only because the missing age field failed the schema; it now tests the real bounds.
- Preserved: Turnstile CAPTCHA, OTP, account-type restrictions, consents, authentication, permissions. No username or date of birth is collected. No migration, data deletion, backup or hosted change.

## 2026-11-12 - Production release media mode (agent)

- `Cloudflare production` stage=check on `6b94bdbf` passed (run 43181919879). Production DB read-only preflight: 207 applied, exactly `20261110090001` and `20261110090002` pending, no drift; media functions equal the pinned pre-media definitions. The live frontend Worker (`38d2db8a`) has R2 OFF while the committed config has R2-only ON, so a plain upload of `main` would switch media writes at promotion.
- Added `media_mode` (default `legacy-hold`, or `r2-only`) to the production workflow: `--var` overrides for R2 off / legacy writes kept, verified before anything is built or uploaded (`check-cloudflare-production.mjs --verify-media-mode`), fail-closed helper `production-media-vars.sh`, tests in `production-config.test.ts`. The committed R2 cutover config is unchanged. Not run: `CLOUDFLARE_PRODUCTION_ENABLED` is still `false`; no upload, db push, promotion, R2 activation, backup or data change.

## 2026-11-12 - Sign-in/sign-up UX: remove "Continue registration", explicit existing-account warning (agent)

- Owner decisions: (D1) remove the "Continue registration" entry, page, form and backend, but keep the interrupted-registration recovery by reopening the code step on `/auth/sign-up` from the existing `reg_email` cookie; (D2) answer an already-registered email or mobile number with a warning and a "Sign in" link carrying what was typed, bounded by CAPTCHA and the durable limiter; (D3) the sign-in footer link reads "سجّل الآن" / "Sign up now".
- Built: `/auth/continue-registration` now redirects to `/auth/sign-up`; `continue-registration-form` (+test) deleted; footer links and notice removed; `sign-up-form` takes `pendingEmail`; resend/verify no longer fall back to the cookie; `continueToSignIn` + `signInPrefillIdentifier` (httpOnly `signin_prefill`, 120 s, `/auth`); email path returns `accountExists` and spends the `sign-up` budget (`email:` key) only on a GoTrue `user_already_exists` answer (after the CAPTCHA passed), degrading to the neutral reply once it is spent; phone path runs `isCanonicalPhoneTaken` after Turnstile and the limiter; the 500 ms floor was removed from `requestPasswordSignUp`.
- Docs superseded: enumeration section of `docs/frontend/auth-password-preview.md`, the UX-vs-enumeration decision in `PHONE_SIGNUP_R1_REGISTRATION_INTEGRATION.md`. No migration, no hosted change, no deploy.

## 2026-11-12 - P1 cleanup readiness and progress report (agent)

- Read-only audit of Production and Acceptance (both 209 migrations) plus code scan: sign-in, sign-up, registration and admin no longer use username or DOB; the data (856 / 18 usernames, 3 / 13 birth dates, 2 / 11 Auth metadata and identity copies, 863 / 20 audit rows) and the schema remain. Production `birth_date` is 3 (was 4 on 2026-11-10): re-baseline before M2.
- Wrote `docs/operations/account-identity/P1-CLEANUP-READINESS-20261112.md`: object list, risks, ordered plan with exact scope, tests and rollback limits, recommended M3 split (expand, app release, drop), blockers. Verdict NO-GO to execute, GO to prepare. Progress board and change log (v1.8) updated.
- Nothing executed: no data deletion, migration, backup, merge or deployment. R2 is handled by another agent.

## 2026-11-12 - P1 cleanup readiness revision 2 (agent)

- Owner review of #184 applied: (1) a verified backup and restore test now precede every irreversible step (Auth scrub, M2, audit redaction, M3b); the reversible function-only M3a and the app release come before the backup. (2) M3 redesigned and proven in a throwaway postgres:17 container (`drafts/DRAFT_m3a_pending_registration_transition_proof.sql`, runner `drafts/run-m3a-transition-proof.sh`): `consume()` cannot be overloaded or change its result in place, so M3a keeps its shape (username NULL), `save` gets a username-less overload, M3b recreates `consume()` in the drop transaction; an untyped positional call to `save` is ambiguous, callers use named arguments. (3) Phone-alias recovery verified read-only: recovery is email only, phone proofs are sign-up only, support contact unset: no self-service recovery for 636 accounts (owner decision). (4) Production `birth_date` 4 to 3 reconciled as most likely a deleted account (no orphans, no nulling trace, one admin delete logged 2026-11-11 16:19 UTC; not provable). M2 uses relative counts. (5) PR sequence PR-A..F with gates; #128/#129 HOLD. (6) R2: live Worker `32d08bff` is r2-only but the workflow's `media_mode` default is `legacy-hold`; rule: run frontend uploads with `media_mode=r2-only` and compare flags with live; follow-up PR proposed. No message was sent to any session (R2 agent not identifiable).
- Nothing executed on a hosted project: no data change, migration, backup, merge, environment change or deployment.

## 2026-11-12 - P1 PR-A: M3a migration written, not applied anywhere (agent)

- Added `supabase/migrations/20261112090001_pending_registration_stop_reading_username.sql` (function-only expand step): `pending_registration_consume()` keeps its signature and result shape but returns `username` NULL and no longer reads the columns; new username-less overload `pending_registration_save(uuid, activity_audience_kind, text, integer)` (service_role only) next to the unchanged old one; `admin_users_directory` and `admin_user_detail` no longer emit a `username` key. Nothing is dropped.
- Permission contract `20261112090001.json` (755 functions); forward-fix `scripts/hosted-db/forward-fix/m3a-restore-previous.sql` pinned by sha256 as the new `m3a` plan in `acceptance-gate.mjs` (209 -> 210). Locally proven on a clean replay: M3a changes exactly 4 catalog objects, and the forward-fix restores the pre-M3a catalog fingerprint exactly.
- pgTAP `127` added; `82`, `118`, `125` and the lease concurrency script updated (untyped 4-argument positional calls to `pending_registration_save` are now ambiguous, so they pass an explicit TTL; the deployed app binds by name and is unaffected).
- Not applied to Acceptance or Production; no data, backup, R2, frontend or deployment change.

## 2026-11-12 - Production release safety: match-live, timing floor (agent)

- Owner request after #185: fix the unsafe `legacy-hold` default, keep Production R2-only, finish the skipped mobile auth E2E, verify email sign-up timing protection, test the warning in AR/EN light/dark, check migration compatibility, deploy and validate Acceptance first, prepare (not run) Production upload and promotion.
- `media_mode` is now `match-live` (default, fail closed: reads the ACTIVE Production version's media flags from the Cloudflare API and carries exactly those) or `r2-only`; `legacy-hold` removed; every mode refuses `MEDIA_LEGACY_STORAGE_WRITES != false`. New `--verify-version <id>` check, run by the workflow after `frontend-upload` and by the owner before promoting. Tests use a local Cloudflare API stand-in (CLI and sourced helper run for real).
- Email sign-up timing protection restored: `requestPasswordSignUp` pads BOTH neutral outcomes (genuine "code sent" and the budget-spent reply for an existing address) to the 500 ms floor; the explicit warning needs none. Unit test measures both.
- No R2 resource, secret, migration or hosted database change.

## 2026-11-12 - P1 PR-B: app stops using the username database objects (agent)

- `savePendingRegistration` now calls the username-less `pending_registration_save` overload by name with NO `p_username` (requires M3a applied in the target database BEFORE this code is deployed). Deleted the dead code: `checkUsername`, `chooseUsernameAction`, `features/installer-phone-auth/username.ts`, `lib/identity/username.ts` and their tests; removed the `profile_set_username` steps from the two local-integration fixtures and the `username` key from the identity snapshot SQL; `database.types.ts` gets the additive overload.
- No database change, no hosted write, no deployment, no R2 change. Backups, Auth scrub, M2, audit redaction and M3b stay blocked.

## 2026-11-12 - Sign-up warning on hosted GoTrue (agent)

- Finding: the "account already registered" warning only handled GoTrue's error `user_already_exists` (local stack). Hosted Supabase returns an obfuscated user with empty `identities` instead, so a confirmed email went to the OTP step with no code.
- Fix: `requestPasswordSignUp` also treats `identities.length === 0` as an existing confirmed account (same budget, same degrade to neutral, nothing staged). Missing `identities` is treated as a new registration. Unit tests cover empty, populated and missing. No migration, no R2/secret/hosted-DB change.

## 2026-11-14 - Brand landing page replaces `/` (agent)

- `/` now renders `features/landing-brand` (hero with video dialog, roles, services, product market carousel, how, why, experience, partners marquee, FAQ, CTA, footer) in the owner's brand identity (navy/sand/terracotta/cream; 29LT Bukra + Hurme Geometric Sans via `next/font/local`, files in `features/landing-brand/fonts`, committed on owner approval). Brand colours/fonts are scoped to the landing wrapper only (`--lb-*`); they are NOT yet in `design/tokens` - the design-system governance update (tokens JSON, DESIGN.md, CHANGELOG version bump) is still open.
- Hero stat pills show real counts only (active users, active organizations, published products) via the new `countLandingPublicStats()` in `lib/supabase/admin-server.ts` (head counts, 10 min per-isolate cache, hidden when unavailable or zero). This is a new narrow service-role use.
- Market cards use the existing `previewProducts` sample data; the sample label was removed to match the mockup and is NOT shown (owner decision 2026-11-15: stays until real products are wired, which must happen before Production). Partner names (JOTUN, GROHE, Roca, KOHLER, PORCELANOSA) are kept per owner decision.
- `next.config.ts` gains `landing-brand` in `images.localPatterns`. No migration, secret, R2 or deployment change; merge and production deploy left to the owner.

## 2026-11-15 - Brand landing: four-colour palette registered, responsive pass (agent)

- Owner restricted the landing to exactly four colours: `#071A2D` navy, `#D8C7A6` sand, `#B96F52` terracotta, `#F2E9D8` cream. Registered as the `brandLanding` scope (design system 1.2.0): `design/tokens/colors.json`, `DESIGN.md` frontmatter + metadata, `design/CHANGELOG.md`, `frontend/src/styles/tokens.css` (`--landing-*`), Tailwind `brand.landing-*`. `landing-brand.module.css` now derives every other tone as a `color-mix()`/alpha of those four; white, black, the red heart and the extra navy/terracotta hexes are gone. Small accent text uses `terra-text` (5.9:1 on cream) because terracotta alone is 3.2:1.
- Responsive tiers: desktop tree >= 701px (tablet rules at <= 1100 and <= 960: burger nav, hero grid, 2-column roles, 3-up carousel, scrolling chips), mobile tree <= 700px (2-column services/why and stacked experience card at <= 480, 2.3-card carousel). Checked 320-2560px, no horizontal overflow.
- Landing root sets `lang="ar" dir="rtl"` itself. No migration, secret, R2 or deployment change.

## 2026-11-15 - Craftsman profile completion -> verification request (branch feat/craftsman-profile-verification-20261115)

- `/home/profile` is the single place a Craftsman (`installer_technician`) completes the professional profile. `/onboarding/professional` and `/review` redirect Craftsmen there; other professionals keep the wizard. "Save and continue" is now "Save changes" and stays on the page (data, completion ring and verification status refresh); "Save as draft" removed (identical behaviour).
- Migration `20261115090001_craftsman_profile_verification_submit.sql`: `craftsman_profile_verification_submit()` files ONE professional verification request through the existing `verifications` table when `app.profile_completion` is 100, including when the account type is already `installer_technician` (which `request_account_upgrade` refuses and `individual_submit_professional` skips). Never approves; approved is never reset; rejected is never auto-resubmitted; `needs_more_info` is resubmitted on save. pgTAP `135` (26 checks).
- Triggers (best-effort, idempotent): save profile, create portfolio project, confirm avatar, save phone.
- NOT applied to any hosted database. Apply order note: version `20261115090001` is later than the pending `20261114090002`-`090005`; apply those first or record history accordingly.
- Manual Resubmit after a rejection: `craftsman_profile_verification_submit(p_after_rejection => true)`, only at 100%, files ONE new request (rejected row untouched); repeats return `already_open`. Status card on `/home/profile` shows the reason and the Resubmit / Request verification buttons (disabled while pending). A failed automatic submission is reported as a failure and can be retried from the card.
- Approval recheck: trigger `craftsman_review_complete` refuses `approved` for a Craftsman professional request unless the profile is still 100% complete (does not redefine `review_approve`). Admin copy for this error lives in #192's `mapReviewError`.

## 2026-11-15 - Admin-initiated verification, no completion requirement on Admin approval, derived "Needs attention" (integration branch)

- Policy: authorized Admins may initiate / approve / reject professional user and organization verification without a user-submitted request, regardless of profile completion. 100% stays the requirement ONLY for the automatic user-submitted Craftsman request (`craftsman_profile_verification_submit`, unchanged).
- Forward-only corrective migration `20261115090002_admin_initiated_verification.sql` (NOT applied to any hosted database yet): adds `admin_initiate_verification(subject_type, subject_id, reason)` (existing RBAC: `users.verify`; `organizations.verify` + Administrator tier; reason 5..500 chars to the audit log only; ordinary `submitted` row marked `initiated_by_admin`); DROPS the Craftsman completion approval guard of `20261115090001` (so the 20 legacy Production requests are not blocked); patches `admin_users_directory` with a DERIVED `attention` status filter/count (verified AND `app.profile_completion` < 100; nothing stored, never revokes).
- UI: Users list tab "Needs attention" + "Profile incomplete (N%)" badge; "Start verification" (reason dialog) on Users / Organizations where no request exists.
- Still enforced and NOT bypassed: showroom "complete business information" check on approval, identity / ownership / phone verification, no-self-review, assigned-reviewer rule.
- pgTAP 135 (34) and 136 (47); contract `supabase/permissions/20261115090002.json` (adds the initiate function, removes the guard function).

## 2026-11-15 - Redis enabled for Production in config (agent)

- Owner approved Redis for Production, sharing the preview's Upstash database (decision recorded in ADR-0019, Revision 2026-11-15). Done in config only: production vars `REDIS_CACHE_ENABLED=true`, `REDIS_REST_URL`, `REDIS_KEY_ENV=production`; `REDIS_REST_TOKEN` added to `secrets.required`. The production guard script and its tests changed from "Redis must stay off" to "Redis on needs the REST URL, the `production` prefix and the secret"; `redis-guards.test.ts` now expects exactly the preview and production blocks to be on, with different key prefixes.
- Not done (needs the owner): set the Worker secret `REDIS_REST_TOKEN` for `--env production` (I have no Upstash or Worker-secret access), then deploy and promote. Verify with `/api/health` (`cache: ok`).
- Related: the landing counts cache (memory, data-centre cache, Redis, database) is a separate PR; the code works with Redis off.


## 2026-11-15 - Legacy URLs and retired entry redirects removed (agent)

- Cause investigated: some visitors saw `ERR_QUIC_PROTOCOL_ERROR` or slow loads. Cloudflare, DNS, certificates and GitHub were healthy; Worker errors 0. Measured on the production Worker (Observability, 6 h): `GET /` used more than 300 ms CPU in 42% of 283 requests and over 1 s wall time in 19%; the three landing-stats count queries themselves run in 0.2-3.8 ms (tables are tiny), so they are not the slow part. A fresh isolate still queries Supabase for them, which a shared cache (Redis, ADR-0019) would avoid; that change is on branch `fix/landing-stats-shared-cache-20261115`, not merged, and Redis stays off in Production.
- Cloudflare (owner-approved, done in the dashboard): custom WAF rule "Block legacy website paths", action Block. Matches the old site's `/b2b_web_site/`, `/b2c/accounts/`, `/uploads/albums_images/` (and `b2b_web_site` in a query string), `/b2b/api/uptime-home`, and the retired `/installer/`, `/temporary/craftsman/` and `/showroom/sign-*` URLs. None of these is a route of this app. Verified live: they answer 403; `/`, `/auth/*`, `/api/health`, `/showroom`, `/b2b` and `/home` are unchanged. To undo: Security > Security rules > delete or disable the rule. Bot Fight Mode was deliberately NOT enabled (it can challenge the WhatsApp OTP worker's calls on the Free plan).
- `/b2b/api/uptime-home` was an UptimeRobot check (every 5 min, `UptimeRobot/2.0`, about 282 requests a day, two Worker invocations each because `/b2b` redirects to sign-in). The route never existed here and nobody on the team holds that account, so it is blocked; use `/api/health` for any future monitor.
- Code: the six retired-page redirects are deleted from `frontend/next.config.ts`; the tests and docs that described them are updated (ADR-0025 revision, installer-phone-auth, entry-auth-methods, ACCEPTANCE_E2E_ACCESS_TOKEN, CLAUDE.md). Earlier shared links to those URLs now 404. Not deployed.

## 2026-11-16 - Landing speed on slow phones; scanner WAF rule and auth rate limit

- Evidence: Cloudflare real-user data (7 days): LCP P75 1.5 s, TTFB P75 575 ms, 30% of TTFB samples poor, redirect time P75 1.37 s (the plain `http://` first hop). 8% of requests (1.84k of 23k in 24 h) arrive over plain http. Slow-4G mobile trace: LCP 4.3 s, hero image 2.2 s, no `fetchpriority=high`, 8 fonts (~280 KB) preloaded beside it.
- Code (PR #210): `fetchPriority="high"` on both hero images; `hurme` fonts no longer preload; both heroes share `HERO_SIZES` and quality 65 (`images.qualities` allows 65) so a phone fetches one 750w file instead of 1200w.
- Cloudflare (owner-approved, dashboard): custom rule "Block common scanner paths" (Block) and rate-limiting rule "Rate limit auth POST" (20 POSTs per 10 s per IP on `/auth/*`, block 10 s). Verified live: `/.env`, `/wp-login.php`, `/x.php`, `/api/dev/check-version` answer 403; `/`, `/auth/sign-in`, `/legal/privacy` answer 200. Scanner traffic seen: one Belgian cloud IP probing `.env`, `.git`, `.aws` files. Min TLS raised to 1.2 by the owner. HSTS stays as the Worker's `max-age=63072000` (no preload, by decision). Cloudflare Traces left off (billing starts 2026-12-01, no need).


## 2026-11-21 — PR #216 acceptance checks (colour accuracy, HLS on a throttled link)
- Measured, not assumed: [`media-policy-acceptance-20261121.md`](media-policy-acceptance-20261121.md). Colour (CIEDE2000): profile conversion correct; PNG in-gamut max dE 0.85; JPEG q90 mean <= 1.0 but isolated edge pixels reach 4-6 (flagged); out-of-sRGB-gamut colours clip. Found and fixed a real bug: `png({ effort })` made sharp quantise PNG originals to 256 colours (fix + regression test, `cf6e0e56`).
- HLS 720p: clean on 4G; switches down on slow links; Slow 3G (0.5 Mbit/s) stalls because no rung is below 360p (a 240p rung is an owner decision, not made).
- Open: admin-configurable media caps (follow-up PR stacked on this branch, requested by the owner via the Marketplace session).

## 2026-11-21 — Admin-configurable media upload limits (follow-up PR stacked on #216)
- Migration `20261121090002_media_limits_admin.sql`: `media_limits` table (defaults = the current caps: 3 MB avatar/organization, 10 MB the other image places, 100 MB each video place), hard ceilings 20 MB image / 1 GB video and floors 100 KB / 1 MB enforced by the database, an append-only audit event on every change (who, old, new, reason), permissions `media_limits.view` / `media_limits.manage`, RPCs `media_limits_get` (service) and `admin_media_limit_set` (permission-gated). pgTAP 140 (27 tests); 103 and 139 updated.
- Server enforcement reads the stored value (30 s cache, dropped on save, falls back to the compiled default) in every upload path; client hints come from `/api/media-limits`. Admin page `/admin/media-limits`. The platform ceiling, not the current limit, bounds what already-stored files may be served, so lowering a limit never breaks existing media.
- Verified on the local isolated stack only; not applied to Acceptance or Production. The page itself was not rendered in a browser.

## 2026-11-22 — Acceptance gate plan `media-notify` (20261121090001..003)
- `scripts/hosted-db/acceptance-gate.mjs`: new plan `media-notify` (232 -> 235, pre-contract 20261116100014, post-contract 20261121090003, fresh restore-verified backup of >= 232 migrations required) with its expected-change list; pinned forward-fix `forward-fix/media-notify-remove.sql` (sha256 in `FORWARD_FIX`). `acceptance-apply.sh` / `acceptance-preflight.sh` accept the plan name.
- The forward-fix refuses (RAISE) if an administrator changed a limit or template or any notification was written from a template; it never deletes user data. Proven locally in a rolled-back transaction (catalog diff lists exactly the plan's objects; restored `media_storage_attest` and event-type constraint match Acceptance by md5).
- Tests: 15 new in `acceptance-gate.test.mjs`; also fixed the marketplace pending-set test that went stale when main moved past 232. All 214 `scripts/hosted-db` tests pass.
- NOT applied anywhere. Still needed from the owner before applying: a fresh restore-verified Acceptance backup (>= 232 migrations) pinned in `RESTORE_VERIFIED_SNAPSHOTS`, `acceptance-preflight.sh media-notify` run on the owner's machine, and an explicit GO.

## 2026-11-22 — Avatar upload: size message and the stored limit
- Found while testing the admin upload limits end to end (local isolated stack, a 2.6 MB noisy photo, avatar limit set to 100 KB): the refusal was real but (1) the message was the generic "could not upload", (2) `requestAvatarUploadAction` carried a hard-coded 3 MB that ignored the limit an administrator sets (lowering worked, raising above 3 MB did not), and (3) on the Supabase provider the size was only refused at confirm, after the bytes were already in storage.
- Fix: the action now checks the size against `imageMaxBytes("avatar")` BEFORE the pending row and any upload, on every provider, and returns `profileIdentity.avatar.errorTooLarge` (AR + EN), which the cropper shows. The database still refuses the same size on the receipt. Tests in `profile-identity-storage.test.ts`.
- OPEN, not changed: an object that reaches storage and is then never confirmed stays as a `pending` row plus an unattached file. The stale-pending cleanup (`media_cleanup_candidates` / `media_cleanup_retire`, rows older than 24 h) only lists `provider = 'r2'`. Production is R2-only per `P1-CLEANUP-READINESS-20261112.md` (live flags re-read 2026-11-12, not re-read today), where the ticket check already refuses an oversize photo before the upload, so the leftover needs another failure after the upload (for example a closed tab). No cleanup for the `supabase` provider was found in `20261021090005_rc2_verified_media_storage.sql`; other files were not searched. Production state was not read.


## 2026-11-22 — Restore-test CLI pin 3.0.0 -> 3.2.0
- The Acceptance restore test (aladdin-backups run 45014770872) failed with STACK MISMATCH: Acceptance's Auth has `one_time_tokens.link_token_hash` and `saml_providers.dedicated_scope`, which the 3.0.0 stack (gotrue v2.197.0) lacks. The backup (run 45010533680) and freshness (45011860626) runs passed; the backup itself is not implicated.
- Both columns arrive in gotrue v2.198.0 (auth migrations 20260911120000 and 20261030120000). Supabase CLI 3.2.0 ships gotrue v2.198.0, storage-api v1.96.0, postgres 17.12.0.000; the pin and `restore-pin-test.sh` move to 3.2.0. The guard is NOT weakened.
- Not yet proven: the pin is only evidence once a restore run on the kit built from this commit ends `RESULT: PASS`. If it reports another column difference (storage-api v1.96.0 is newer than the 1.88.0 Acceptance had), bump to the exact CLI whose images match, never loosen the guard.

## 2026-11-22 — Acceptance snapshot pinned for the media-notify plan
- Backup run 45010533680 produced `aladdin-acceptance-20261122T100424Z` (202 tables, 3815 rows, 232 migrations). After the restore-test CLI pin moved to 3.2.0 (#221), restore run 45019578075 on the rebuilt kit reported schema fingerprint exact, row counts exact, media inventory exact (19 of 19 restored), `RESULT: PASS`.
- Pinned in `RESTORE_VERIFIED_SNAPSHOTS`. This satisfies the `media-notify` plan's fresh-backup requirement (>= 232 migrations) at the time of pinning; it is a recovery point only for data written before it. Nothing applied to Acceptance or Production.

## 2026-11-22 — Plan media-notify APPLIED to Acceptance (owner GO)
- Owner ran `acceptance-apply.sh --plan media-notify` from `15de92c7` with snapshot `aladdin-acceptance-20261122T100424Z`: pre-checks passed (883 functions = contract 20261116100014), `20261121090001..003` pushed, post-checks passed (235 applied, latest `20261121090003`, 898 functions = contract 20261121090003, catalog diff exactly 89 objects, all inside the plan).
- Row counts: `admin_permissions` 39 -> 43, `admin_role_permissions` 93 -> 99, `media_limits` 10 rows, `notification_templates` 6 rows, both event tables empty.
- Read-only re-check afterwards (Supabase SQL): 235 migrations, no limit changed from default, 6 templates, 0 notifications with a rendered snapshot. So the pinned forward-fix guard would still allow a rollback.
- NOT done: the matching frontend is not deployed to Acceptance (the admin pages `/admin/media-limits` and `/admin/notification-templates` need it); Production untouched. Next, each needing its own owner GO: deploy the frontend to Acceptance, then PR 5 (seller approval v2) and PR 6 (product review).

## 2026-11-22 — Correction: the showroom completeness check on approval is NOT enforced
- The 2026-11-15 entry "Admin-initiated verification ..." says the showroom "complete business information" check on approval is "still enforced and NOT bypassed". That is wrong. Migration `20261115090002_admin_initiated_verification.sql` DROPS the trigger `showroom_review_complete` and its function `app.showroom_review_guard()` (and the Craftsman equivalent), by owner policy: an authorized Admin may approve regardless of profile completion.
- What still holds: `app.showroom_activation_guard` (an approved organization verification is required before a showroom becomes active), no self-review, the assigned-reviewer rule, and the Administrator tier for organization reviews. Completion below 100 on a verified user only raises the derived "Needs attention" flag; it never blocks or revokes.
- No code or database change in this entry; documentation only.

## 2026-11-22 — Next.js 16.4.3 to 16.4.6 (security advisories), not merged and not deployed
- Why: the npm advisory API lists 7 moderate advisories for `next` 16.0.0 through 16.4.4 (cache disclosure and poisoning around `use cache`, SVG rejection bypass in image optimization, HttpOnly cookie exposure on Edge runtime routes, cross-client response injection in self-hosted setups, and others). 16.4.5 and 16.4.6 have none listed. Two of them may touch this app (Edge middleware on Workers, `/_next/image`); whether they are exploitable here was NOT assessed.
- Change: `next` and `eslint-config-next` 16.4.3 to 16.4.6 (exact pins) in `frontend/package.json`. `pnpm-lock.yaml` changes only those two packages. `@opennextjs/cloudflare` 1.20.13 declares `next >=16.4.1`, so it accepts the new version.
- Validation (local, Windows): `tsc --noEmit` clean; eslint 0 errors (82 warnings, not compared with `main`); full vitest run 5148 passed and 3 failed on the 5 s timeout while tsc, lint and vitest ran in parallel (a production-config shell-helper test and two image-variant tests), and all three pass when run alone on 16.4.6 and on 16.4.3; `next build --webpack` with `ALADDIN_BUILD_TARGET=workers` succeeded.
- NOT verified: the OpenNext bundle (`pnpm cf:build`) and `wrangler deploy --dry-run`. On Windows `scripts/build-cloudflare.mjs` cannot spawn `pnpm` and OpenNext then fails on the standalone output, so CI (Linux) must run them. Nothing is deployed: production keeps running 16.4.3 until a Worker version built from this change is promoted by hand.

## 2026-11-22 — ADR-0031 step 1: Admin Users shows Registration Status separately
- Migration `20261122090001_admin_users_registration_status.sql` (function-only): new internal `app.admin_user_registration_state(uuid)` (read-only mirror of `my_registration_state`, no client grant), `app.admin_user_status_tab` now puts only accounts with an OPEN verification request in Pending (an unfinished registration appears under All), and `admin_users_directory` rows gain `registration_state`. Signature unchanged. No account is activated; `users.status`, RLS and capabilities untouched.
- Frontend: new "Registration" column, the Account status column relabeled, and a `pending_verification` user reads "Did not finish registration" (AR "لم يكمل التسجيل").
- Verified locally on the isolated stack: pgTAP 142 (14/14, including parity with `my_registration_state`); admin-preview and admin/users vitest 154/154. NOT applied to Acceptance or Production; needs its own gate plan and owner GO.

## 2026-11-22 — Registration is enforced by the database (ADR-0031 security fix, before PR 2)
- Finding (local probe, schema equal to Acceptance): `app.api_pre_request` refused only revoked sessions and suspended/deactivated accounts. An account with an unfinished registration (consent pending, email not confirmed, no account type) could call state-changing endpoints directly: `avatar_request_upload` succeeded, and a direct INSERT into `public.organizations` succeeded (no owner membership is created, so nothing activated, but the record existed). 0 of 181 RLS policies and `has_capability` check registration.
- Fix (migration `20261122090002_registration_gate_central.sql`, function-only): `app.api_pre_request` now refuses (42501, hint `registration_incomplete`) table writes and volatile RPCs from accounts in unverified / consent_pending / account_type_pending, except a short sign-up allowlist; reads, STABLE/IMMUTABLE functions, anon-executable functions, active members and `users.status='active'` accounts are untouched. Fails open if PostgREST does not send `request.method` (owner smoke test after apply must confirm a refusal).
- Verified on the local stack through the real PostgREST with a real GoTrue token: incomplete account got 403 on org INSERT and `avatar_request_upload`, 200 on reads and `my_registration_state`; a completed account kept 200/201. pgTAP 143 (18/18); 102, 83, 84 still pass. NOT applied to Acceptance or Production; needs a gate plan and owner GO. The product guide's "grandfather clause" (membership or `users.status='active'`) is still honored here; step 6 removes it.
- Hardening after the automated security review: the RPC branch of the gate now FAILS CLOSED (an unresolved function name is refused) and refuses any non-`public` schema selected by the Content-Profile header (closes a route through `graphql_public` / pg_graphql). Verified through real PostgREST: a GraphQL mutation as an incomplete account is 403 `registration_incomplete`; pgTAP 143 is 23/23; the function-name check now uses the worst case over all overloads (a name with any volatile non-public overload is refused). No such mixed overloads exist in `public` today.
- Review finding (Codex): a new staff invitee is deliberately left without an account type until `staff_invitation_accept`, so the gate would have blocked staff onboarding. Both `staff_invitation_accept` and `invitation_accept` are now in the sign-up allowlist. OPEN for ADR-0031 step 6: `invitation_accept` creates an active membership, which the legacy grandfather clause in `my_registration_state` treats as registered without a consent check of its own; the step-6 impact audit must cover it.
- Owner decision (2026-11-22): a protection must refuse when it cannot verify, never skip itself. The gate now FAILS CLOSED when `request.method` is missing (treated as a write; sign-up steps, read-only and public functions still pass). The earlier "fail open if the method is missing" note is superseded. pgTAP 84 (unknown subject, write or unknown method) and 143 (28 checks) updated.
- Registration-path sweep BEFORE any apply (local stack, real PostgREST + real GoTrue tokens, `supabase/tests/registration_gate_paths.local.mjs`, 78 checks, all pass): email sign-up, OAuth, phone sign-up, resuming an OLD registration (legacy row with no onboarding row and no consent), a registration that failed half-way (consent saved / type missing, type saved / consent missing), stale consent version, staff and member invitation acceptance, other account steps, every choice on the account-type step (coming-soon types reach the function and are refused by it, not by the gate), and a finished registration. Negative controls (direct org INSERT, avatar_request_upload, profile UPDATE, pg_graphql) are refused for every unfinished state.
- CI guard `frontend/src/server/registration-gate-allowlist.test.ts`: every RPC the registration code calls with the user's session must be in `app.registration_gate_allows` (or be a documented read-only/staff exemption); mutation-tested.
- Limits: phone verification authority RPCs run with the service-role key and are not affected; the Next.js UI itself was not driven end to end in a browser (the RPC sequences it performs were). The Acceptance apply still needs its own gate plan, owner GO and a post-apply refusal smoke test.

## 2026-11-23 — Landing page edge cache in the Worker (off until a version carrying the var is promoted)
- Why: `/` is `force-dynamic` and the root layout reads cookies, so Next answers `private, no-store` and every anonymous visit renders in the Worker (median Worker CPU about 240 ms, plus cold starts on a quiet site). Not a zone-wide "cache everything" rule (the 2026-10-22 Cloudflare audit forbids one).
- Change: `frontend/src/lib/cloudflare/landing-cache.ts` (+ tests) and the final branch of `frontend/cloudflare/worker.ts`. The Workers Cache API (`caches.default`) serves `GET /` only for a request with no query, Cookie, Authorization, Range, conditional or Next RSC/prefetch/Server Action header and an `Accept` that wants HTML. Only a 200 `text/html` without `Set-Cookie` is stored. The key carries the Worker version id, so a deploy never serves HTML that points at replaced chunks. Browsers still receive `private, no-store`; the response carries `x-landing-cache: HIT|MISS|BYPASS`. Off unless `LANDING_EDGE_CACHE_SECONDS` is a positive number (capped at 900); `wrangler.jsonc` production var is `300`.
- Validation (local, Windows): 53 vitest tests in `src/lib/cloudflare` pass (18 new; removing the `cookie` rule fails 2 of them); `tsc --noEmit` clean; worker.ts also type-checked against the generated workers runtime types.
- NOT verified: behaviour on the real Cloudflare edge (hit rate, `x-landing-cache` MISS then HIT, CPU effect). Nothing is deployed. Activation needs a Worker version built from this change to be promoted by hand; after that, `curl -sI https://aladdindecore.com/` twice should show MISS then HIT. To turn it off: remove the var (or set it to `0`) and promote.

## 2026-11-22 - Registration gate: continued verification and the Acceptance plan (nothing applied)
- Browser, end to end (local Next.js dev server on the local stack with the gate applied, real GoTrue, mail via a local Mailpit sink): email sign-up (form -> email code -> consent -> account type -> account basics), resuming a LEGACY account (no onboarding row, no consent: consent panel -> account type -> business wizard) and a half-finished account (account type only). 92 PostgREST calls, all 2xx. From inside the half-finished account's own browser session: a direct organization INSERT and `avatar_request_upload` were 403 `registration_incomplete`, reads 200.
- Phone: the phone-verification authority RPCs (`phone_signup_*`, `phone_verification_*`) are executable ONLY by `service_role` (no anon/authenticated grant) and the app builds that client from `SUPABASE_SERVICE_ROLE_KEY` (`runtime.ts`); the hook returns early for `service_role`. Tested through PostgREST: with the service key they answer on their own terms even for a consent_pending target; with an unfinished user's own token they are refused. The user-session steps of phone sign-up (`record_consent`, type, `profile_set_phone`, display name) are covered by the path sweep.
- Not covered: the phone sign-up UI itself (the WhatsApp/OTP authority is off locally), Google/Facebook OAuth in a browser, and the Acceptance preview Worker.
- Acceptance plan `registration-gate` (function-only, 235 -> 237, migrations 20261122090001..002): gate entry, tests, and `forward-fix/registration-gate-restore-previous.sql` (sha256 pinned). Measured with `catalog-fingerprint.sql`: exactly 5 function differences (3 replaced, 2 added). Forward-fix proven on a scratch copy: after plan + forward-fix the md5 of `pg_get_functiondef` and of the comment of `app.api_pre_request`, `app.admin_user_status_tab` and `public.admin_users_directory` equal the LIVE Acceptance values read read-only before the plan, and the two added functions are gone. No backup is required (function-only), as for media+m1.
- Owner steps for the apply (each needs the owner's separate GO): (1) merge #227 and this plan's PR; (2) `bash scripts/hosted-db/acceptance-preflight.sh registration-gate` (Git Bash); (3) `bash scripts/hosted-db/acceptance-apply.sh --plan registration-gate --sha <origin/main sha>`; (4) deploy the matching frontend to the Acceptance preview; (5) run `node scripts/hosted-db/registration-gate-smoke.mjs` with an account that has signed up but not finished registration (and optionally a finished one): it must print `REGISTRATION GATE SMOKE: OK`. The smoke's write probes target rows that cannot exist, so a missing gate creates nothing. If it fails, stop and ask for the forward-fix GO; do not improvise.


## 2026-11-23 - registration-gate plan: two review fixes (PR #229)

Codex review of #229 found two real defects, both fixed. (1) The smoke test signed in with a password grant, which Acceptance's hosted CAPTCHA protection refuses (`captcha_failed`); it now also accepts `SMOKE_ACCESS_TOKEN` / `SMOKE_DONE_ACCESS_TOKEN` (an access token from a normal app sign-in) and never touches the password grant then, so the protection stays ON. (2) The forward-fix dropped the two added helpers unconditionally, so after a partial apply (only `20261122090001` applied) the missing helper aborted the whole recovery transaction; both drops are now `DROP FUNCTION IF EXISTS`. The forward-fix sha256 pin changed to `39f99de6d09a5a7d1b5e0250091ec2eadaa37c56c55b3e382857fe43daf22d18`. Hosted-db suite 275 pass / 0 fail. #227 was merged earlier on the owner's explicit GO; #229 is not merged.


## 2026-11-23 - Marketplace PR 7: publication gate v2 and product form (draft PR, local stack only)
- Scope (owner decisions 2026-11-19 Part 3 and 2026-11-21): readiness button, blocker table and the "required fields" banner removed; every publish condition is a required field on the product page, marked red only (name, type, code, unit, price, type fields, stock, a main image; payment method and delivery shown as red store-setup rows linking to their pages). Buttons Save / Save as draft (saves and returns to the list) / Preview. Name before type; the type is changeable and the category follows; SKU label is the Arabic code label with a faint SKU tag. The list shows the review record (approved / pending review / not approved / no image) beside the price. Publish opens automatically once the platform team has approved the product (verified main image) and nothing else blocks it.
- Database (`20261123130001_marketplace_publication_gate_v2.sql`): publication blockers gain `seller_no_payment_method` and `seller_no_delivery` (read the existing PR 8-owned settings tables, never write them); 5 live image slots per product; type change allowed only through the seller save; per-product `low_stock_threshold` and low/out-of-stock notifications to the owner (templates `marketplace.stock.low/out`, once per crossing); stock-out is a computed withdrawal from catalog, facets and product page (restock brings it back); trigger on `marketplace_seller_accounts` unpublishes every published product when a seller leaves `approved` (`app.marketplace_seller_transition` untouched, reinstatement does not republish); `marketplace_open` switch with `admin_marketplace_set_open` / `admin_marketplace_platform_status`, audited in `marketplace_platform_events` with the acting admin. Permission decision: NEW `marketplace_platform.manage` (Super Admin, locked), because closing the whole Marketplace is a different power from approving a seller or moderating images.
- Public functions are gated by patching their definitions in the migration (asserted); pgTAP 183 re-asserts it so a later PR that redefines one must keep the gate.
- Tests: pgTAP 183 (41 checks) pass; 121-131 re-run with a cleaned local DB (differences only in checks that already fail on the shared local DB because of the media-verification state); 123, 125, 126 updated for the new rules. Frontend: vitest 5196 pass before the last i18n fix, then i18n and seller suites 132 pass; typecheck clean except the pre-existing `edge/media-worker` missing `postgres` module in this junctioned checkout; lint 0 errors.
- NOT verified: the UI in a browser (no local app stack was started), the Marketplace video upload path (still off: the resumable video API authorizes against the B2B products table), a real Preview of an unpublished draft (button stays disabled until published), and the Acceptance apply (needs its own gate plan and owner GO).
- Open owner decisions: (1) should Save as draft be blocked by missing payment/delivery setup (currently it is not; only product fields block); (2) the video path for Marketplace products; (3) default for `marketplace_open` is open; (4) a published product of a seller with no payment method or delivery will unpublish on its next save.

## 2026-11-23 - Production gate and forward-fix for batch 1 (prepared, NOT applied)

Part of [`PRODUCTION_CATCHUP_PLAN_20261123.md`](PRODUCTION_CATCHUP_PLAN_20261123.md). Production was read live and read-only: 210 migrations, latest `20261112090001` (not the recorded 207), so batch 1 is only `20261114090001` (verification apply reviewer gate) and `20261115090001` (craftsman profile verification submit). Nothing was applied to Production.

- **Plan `prod-batch1`** in `scripts/hosted-db/acceptance-gate.mjs`, marked `target: "production"`, 210 -> 212, pre contract `20261112090001`, post contract `20261115090001`, expected change = 3 replaced functions (`apply_account_upgrade`, `apply_organization_verification`, `review_approve`), 3 added functions (`assert_assigned_reviewer`, `craftsman_profile_verification_submit`, `craftsman_review_guard`) and 1 added trigger (`verifications.craftsman_review_complete`). The gate CLI now needs `GATE_TARGET=production` for a Production plan and refuses the wrong target in both directions; the Acceptance scripts do not accept the plan.
- **Backup rule (fail closed):** any Production step needs a restore-verified PRODUCTION snapshot (label `aladdin-production-...`, pinned in `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS`, currently EMPTY). An Acceptance snapshot never counts. So `production-apply.sh` refuses before the password prompt until the owner takes and restore-tests a Production backup (its own GO). The owner can only waive this by a reviewed code change.
- **Forward-fix** `forward-fix/prod-batch1-restore-previous.sql` (sha256 `d41f791e9547f4a15468ee2a26e652070a8660c82deae8b24f4b0af96b90990d`): restores the three functions to their exact Production definitions (taken from the 207-migration local database whose md5 equals the live Production md5: `7ac34c47...`, `2b5b185a...`, `a8929887...`), then drops the trigger and the three added functions with IF EXISTS. Proven in a rolled-back transaction on that scratch database: after batch 1 plus the fix, md5 of definition, comment and ACL of the three functions equal Production's and the new objects are gone. It does not undo rows written while the batch was live.
- **Scripts:** `production-preflight.sh` (read-only) and `production-apply.sh` (typed confirmation `APPLY prod-batch1 TO PRODUCTION`, hidden password, links to Production only, refuses Acceptance, never `--include-all`). Both use `[ -e .git ]`, so they also work from a git worktree (the Acceptance script's `[ -d .git ]` still fails there: open, small fix later).
- **Tests:** hosted-db suite 290 pass / 0 fail (new tests for the plan, the target guards, the backup rule, the forward-fix order and idempotence, the scripts).
- **Still needed before the apply:** a Production backup with a passed restore test and its own owner GO; owner-run `production-preflight.sh prod-batch1` (read-only); a read-only check that Production function permissions match contract `20261112090001`; the batch's own GO. Batch 1 changes verification approval behaviour (reviewer gate), so its effect on in-flight Production verification requests should be reviewed first.

## 2026-11-23 - registration gate applied to Acceptance and verified (ADR-0031 PR 1 + security fix)

- **Merged (each on the owner's explicit GO, branch checked up to date with `main` first):** #227 (central gate, `52f09d26`) and #229 (Acceptance plan, forward-fix, smoke test; `b7de7c6b`). New standing rule from the owner: before any merge into `main`, the PR branch must be built on the latest `origin/main`; re-check after every merge.
- **Preflight (owner-run, read-only):** `acceptance-preflight.sh registration-gate` passed: 235 applied, exactly `20261122090001` and `20261122090002` pending, plain push, no drift. The Supabase CLI printed an "update available" notice (installed v3.0.0, `package.json` pins `supabase` 2.110.0: the mismatch was NOT investigated); the CLI was deliberately not upgraded mid-gate. Open: check the mismatch and propose a separate CLI-bump PR.
- **Apply (owner-run):** `acceptance-apply.sh` first stopped at "repo checks" with nothing changed: it tests `[ -d .git ]`, which is false in a git worktree (`.git` is a file). It was re-run from the real clone `D:\projects\aladdin-acc-apply` (fast-forwarded to `b7de7c6b`) and passed: 237 applied, permissions match `20261122090002` (900), catalog diff exactly 5 functions, media/storage counts verified. Open: change the check to `[ -e .git ]` in a small PR.
- **Frontend:** `Cloudflare frontend preview` workflow dispatched on `main` `b7de7c6b`: `aladdin-frontend-preview` version `41b77bf4-53b4-408d-9891-b527c540b0c6`, `/api/health`, `/`, `/auth/sign-in`, `/legal/terms` returned 200.
- **Refusal smoke (owner-run, passed):** a fresh sign-up through the new form records consent and account type up front, so it ends `access_ready` and cannot serve as the unfinished account; the existing `consent_pending` Acceptance test account was used instead, with its access token (hosted CAPTCHA stays ON). All write probes got HTTP 403 `registration_incomplete`; reads and the two state functions stayed 200 (`REGISTRATION GATE SMOKE: OK`). The optional finished-account check was not run live.
- **Read-only evidence from Acceptance (MCP):** latest migration `20261122090002`; `registration_gate_allows` refuses a table write and an unknown function, allows reads and `record_consent`. Registration states across 35 auth users: 15 access_ready, 14 active_personal, 5 consent_pending, 1 unverified.
- **Not verified:** phone sign-up UI (OTP authority OFF), Google/Facebook OAuth in a browser.
- **Unfinished / next:** ADR-0031 PR 2 (approve without a request, hidden when verified, route the user row to the organization, add revoke), PR 3 (revocation and templates), PR 4 (two-level labels), PR 5 (merge Verifications into Review Center after the parity checklist), PR 6 (end `pending_verification`, remove `users.is_verified`, close the `invitation_accept` grandfather gap). Open owner choices: Marketplace PR 5 vs PR 6 order; `ACCEPTANCE_BACKUP_SCHEDULE=weekly`. Production remains untouched and needs its own gate and GO.

## 2026-11-23 - Production catch-up: ONE gated plan `prod-catchup` replaces `prod-batch1` (prepared, NOT applied)

Stacked on PR #233 (and #232 for the plan document); see [`PRODUCTION_CATCHUP_PLAN_20261123.md`](PRODUCTION_CATCHUP_PLAN_20261123.md) and [`PRODUCTION_CATCHUP_RISK_CHECK_20261123.md`](PRODUCTION_CATCHUP_RISK_CHECK_20261123.md). Why: `supabase db push` sends every unapplied local migration, so batch-by-batch pushes from main are impossible.

- **Plan** `prod-catchup` (target production, 210 -> 237, 27 pending, pre contract `20261112090001`, post = last pending) replaces `prod-batch1`; all guards kept (hidden password, typed confirmation, Production only, never `--include-all`, `GATE_TARGET`, fail-closed backup rule, `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS` still EMPTY). New `PC_LATER` / `PC_LATER_CHANGED` lists and a `drift` check make adding Marketplace PR 5 / PR 6 migrations a small, refused-until-done edit.
- **`changed` measured**: scratch replay in one rolled-back transaction + `catalog-fingerprint.sql` + `catalog-diff.mjs`: 1,583 objects (170 function names). Replay: no error, 2.3 s.
- **Recovery**: new pinned `forward-fix/prod-catchup-restore-previous.sql` (14 functions with md5 equal to Production's live definitions, ACL/comment handled, 2 constraints, trigger, 5 drops) plus the unchanged `media-notify-remove.sql` and `marketplace-remove.sql`; round trip (Production pre-state + 27 + 3 files) gives an identical catalog fingerprint. `prod-batch1-restore-previous.sql` removed. Rows written after the push are recoverable only from the backup.
- **Real-data risk check** (read-only SELECTs on Production): all constraint changes validate against live rows (0 violators), 7 permission keys do not exist yet, no name collisions, 3 storage buckets go 5 -> 10 MiB (not in the catalog fingerprint; restored by media-notify-remove). Permission contract: live ACL inventory equals `20261112090001.json` (755 functions, 16/16 buckets equal).
- **Found**: the scratch container differs from Production in 9 untouched functions (not used by the plan); the table-creating plans cannot be undone row-wise.
- Tests: `cd scripts/hosted-db && node --test` 298 pass / 0 fail / 1 skipped (new prod-catchup tests: plan shape, drift, registry empty, three pinned fixes, Production md5 of the 14 restored definitions, audit vocabulary, scripts).
- **Still needed**: Production backup with a passed restore test and its own GO (then pin the label), owner-run `production-preflight.sh prod-catchup`, re-count the 69 registration-gate accounts, apply GO, frontend after migrations. PR 5 / PR 6 migrations are not in the plan yet.

## 2026-11-23 — Next 16.4.6, prefetch fixes and the Landing edge cache are live; Next advisory assessment
- Merged to `main` and deployed: #228 (Next.js 16.4.3 to 16.4.6), #230 (`prefetch={false}` on the Terms/Privacy links that open in a new tab), #231 (Landing edge cache). All three were brought up to the latest `main` before merging and had green CI (including `frontend-cloudflare`, the Linux OpenNext build the Windows checkout could not run). Worker version `1718d6d5-1ee7-4b47-9bfb-70ecb3448c4d` was uploaded by `cloudflare-production.yml` (`frontend-upload`, `match-live`, environment approval by the owner), shown to take 10% of traffic, then promoted to 100% from the dashboard on the owner's instruction. This SUPERSEDES the earlier 2026-11-23 entry that says the Landing cache is off until a version carrying the var is promoted: it is now on.
- The `Cloudflare-Workers-Version-Overrides` header did NOT reach the uploaded version on the live hostname (a made-up version id also returned 200), so the cache was first verified only once the version took 10% of real traffic: 3 of 30 anonymous requests showed `x-landing-cache` (1 MISS, 2 HIT), and 50 Cookie, 50 `?q=1` and 30 `RSC` requests never did. After 100%: 20 of 20 `HIT`.
- NOT measured: the effect on `_rsc` requests, `Network connection lost` errors, Worker CPU and time to first byte (needs 24 hours of traffic against the previous 24); logged-in pages were not tested on the new version. The middleware `my_account_status` cache (a security trade-off) and a small front Worker for cold starts are still open decisions, not started.
- Next.js advisories assessed against this code (by advisory text and source search, no exploit was attempted): `use cache` / `unstable_cache` / Cache Components advisories (4 of the 7: GHSA-mfr8-8qww-v76h, vc7v-qv4w-wrv8, rhh4-g77r-r9qj, vvgp-ww4w-46vf) need those features; the source and `next.config` use none of them, so they do not apply. The response-injection advisory (GHSA-pc58-hwjq-p385) needs a route handler that returns a fetched upstream response through an HTTP/1.1 pipelining proxy; no route handler calls `fetch()` and production sits behind Cloudflare, so it does not apply. The SVG optimizer advisory (GHSA-7qx7-33qx-rqx2) is about attacker-supplied SVG on self-hosted `/_next/image`; images are limited to `localPatterns` (no remote patterns) and the app's own SVGs live in `public/assets` and `public/demo`, so no attacker-controlled SVG is reachable that way as far as the code shows; not tested. The HttpOnly-cookie advisory (GHSA-f3mh-rxg3-f5g2) names Edge-runtime route handlers: every route handler here declares `runtime = "nodejs"`, but the Cloudflare build runs `middleware.ts` with the Edge runtime and it sets Supabase cookies, and the advisory text does not say whether middleware is affected, so that one is NOT ruled out. All seven are fixed in 16.4.5+, which is now deployed.
- Also: #234 (`prefetch={false}` on the 11 sign-in/sign-up links inside the auth screens; 27 of the 63 errors were `/auth/sign-in` prefetches) was merged into `main` at 11:10 UTC after green CI, but it is NOT in the live Worker version `1718d6d5`: it ships with the next version. It trades a little click latency for fewer Worker invocations and is not measured. Support case 02446570 (Cloudflare, resolver-dependent IP pool unreachable from an Egyptian ISP path) is waiting for Cloudflare's reply; evidence sent on 2026-11-23. Router DNS is the owner's change to make.

## 2026-11-23 - Production snapshot taken, restore-tested and pinned (nothing applied to Production)
- Backup run `45194259216` (aladdin-backups, label production, typed confirmation): all five steps green including `Verify complete coverage`; ledger `succeeded`. Stored in `aladdin-production-db-backups` as `db/production/daily/2026/11/23/aladdin-production-20261123T142725Z.tar.age` (12.93 MB) plus manifest, `r2media` and `sitemedia` records. An earlier run (`45183054580`) was cancelled by the 60-minute job timeout while copying 1,280 R2 originals for the first time (the copies it wrote were reused); its ledger row closed `failed`.
- Restore test run `45199513364`: RESULT PASS (sha256 e030c87a..., schema fingerprint exact, 172 tables / 32,355 rows exact, R2 inventory exact 1,313 files, 21 of 21 sampled restored with the recorded sha256, Production at 210 migrations). The first restore test `45195943265` failed only because `restore-test-production` and `backup-check-production` still had `LEGACY_MEDIA_BACKUP=1`; removed from both, as from `backup-production`.
- Legacy Supabase Storage was emptied by the owner on 2026-11-23 (1,086 files, `media-legacy-purge`, dry-run counts: 1,052 retained R2 sources and 34 orphans, none protected); `storage.objects` is 0. R2 check before the purge: 1,313 of 1,316 R2 records present with the recorded size; the 3 others are abandoned `pending` portfolio reservations with no file anywhere.
- Pinned `aladdin-production-20261123T142725Z` in `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS` (migrations 210, so it satisfies `prod-catchup`). Still required: owner-run `production-preflight.sh prod-catchup`, the owner's decision on the 69 registration-gate accounts, the apply GO, then the frontend AFTER the migrations. The snapshot ages: re-check its freshness window and take a new one if main gains migrations or Production data changes materially before the apply.


- 2026-11-23 (PR #241, owner decisions): payment method and delivery are required only when a product becomes published, never retroactively: the seller save no longer unpublishes a published product for lacking them (other blockers still do); the product form hides the setup rows on a published product. The marketplace switch stays open by default. Fixed pgTAP 123/125/126/128 that the PR 7 behaviours had broken (CI supabase-rls failure was these, not only a registry rate limit); 183 now has 47 checks.

## 2026-11-23 - Marketplace product video (draft PR, nothing applied)
- Audit: the video pipeline already exists (ADR-0020: R2 multipart upload, HLS transcode worker, media Worker, `media_videos`, upload API, player, `VideoManager`) but authorizes only against the B2B `products`/publishers tables, and the admin media limits already list the `product` place as also serving Marketplace. No unique work existed on `claude/video-r2-2ibvgs`. Nothing was rebuilt: the `marketplace` scope was added to the same table, API, worker and edge decision.
- Authorization: org.manage of the seller organization plus an enabled seller to add; org.manage alone to rename or delete (a suspended seller can still remove its video). One helper, `app.marketplace_video_manager`. Three videos per product (slots 1..3), size and type from the site-wide policy and the admin-configurable `product` video limit.
- Review: videos start `pending`, play only for the seller's managers and `marketplace_media.moderate` reviewers, and are approved or rejected (internal reason plus AR/EN message) on a new page `/admin/marketplace/videos`; every action is in `marketplace_video_events`. A new title sends an approved video back to review. Owner notification on rejection and the link from the product review page of #238 are follow-ups once #238 is on main; buyer playback follows with the public product page.
- Tests: pgTAP `191_marketplace_product_video_test.sql` (61 checks, passing with 103/113/139/140 on a fresh local stack), vitest for the begin schema and RPC arguments, the review action and the review card. Not verified: real R2, the worker on a Marketplace row, the Worker serving it, a browser.

### 2026-11-24 - Marketplace browse-only first launch and seller public slug (claude, branch feat/mkt-browse-only-slug-20261124)
- Owner decisions after PR 9 (#246) merged. Browse-only: add-to-cart buttons and the cart entry are hidden on the catalog, product page, home page market cards and the headers unless `NEXT_PUBLIC_MARKETPLACE_ORDERING` is exactly "true" (`isMarketplaceOrderingEnabled`, default off); the cart code stays so the ordering PR can switch it on. A seller without a slug shows the name as plain text.
- Migration `20261124090001_marketplace_seller_public_slug.sql` (new; merged migrations untouched): trigger on `marketplace_seller_accounts` assigns `organizations.slug` for an approved seller (ASCII slug from the name, `showroom-<short id>` fallback, -2/-3 on collision), backfills approved sellers with a null slug, and does not touch `app.marketplace_seller_transition`. Contract `supabase/permissions/20261124090001.json` (two internal functions, no client grant). pgTAP `222_marketplace_seller_public_slug_test.sql` (9 checks).
- Cut-off: main (PR 8) has no cut-off column and PR 9's delivery code, copy and tests have no leftover (checked).
- Not done: a clean RC2 replay for the contract (local containers could not be replayed; the contract is main's 20261123160002 plus the two new functions read from a local database, no drift on other marketplace functions). Nothing applied to Acceptance or Production.


## 2026-11-23 - Acceptance plan marketplace-v2 prepared (draft PR, nothing applied)
- Branch `feat/acceptance-gate-marketplace-20261123` from `origin/main` `7faec643` (244 migration files verified; the seven after `20261122090002` are exactly the plan). Adds the gate plan `marketplace-v2` (237 -> 244, freshBackup, expected-change list of 80 function names + prefixes MEASURED on a scratch replay: 315 catalog objects), the guarded forward-fix `marketplace-v2-remove.sql` (sha256 pinned), the read-only smoke (`marketplace-v2-smoke.sql` + `.mjs`: seeds 8 templates / 15 presets, `marketplace_open` default open, public reads, publication blockers), the scratch proof `marketplace-v2-scratch-proof.mjs`, apply/preflight support, 286 passing tests, and the runbook `MARKETPLACE_V2_ACCEPTANCE_PLAN_20261123.md`.
- Decision: a fresh restore-verified Acceptance snapshot (>= 237 migrations) is MANDATORY (6 tables, constraints re-created, seeded rows, an enum value PostgreSQL cannot drop; the forward-fix never restores rows). None is pinned; the 232 one is refused by the gate. Pin approach as in #222.
- Proof (local only, never hosted): pre -> post = exactly the plan's list; pre -> after the forward-fix differs only by the enum value `media_video_scope.marketplace`. Found on the way: `20261123160001` and `160002` cannot run in one transaction (enum value must be committed first), so the scratch proof runs one transaction per file like `db push`.
- NOT verified: nothing run against hosted Acceptance/Production (real migration list, dry run, permission inventory, live fingerprint, `acceptance-apply.sh` end to end); previous function definitions come from the scratch replay, not md5 read live; shellcheck unavailable (bash -n only); HTTP smoke tested with fakes; Worker video flags and browser flows are manual.
- Open owner decisions: GO to merge this PR; GO to take and restore-test the snapshot and merge its pin; GO to preflight, apply and deploy the frontend (workflow `Cloudflare frontend preview` on main at the apply sha). Production untouched.

## 2026-11-24 - Gated plans extended for the seller slug migration (combined plan, draft PR, nothing applied)
- Problem: PR #252 added migration `20261124090001` to main, so the drift guard refused the pinned plans (`not in the plan: 20261124090001`). Owner decision (final): combined plan. Production `prod-marketplace-v2` = 8 migrations, 237 -> 245, contract after `20261124090001`; new Acceptance plan `marketplace-slug` 244 -> 245 applied first; `marketplace-v2` kept as the historical plan.
- Built: gate plan + `SLUG_CHANGED` (3 objects, MEASURED by `marketplace-slug-scratch-proof.mjs`), pinned forward-fix `marketplace-slug-remove.sql` (RAISE-before-change guards; slugs not reverted; undo order slug then marketplace-v2), read-only `marketplace-slug-smoke.sql/.mjs` (+ tests), `marketplace-v2-smoke.mjs facts post --applied/--latest` for the 245 end state, plan names accepted by acceptance-apply/preflight, smoke wired into acceptance-apply and production-apply, 9 new gate tests (drift passes for both plans today and names an unplanned later migration), runbook `MARKETPLACE_SLUG_ACCEPTANCE_PLAN_20261124.md`, Production runbook amended.
- Judgement call to review: `marketplace-slug` has no freshBackup requirement (no table, only NULL slugs are filled), unlike marketplace-v2; Production keeps its snapshot requirement. The in-suite drift tests are filtered to versions up to 20261124090001 so a later unrelated migration does not turn every PR red; the real `drift` command (run by the preflight and apply scripts) stays unfiltered and refuses it.
- NOT verified: anything against hosted Acceptance or Production; the real count of approved sellers without a slug; guards against the live catalogs (synthetic dependents only); shellcheck (bash -n only). Pin of Production snapshot `aladdin-production-20261124T133628Z` is PR #263: merge main after it lands.


## 2026-11-24 - Stock notifications: product name in the language of the text (migration 20261124120001, draft PR, nothing applied)
- Bug (Acceptance test): the stock notification showed the ENGLISH text with the ARABIC product name. Cause: `app.marketplace_stock_notify()` passed ONE variable `product_name = coalesce(name_ar, name_en)`, rendered into both languages by `app.notify_from_template`.
- Fix (owner approved, EXPAND-only, NEW migration `20261124120001_marketplace_stock_notify_localized.sql`; the version `20261125090001` was NOT used: draft PR #258 owns it, `110001` is PR #257): same-signature `CREATE OR REPLACE` passing `product_name` (unchanged), `product_name_ar`, `product_name_en` (fallback each way); DEFAULT texts and `variables` of the two stock templates only (override columns, version, updated_by never written; guarded on the old default text). No new permission: `supabase/permissions/20261124120001.json` = `20261124090001.json` except version/note. Admin editor: variables are validated against the template `variables` list, so the new names are allowed; labels `product_name_ar/en` added in AR and EN (+ a vitest). pgTAP `223_marketplace_stock_notify_localized_test.sql` (15 tests: defaults, Arabic/English names, Arabic-only fallback, `{product_name}` override still renders, actor suppression).
- Gated plans: `marketplace-slug` is now 244 -> 246 (2 migrations; name kept), `prod-marketplace-v2` 237 -> 246 (9). `changed` re-MEASURED by the scratch proof (Acceptance: exactly 4 objects; Production unchanged 318, the function is already in the marketplace-v2 list). New pinned forward-fix `marketplace-stock-notify-restore-previous.sql` (undo order stock-notify, slug, marketplace-v2), read-only `marketplace-stock-notify-smoke.{sql,mjs}` wired into acceptance-apply.sh and production-apply.sh. Drift passes for both plans.
- NOT verified: anything against hosted Acceptance/Production; the real Acceptance/Production definition of the function (the forward-fix text is the 20261123130001 pre-state from a local replay; line endings may differ from hosted, md5 proof is line-ending-normalized); an end-to-end stock notification in a browser; pgTAP files 123/128/191/220 fail identically without this change on the scratch database (pre-existing, environment).

## 2026-11-25 - Marketplace v2 rollout completed on Acceptance and Production (claude, docs-only)
- Merged #266 (localized stock notification). Owner ran `acceptance-apply.sh --plan marketplace-slug` (Acceptance 246) and `production-apply.sh --plan prod-marketplace-v2` (Production 246) from `main` `d33afa66`; both post gates and smokes passed. Production frontend version `1babd2c0-ded2-4e44-a73e-982e62179485` promoted 10% then 100% by the owner. Details: RUNTIME_STATE.md section of the same date.
- Verified read-only: both hosted histories at 246 / `20261124120001`; Production slug backfill touched only the approved seller; Acceptance browser test of the stock notification in English and Arabic.
- NOT verified: Worker video flags on Production, the order flow (ordering is off), dark mode / mobile of the public pages, the seller public page on Production. Unfixed: the misleading "stock changed" message on quantity edit in the product list; the notification template editor has no label for the `quantity` variable.
- Follow-ups: sync/resolve conflicts of #257, #258, #267, #268 (migration numbering vs main); plans for any further migration; clean up Acceptance test data (org `ffff`, product "Draft without image").

## 2026-11-25 - Refund of a cancelled order (migration 20261125140001, owner decision, nothing applied)
- The showroom records that it paid back a `refund_due` cancelled order, the buyer confirms, then the order is `refunded`. No money moves through the platform. Notifications `marketplace.order.refund_sent` / `refund_confirmed`.
- Also: the flaky seller order page test waits for the reasons to load.
- Not verified: browser pass (ordering is off); applied nowhere. Main carries the 13 unapplied migrations 20261125090001 .. 140001 and needs a new apply plan.

## 2026-11-26 - Mobile verification inside checkout (launch plan 1.3, no migration)
- Owner decision: keep the verified-mobile requirement; do it inside checkout. `checkout-phone-step.tsx` appears while the database reports `phone_unverified`: add a number (accounts without one, `profile_set_phone`), verify it (the existing panel and authority), or explain that the chosen address names another number.
- Checkout shared controls now follow the fixed-light shell tokens (they rendered dark in dark mode).
- Browser (local isolated stack): pickup with no number -> add -> verify panel -> "unavailable" because the verification flag is off locally. A real code was not sent or entered; verified only by unit tests.

## 2026-11-26 - Concurrency scripts into CI (launch plan 1.1/1.2, no migration)
- The five Marketplace concurrency scripts now require an explicit target through `supabase/tests/lib/db_target.sh` (no container auto-pick); the organization application script passes `p_legal_name`.
- `supabase-rls.yml` runs 11 more scripts (6 B2B/admin + 5 Marketplace). All passed on an isolated local stack. `admin_suspension` also passed locally but stays manual: its own guard refuses the shared stack name the CI runner uses.
- Still outside CI: `publisher_concurrency_test.sh`. It fails on a fresh database because `app.showroom_publish_guard` calls `app.showroom_seller_ready(NULL)` for an independent publisher (organization_id null), so such a product cannot be published. pgTAP 79 disables that trigger for its fixtures. Production read-only check: no independent publisher today. A fix needs a migration and an owner decision.

## 2026-11-26 - Returns: the missing screens (audit finding, no migration)
- PR 15 (#270) shipped the return RPCs and the decision screens but no way to start a return. Added: `/market/returns/new` (request, with photo upload), photos on the return page, request/exchange buttons and return links on the order pages, a link from the buyer order list, the showroom return policy page, the showroom and admin menu entries (`marketplace_returns.review` in the console catalog), readable request history.
- Browser (local isolated stack): cart to checkout, a cash order placed and delivered, a return requested without photos, seller list and policy save. Photo upload not tried (no storage locally); admin queue not opened.
- Still missing: the seller "made to order, not returnable" toggle and its notice on the product page. Neither read exposes the flag, so it needs a migration.
- Review fixes (#281): photos are ticked individually (an earlier or unticked photo is never re-attached silently); a quantity the chosen reason refuses is left out. Open: no way to delete a waiting photo (6 waiting block new uploads until the 24 h cleanup); needs an RPC, planned with the non-returnable migration.

## 2026-11-26 - The cart leads to checkout (audit finding, no migration)
- A signed-in buyer had no way from `/market/cart` to `/market/checkout`: the button was still the pre-checkout stub. It is now a link once every showroom can serve the chosen way of receiving; guests still get the sign-in dialog.
- Owner decision 2026-11-26: no coupon area in the cart for now.
- Not carried over: the cart choice of delivery or pickup (checkout starts on delivery).
- Owner decision 2026-11-26: the cart trust strip (four reassurance cards) is removed, as asked in the 2026-11-19 walkthrough.

## 2026-11-26 - Not-returnable flag on screen, and removing a return photo (migration 20261126100001, nothing applied)
- Seller product read and public product read return `non_returnable`; toggle on the product edit page, notice on the product page.
- `marketplace_buyer_return_evidence_remove`: the uploader deletes a photo no request holds (closes the 6-photo dead end).
- Merge after 20261126090001 (independent publisher).

## 2026-11-26 - Independent publishers can publish (migration 20261126090001, owner decision, nothing applied)
- `app.showroom_publish_guard` asked for showroom readiness even when a product has no organization, so an independent publisher could publish nothing. It now asks only for organization products; the ownership trigger prevents omitting the organization.
- pgTAP 400 (trigger enabled) 6/6; `publisher_concurrency_test.sh` passes and joins CI.

## 2026-11-26 - A failed upload holds nothing; admin upload limits and exemptions (migration 20261126110001, nothing applied)
- Owner decisions (ADR-0032, do NOT re-ask): allowance 50/hour (successful and in progress) plus a 150 attempts ceiling; Super Admin edits them and exempts chosen users or organizations.
- Found: slots, storage and hourly allowance stayed consumed after failed uploads; return photos could lock an order; the media cleanup is not scheduled anywhere.
- Done: release RPC used by the browser uploader and the server grant/verify path; one-hour database expiry; `/admin/media-limits` allowances and exemptions; guards (pgTAP 410, upload-guard.test.ts).
- Open: scheduling `media-storage.mjs cleanup` (bytes only) needs owner approval; apply with the next hosted plan.

## 2026-11-26 - search_path pinned on the last nine functions (migration 20261126120002, nothing applied; first numbered 120001, taken by PR #279)
- `set search_path = ''` on the nine `app` helpers the Supabase advisor named (same nine on Acceptance); settings only. pgTAP 420 refuses any new unpinned function.
- Merge after 20261126110001 (PR #285). Last migration planned before the Acceptance apply plan.

## 2026-11-26 - Restore test matches the hosted Auth schema again (no migration, nothing applied)
- Acceptance restore run 45836920455 stopped at STACK MISMATCH: both hosted projects run gotrue v2.199.0; the newest CLI ships v2.198.0.
- `restore-test.sh` pins the Auth image to v2.199.0 for its throwaway stack; the guard is unchanged.
- Open: sync the kit to `aladdin-backups` (owner approval), then rerun the restore test.

## 2026-11-26 - Acceptance apply plan "marketplace-orders" prepared (nothing applied)
- 18 migrations, 246 -> 264. Snapshot pinned: aladdin-acceptance-20261126T140613Z (restore run 45847352834 PASS).
- Forward-fix proved from the full plan and every partly applied state; live Acceptance function definitions equal the replayed pre-state.
- Open: owner GO for preflight, apply, then the frontend deploy. Runbook: MARKETPLACE_ORDERS_ACCEPTANCE_PLAN_20261126.md.

## 2026-11-28 - Marketplace orders applied to Acceptance and frontend deployed
- Owner ran preflight and apply of `marketplace-orders` (246 -> 264): PASS. Frontend `d96b440e` deployed from `45e19ebb` on the owner's GO.
- Open: enable ordering on Acceptance, timers Worker secrets and deploy, WhatsApp secrets, browser testing. Details in RUNTIME_STATE.md.

## 2026-11-28 - Marketplace ordering switched on for Acceptance (configuration, not yet deployed)
- Owner approved preparing it. Preview workflow and `wrangler.jsonc` set `NEXT_PUBLIC_MARKETPLACE_ORDERING`; a test keeps Production without it.
- Open: merge and deploy (owner approval each), then the order test round with the three verified accounts. Timers Worker and its two secrets before testing reminders.

## 2026-11-28 - Marketplace test-round fixes F01-F24 (migration 20261128090001, nothing applied)
- Owner asked to fix every recorded note from the Acceptance order and return round. Test status: MARKETPLACE_ACCEPTANCE_TEST_LOG.md.
- Frontend: cart free-delivery rule and saved address, return pages and forms, order and invoice display, installer bell, signed-in footer.
- Database: return notifications for the other side, refund-confirmation timer (reminder 3 days, admin queue at 7 days), return timers now advance and close, rejection presets, readable variant, address and date text, invoice buyer address parts, cart quote free-delivery fields.
- Decisions (owner accepted the suggestions, do NOT re-ask): showroom told when the buyer ships; other side told on a complaint; admin decision notification states the result; unconfirmed refund goes to the admin queue. Owner then decided: phones for the admin only - the admin return page shows the buyer's and the showroom's business phone; invoices stay without a phone.
- Added the reviewed permission contract `supabase/permissions/20261128090001.json` (two internal helpers, no API role) after CI's permission gate refused them.
- Validation: throwaway local stack `supabase test db` Files=202 Tests=10201 PASS; return and timer concurrency scripts PASS; vitest 5539 passed, one image-variant test timed out under load and passed alone; eslint 0 errors; tsc one error in `edge/media-worker` (module `postgres` not installed locally). Not checked in a browser.
- Open: merge, Acceptance apply plan for the migration (owner applies), frontend deploy, retest, timers Worker secrets and deploy.

## 2026-11-28 - Landing sign-up actions, waybill after a refund, Acceptance plan "marketplace-clarity" (nothing applied)
- Owner reported three notes. Fixed: a signed-in visitor of `/` gets "My account" instead of "create account" (F25); the waybill asks for no money after a refund and labels the address (F26, migration `20261128120001`). Expected, unchanged: issued invoice `INV-000001` keeps its stored data.
- Prepared plan `marketplace-clarity` (264 -> 266) for `20261128090001` and `20261128120001`: gate, smoke, pinned forward-fix, scratch proof OK; live Acceptance function definitions equal the replayed pre-state (read-only).
- Open: merge (owner), owner preflight and apply, frontend deploy, retest, timers Worker secrets and deploy.

## 2026-11-28 - marketplace-clarity applied to Acceptance and frontend deployed
- Owner ran preflight and apply (264 -> 266): PASS. Frontend `c905580f` deployed from `98f60d52` on the owner's GO.
- Browser check: home actions (F25) and waybill (F26) confirmed. New: F27, waybill wording on a refunded order.
- Open: retest the items in the test log, timers Worker secrets and deploy, WhatsApp secrets, Production plan.

## 2026-11-28 - Marketplace retest on Acceptance, then fixes for F07, F09, F27, F28, F29 (nothing hosted changed)
- Retest with `MP-000014` / `INV-000002` / `RT-000002`; results in the test log. The admin rejection of `RT-000002` ran on the first press (F29), by the testing agent.
- F07: new invoices fall back to the showroom branch address. F09: notifications and two pages write "EGP 150". F27: waybill says why nothing is collected. F28: thank-you page labels the address. F29: admin decisions ask for confirmation.
- Validation: local `supabase test db` Files=202 Tests=10212 PASS; `node --test scripts/*.test.mjs scripts/hosted-db/*.test.mjs` 493 pass; vitest 5548 pass, 1 timeout under load that passed when run alone; tsc only the existing `edge/media-worker` `postgres` error. No browser check of these changes.
- Open: owner merge, gated Acceptance plan for `20261128150001`, apply, frontend deploy, retest F18-F21 with an approved return, F30 decision.

## 2026-11-28 - Gated Acceptance plan marketplace-retest prepared (nothing hosted changed)
- Plan 266 -> 267 for `20261128150001` on PR 298: gate entry, apply/preflight wiring, read-only smoke, pinned forward-fix, scratch proof, [runbook](MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md).
- Scratch proof OK (7 functions); `node --test scripts/*.test.mjs scripts/hosted-db/*.test.mjs` 511 pass, 2 skipped. Read-only on Acceptance: pre-state matches.
- Open: owner merge, owner apply, frontend deploy, retest.

## 2026-11-28 - marketplace-retest applied to Acceptance and frontend deployed
- Owner ran the preflight and the apply from `main` `52789fe7` (PR #298): history 267, post smoke OK. Frontend `827fea7b` deployed on the owner's approval (run 46163825801), smoke 200.
- Open: signed-in retest of F07, F09, F27-F29 and F18-F21; F30 decision; timers Worker; PR #296 migrations `20261128130001-7` and PR #284 `20261126130001` sort before the applied `20261128150001` and need new numbers before merge.

## 2026-11-28 - Signed-in retest on Acceptance after marketplace-retest (`MP-000015`, `RT-000003`)
- Passed: F07, F09, F18, F19, F20, F27 (refund due wording), F28. Partial: F21 and F24 (timers created and closed; reminders need the timers Worker).
- The owner signed in for each role; notification and timer facts were read from the database, read-only.
- Open: F29 (needs a return that reaches the admin), new F31 (unlabeled tracking number in the shipping notification) and F32 (one-press showroom approval, owner decision), F30.

## 2026-11-28 - Engineer account ported onto main and registration opened (local commit; not pushed or deployed)
- Owner asked to port the whole account. Branch `feat/engineer-account-port-20261128` merges `main` (through #294, `98f60d52`) into `feature/engineer-account` `da4367de` (the original branch is unchanged). Migrations are `20261128130001`-`20261128130007`: #293 took `20261128090001` and #294 added `20261128120001` while the port was in progress.
- Owner decisions: no date of birth anywhere (the date picker and birth-date storage were not ported; gender stays); uploads go to R2 only with Admin-controlled size limits (the request composer now uses the shared upload grant path); Engineer registration open (also opens the Engineering Office application).
- Fixed during the port: direct writes could skip the 50-period cap on unavailable periods; a client could spoof the forwarded IP; `20261128130004` had its own transaction, which the permission gate refuses; the two material-request pages sat outside the `(workspace)` layout; the branch had removed the country flags from the shared phone picker; test 100 compared an unordered list (`order by 1` inside `string_agg`), now ordered.
- `20261128130005` carries a migration-policy review marker: promote the app immediately after applying it.
- Checks (local): CI's atomic upgrade permission gate with the pinned CLI, pgTAP, script tests, migration policy, doc links, typecheck, lint (0 errors), full vitest and production build. The first full vitest run had 8 failures (port defects, outdated expectations, one timeout under load); after the fixes the full suite passed. `db lint` has one error, in `marketplace_checkout_place`, which this branch does not change. No browser tests (recorded owner preference); no Playwright or Cloudflare bundle build.
- Open: push, pull request, hosted migration apply and deploy each need owner approval. Hosted R2 state was not checked.

## 2026-11-28 - Engineer PR #296: three review findings fixed
- Email change keeps two-address confirmation (`double_confirm_changes = true`, as on `main`): the branch had turned it off, leaving only the app's password check, which does not cover a direct call to Auth. The flow now takes both codes and reports success only once Auth holds the new email. Verified on a throwaway local stack, both code orders; the new address's code alone returns no error and leaves the email unchanged.
- Settings save bar clears only when a form announces a successful save; the gender choice is no longer reset on submit.
- Unavailable periods: the UI no longer claims they hide opportunities; job discovery does not read them (filtering is an open owner decision).
- Open before release: confirm on the hosted project that secure email change is on and that the email-change template carries `{{ .Token }}` (not checked).

## 2026-11-28 - Engineer PR #296: two failed e2e checks
- Real defect from the port: the middleware set the device cookie on every response. Next treats that as a cookie mutation by the Server Action being served and re-renders the page; in business setup the finished basics step then vanished and the branch step was skipped. Device cookies are now written on page loads only, when something changed.
- Outdated expectations: the sign-up list (Engineer is open) and the seeded Engineer's home (Engineer dashboard, no "Welcome" heading). Unit tests, typecheck and lint ran locally; the e2e suites run in CI only.

## 2026-11-28 - Hosted email-change template set on Acceptance and Production
- Owner asked for it. This closes the "confirm on the hosted project" item above: secure email change was already on; both templates were link-only and now carry the code. Details in `RUNTIME_STATE.md`.
- Later, on the owner's request: the "Email address changed" notification was turned on for both projects with the repository subject and body.
- Open: send a real two-address email change after the release (also checks the notice reaches the old address). The owner asked for an easier flow (code to the new address only); secure email change stays on, and nothing was built for that.

## 2026-11-28 - Engineer PR #296: main (#298) merged, Engineer migrations renumbered
- `main` added `20261128150001`, later than the Engineer migrations. They are now `20261128160001`-`20261128160007` (earlier entries use the old `13000N` numbers). Contracts `160001`-`160006` are rebuilt on `main`'s `150001` contract; no function is defined by both sides.

## 2026-11-28 - Engineer PR #296: email change rebuilt (owner-approved flow)
- Found in an audit: the password re-check used `signInWithPassword` without a CAPTCHA token (reproduced locally with CAPTCHA on: `captcha_failed`). Earlier review passes missed it.
- Built the owner's flow: `account_password_confirm` (`email.change`), a guard trigger on `auth.users.email_change` (`20261128160008`, pgTAP 434), one code to the new address. Local GoTrue with secure email change off had moved an account with a session token alone before the guard.
- Open: the release order in `RUNTIME_STATE.md` (hosted template and secure email change); no self-service reversal; Google/Facebook-only accounts cannot change email.

## 2026-11-29 - Production snapshot pinned for prod-marketplace-orders

- Task: pin the owner's restore-tested Production snapshot `aladdin-production-20261129T075658Z` (backup 46240248949, restore 46241334449 PASS, 246 migrations, 213 tables / 33617 rows).
- Verified: Production backup ledger and history read-only; both run logs. Gate and plan tests updated.
- Hosted changes by this session: none.
- Unfinished: preflight, owner GO, apply; frontend flags PR; Production timers Worker; D5, D9.

## 2026-11-29 - Engineer PR #296: email change takes a code from each address

- Task: owner decided #296 ships with two codes. Server action, screen, page text, `config.toml`, the template, the migration header comment, and a loopback-only real-Auth check (`scripts/verify-email-change-two-codes.mjs`).
- Verified locally: the check failed with secure email change off and passed with it on (both orders); pgTAP 207 files / 10310 tests PASS after a database reset. The permission gate refuses this local container name, so it is left to CI. No browser test (owner's manual test).
- Hosted changes by this session for this task: none.
- Unfinished: send-limit measurement and decision (release gate), hosted template comparison, Engineer hosted apply plan, owner manual test.

## 2026-11-29 - Production at 267, timers Worker running, Marketplace flags prepared

- Owner pinned snapshot (PR #301), ran preflight and apply from `main` `f63d593c` (`PASS`), then deployed the Production timers Worker and set its secrets.
- This session verified read-only: history 267, anonymous smoke, site status codes, logs, Worker tick.
- Prepared: `NEXT_PUBLIC_MARKETPLACE_PREVIEW` and `_ORDERING` for Production (workflow build env, `wrangler.jsonc`, config test). Nothing deployed by this session.
- Unfinished: seller setup, post-apply backup and restore test, frontend 0% -> phone check -> 10% -> 100%, D5, D9.

## 2026-11-29 - Cause of Production portfolio image 400s (read-only investigation)

- Task: find why craftsman portfolio images return 400. Read-only SQL, logs and local dump row counts; no hosted change.
- Found: files removed from Supabase Storage on 2026-10-25 between 08:51Z and 12:11Z; metadata rows never cleaned (details in RUNTIME_STATE).
- Owner then ran the historical purge on Production (323 rows, `unconfirmed` empty); verified read-only afterwards.
- Owner also deleted the 4 file-less certificate rows (guarded SQL, owner-run); verified 0 rows.
- Unfinished: the 3 certificate owners re-upload (first R2 certificate upload on Production still unproven).

## 2026-11-29 - Engineer PR #296: email-change database trigger removed

- Task: owner decision after local measurement. `20261128160008` (renamed `_email_change_receipt`) now only adds the `email.change` password receipt; the trigger on `auth.users.email_change` and its function are gone, and the permission contract lists the same functions as `20261128160006`. pgTAP 434 and the real-Auth check were rewritten and seen failing with the trigger installed first. Supersedes the guard described in the 2026-11-28 entry.
- Read-only: both hosted projects at 267, `20261128160008` on neither. No hosted change.
- Unfinished: owner decision on the email sending limit (release gate), hosted template comparison, Engineer hosted apply plan, owner manual test.
## 2026-11-29 - Product page names what delivery setup is missing

- Production: a seller with priced areas and pickup saw "Set a priced delivery area, or enable pickup"; the database reported `preparation_days_missing` and `delivery_area_duration_missing`.
- The product page now lists the codes from `marketplace_seller_commerce_readiness`, with a general fallback line. Frontend only; not deployed.

## 2026-11-29 - Log why a media verification fails

- Production: a 3.8 MB PDF commercial register failed three times on `/showroom/verification`; the documents stayed `pending` with no receipt. A PNG on the same page was verified. The action swallows the error, so the cause is not established.
- This change logs `media.verify_failed` (namespace, step, error name, message without URLs, HTTP status). It changes no upload behaviour.
- Next: deploy to Acceptance, upload the same file, read the log line, fix the cause.

## 2026-11-29 - Business verification page: failed uploads, stuck delete, raw error text

- Review of `/showroom/verification` found: a failed confirmation left an invisible pending draft that counted against the ten-document limit; a delete that lost the connection left the buttons disabled; a transport error could print English text.
- Fixed in the action and the owner panel. No migration, limit or copy change.
- Not fixed here: large files failing to confirm (cause not established, see the `media.verify_failed` logging change) and the product questions raised with the owner (progress bar, delete confirmation, HEIC, size limit).

## 2026-11-29 - Engineer PR #296: main (#300) merged, Engineer migrations renumbered again
- `main` added `20261129090001`, later than the Engineer migrations. They are now `20261129160001`-`20261129160008` (same last six digits; earlier entries use the `20261128` numbers, now listed in `retired-versions.json`). Contracts `160001`-`160006` and `160008` each gain `main`'s one new function; no object is defined by both sides, and the constraint `090001` extends is not touched here.
- Verified locally: upgrade permission gate (every migration after the baseline applied atomically), gate self-test, fresh reset with 1110 contracts, pgTAP 207 files / 10313 tests, script tests 548 pass 2 skipped.
- Hosted changes by this session: none. Read-only on 2026-11-29: Acceptance and Production each at 267, no Engineer migration on either.
## 2026-11-29 - Production Marketplace released at 100%

- Owner ran the promotion of `09d37006` (0% -> 100%) at 12:26:51Z after the seller and buyer checks on the 0% version; this session verified read-only (pages, anonymous API smoke, logs, database counts) and deployed nothing.
- Test errors seen while using the version override came from requests that reached the old version `1babd2c0` (POSTs to the delivery and address pages); why the header was missing on them is not established.
- Earlier the same day, on the owner's command: post-apply backup and restore test succeeded (runs 46254615776, 46255281480); one Production account and its business were deleted by the owner with guarded SQL, including that account's audit rows.
- Unfinished: first real order (create, seller view, cancel), seller branch address, signed-in smoke after release, anonymous `/settings/addresses` error, checkout free-delivery label and return link, large verification uploads, D5, D9.

## 2026-11-29 - Fix flaky saved-address test in the live cart

- CI `frontend` failed once on a docs-only PR (#306): `live-cart.test.tsx` fired a change on `mp-saved` before it existed.
- Cause: the test waited for the quote to be requested, but the delivery block renders only after the quote resolves. The component is correct; the test now waits for the rendered line.
- Evidence: with the quote delayed 100 ms the old test fails with the CI error and the fixed one passes; 49 consecutive runs of the file passed locally.


## 2026-11-29 - Engineer PR #296: email code confirmation bound to the pending address; rollback plan
- Task (owner, 2026-11-29): one email-change confirmation fix before release, and a written rollback plan before merge.
- The confirm step now accepts the form's address only when it is the one Auth reports as pending (`new_email`); anything else returns to the first step without a code check.
- Added `docs/operations/ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md`. Its two restore files are not written yet, and nothing in it is rehearsed on a hosted project.
- Verified: the four new unit cases failed before the change; email-change tests 38/38; typecheck; eslint on the changed files; real local Auth check 36/36, including the pending address before and after the first code. No browser test (owner's manual test). Hosted changes: none.
- Unfinished before release: restore files, Engineer hosted apply plan, hosted email template comparison, email sending protection (design and local measurement), owner manual test.

## 2026-11-29 - Engineer PR #296: main (#284, #308) merged, contracts extended
- `main` added `20261129130001` (three Admin backup functions). It is older than the Engineer migrations, so nothing was renumbered; contracts `160001`-`160006` and `160008` each gain those three functions, copied from the reviewed `130001` contract. No object is defined by both sides.
- Hosted changes by this session: none.

## 2026-11-30 - Engineer PR #296: migrations renumbered after main's #310

- `main` added `20261129170001`, newer than the Engineer migrations, so `migration-policy` failed. They are now `20261130150001`-`20261130150008` (same last digit; earlier entries use the old `16000N` numbers). `retired-versions.json` maps the old numbers; no migration SQL changed.
- `20261129170001` changes no function permission, so the contracts only moved with their migrations. It patches the exchange-fulfilment function and the notification event list, neither of which an Engineer migration redefines.
- Read-only on Acceptance and Production before renaming: each at 269, latest `20261129130001`, no Engineer migration. No hosted change.

## 2026-11-30 - Return decision fixes F30, F32-F34, F41, F42

- Migration `20261130090001`: return notices take `{request_kind}`; admin decision headings name exchanges; six admin ready messages and two preset actions; the showroom is neither offered nor allowed a complaint on its own rejection. No new table, column, function or grant.
- Frontend: admin decision message (ready or written), confirmation for the showroom approval and the buyer cancellation, preset editor lists every action (F42), template variable names.
- Local evidence: database suite 203 files / 10306 tests passed on a scratch project; frontend 5642 passed, 54 skipped, one image-variant test timed out in the full run and passed alone; typecheck, lint (0 errors), script tests, migration policy and doc links passed.
- Not done: browser view of the new panels, Acceptance plan, apply, deploy and retest.

## 2026-11-30 - Engineer PR #296: main (#313, #314) merged
- `main` added `20261130090001` (return decision notes). It is older than the Engineer migrations, so nothing was renumbered; it adds no function and no grant, so no contract changed. It patches marketplace return and preset functions that no Engineer migration redefines.
- No hosted change.

## 2026-11-30 - Acceptance plan marketplace-return-notes (270 -> 271)

- Gate entry, both Acceptance scripts, read-only smoke with tests, scratch proof and pinned forward-fix. Nothing applied.
- Local evidence: scratch proof OK (7 objects, 4 refusals); hosted-db script tests 498 passed; other script tests 126 passed, 2 skipped.
- Correction: the PR #314 description says five functions are patched; the migration patches six.
- Review finding on PR #315 fixed: the forward-fix also refuses when an audit event names the new actions (a message moved to an older action). Scratch proof: the new case failed on the old file and passes now (standalone database container; Docker had no free network for the full local stack).

## 2026-12-01 - Change Proposal: hero, audience pages, marketplace home, content layer

- Added: five-panel accordion hero, five audience cards, `/for/*` audience pages with account-type-preselecting sign-up, marketplace home sections above the catalog, validated site-content schemas + publishing workflow (`lib/site-content`), supporting colour and spacing tokens. Details, blockers and open decisions: `docs/frontend/change-proposal-implementation.md`.
- Not done: admin page-builder UI, media library, DB tables (need migration + RBAC + generated types); eight-account model (conflicts with the nine-account canon, product decision); best sellers, newsletter, flash-deal discounts (no backend data).
- Gotcha: run Vitest from PowerShell. Under Git Bash the `*.test.tsx` happy-dom glob stops matching and ~185 files fail with "document is not defined".

## 2026-12-02 - PR preview slots (repository work only, not enabled, nothing deployed)

- Added: `.github/workflows/preview-slot-build.yml` (untrusted, no secrets), `.github/workflows/preview-slot-deploy.yml` (trusted `workflow_run`, Environment approval, off unless `PREVIEW_SLOTS_ENABLED=true`), `scripts/preview-slots.mjs` and `scripts/preview-slots.test.mjs` (24 tests, in the existing `node --test scripts/*.test.mjs` step), `docs/operations/PREVIEW_SLOTS.md`.
- Decisions: five fixed slots `slot-1..5` on `aladdin-frontend-preview` via preview aliases; manual `preview-slot-N` labels; test data namespaced `p<PR>-`; PRs touching `supabase/**`, `backend/**`, `edge/**` get no slot; no automatic DB cleanup; Production workflow, config and secrets untouched; no Cloudflare Git integration.
- Not done / unverified: no Worker version was uploaded and no alias moved, so `versions upload --no-bundle --assets --preview-alias` with this app's bundle is UNVERIFIED. The Worker-scoped Cloudflare token (Editor on `aladdin-frontend-preview`) is not created or tested; Access, Turnstile, Supabase redirect URLs and Resend are unchanged. Manual steps are listed in the runbook.

## 2026-12-05 - Engineer PR #296: main (through #328) merged
- `main` added no migration, so no renumber and no contract change.
- `main` removed `landing-preview/landing-audience.tsx` and `landing-v2/landing-v2-audience.tsx` as unused; this branch had only flipped Engineer to open in them, so the deletion is kept.
- No hosted change.

## 2026-12-05 - Removed the unfiltered catalog route `/market?view=all`

- Why: owner request. Removed the `view` catalog parameter and every link to it (footer "All products", home "See all" on recently viewed and new arrivals, the default "All products" shortcut and its icon id). Sample campaign links now go to the offers banner or a category page. The old URL shows the Marketplace home.
- Consequence: there is no page listing all published products; they are reached by search, category pages and the home rows.
- Added `docs/frontend/marketplace-demo-data.md`: what on `/market` is sample content.
- Not removed: the hero and pill-bar branch of `LiveCatalog` (`bare=false`) has no caller; it predates this change.

## 2026-12-05 - Gated Production plan prod-admin-users-location (271 -> 272)

- On the owner's request to bring Production to what Acceptance has, without sample or test data: gate entry, apply and preflight wiring, pinned forward-fix, plan tests and [runbook](ADMIN_USERS_LOCATION_PRODUCTION_PLAN_20261205.md). No migration or application code changed.
- Local evidence: script tests passed (the three files that need frontend dependencies were run from a checkout that has them); doc links passed.
- Not done: scratch-database proof, preflight, apply, frontend upload and promotion.

## 2026-12-05 - Test products on Acceptance through the real seller flow

- On the owner's request to see the full picture with real products instead of sample ones: 11 products (`TEST-*` codes) bulk-imported as drafts into one approved Acceptance test seller, one image each uploaded on the preview, images approved in Admin product review, all 11 published.
- Evidence: database shows the 11 published; on the preview a search lists all 11, one product page opened, and the home row "وصل حديثًا" shows them. Acceptance only; Production untouched.
- Note: the unfiltered `/market` campaigns and `?type=` pages on the preview still use sample content. Not checked locally in this step (local has no R2 keys, so product images would not load).
- Observed, not investigated: on the seller product list, the "published" message covers the next row's publish button and a click there did nothing.
- Branch `feat/market-real-content` (removal of the sample content mode, reverted at the owner's request) is not pushed.

## 2026-12-05 - Admin-managed Marketplace home (site content, first slice)

- Owner approved phases 1 and 2 with the current colours, no code editor and direct publishing.
- Built: migration `20261206090001` (pages, immutable versions, events, `site_content.view` / `.manage`), pgTAP `460`, the Marketplace home reading the published page, `/admin/site-content` (start from the current design, edit texts, links, image paths and dates, hide sections, draft preview at `/market?draft=1` in desktop and mobile widths, publish, restore, return to the built-in design, export and import a design file). Nothing is published by the migration, so no page changes.
- Evidence: frontend typecheck passed; full frontend tests passed except four in this change that were then fixed and rerun; localhost `/market` looked as before with the migration not applied.
- Not verified: pgTAP (CI only, no local database); the Admin screens in a browser (the migration is not applied to Acceptance).
- Not built: editing the landing and audience pages, media uploads, section reordering, new pages. Marketplace categories, hover menus and sample category pages are still code.
- Pending: a gated Acceptance apply plan for `20261206090001`.

## 2026-12-05 - Site content applied to Acceptance

- Fixed on PR #345: added the permission contract `20261206090001`; content images are limited to the folders `next/image` serves; "Add item" works on an emptied list. All PR checks passed, including the database tests.
- Applied `20261206090001` to Acceptance (details in RUNTIME_STATE.md).
- Evidence: the public read answers through the API with null; localhost `/market` shows the built-in design.
- Not verified: the Admin editor in a browser (needs the owner's admin sign-in). Nothing is published.

## 2026-12-05 - Site content editor tried on the branch preview

- With the owner's approval, signed in as the Acceptance Super Admin test account on the Workers Builds branch preview of PR #345.
- Passed: start a draft from the current design, edit the Arabic deals-bar text, save, draft preview at desktop and mobile widths showed the edit, public `/market` did not, the draft survived a reload, discard with a reason.
- Left on Acceptance: no draft, no published version, one `discard` event.
- Not tried: publish, restore, unpublish, hiding a section, image fields, export and import.

## 2026-12-05 - Page builder, phase 1 (Marketplace home)

- The owner asked for a WordPress/Shopify-style drag-and-drop builder with detailed control and approved phase 1.
- Built on `feat/page-builder` (stacked on PR #345): section list with drag and drop and arrows, show, hide, copy, delete, add, undo and redo; live preview at desktop, tablet and mobile widths where a click picks a section; content and design tabs. No migration. Content shape in `docs/database/site-content.md`.
- Behaviour change inside the unreleased editor: a newly added section is now shown, not hidden; visitors still see it only after publish.
- Evidence: typecheck clean, lint 0 errors, 5727 tests passed (54 skipped). Tried locally through a temporary page without sign-in (removed): click to select, drag reorder, design changes, copy, mobile width. Localhost `/market` unchanged and `?builder=1` does nothing for a signed-out visitor.
- Not verified: the builder behind the real Admin sign-in, saving and publishing from it, real pointer drag (drag events were dispatched by script), light/dark Admin theme.
- Pending: landing and audience pages in the builder; later phases (pages and media, components and templates, global styles, animations, review and publish).

## 2026-12-06 - Page builder, phase 2 (pages list and media library)

- The owner approved phase 2. `/admin/site-content` is now the list of the seven public pages with their status; the Marketplace home editor moved to `/admin/site-content/marketplace-home`. `/admin/site-content/media` is a searchable library of the bundled pictures, also offered by every image field of the builder. No migration.
- Checked on the branch preview with the Acceptance admin test account (draft only, nothing published): colour change and undo, tablet and mobile widths, the light theme, section move by arrows and by drag events dispatched in the page. A real pointer drag still could not be driven from the browser tool.
- Not done: picture upload (needs a storage bucket and migration, its own approval), the landing and audience pages in the builder.

## 2026-12-06 - Page builder, phase 3 and the landing and audience pages

- Phase 3 (PR 349): six ready-made sections and four page layouts in the Marketplace builder; no migration.
- Landing and audience pages (this branch): `/`, `/for/<audience>` read the published or draft page and fall back to the built-in content; `/admin/site-content/landing` and `/admin/site-content/<audience>` edit them as forms. The stored text is Arabic; the English landing keeps its built-in copy. No migration.
- CI ran by hand (workflow_dispatch) on the pages-and-media branch because stacked PRs do not target `main`.
- Not done: live frame for these pages, English text per page, saved components, picture upload.

## 2026-12-05 - Engineer PR #296: main (through #341) merged, migrations renumbered
- `main` added `20261205090001`, so the Engineer migrations are now `20261205150001`-`150008` (never applied anywhere); contracts and retired-versions follow.
- Followed #329's feature folder grouping in the conflicting and Engineer files.
- No hosted change.

## 2026-12-05 - Engineer release: restore files written
- Added the two forward-fix files the rollback plan names, with static checks. Not run against any database; no hosted change.
- Owner decisions the same day: no email provider plan or hosted email limit change for this release; admin control of email limits (editable when the plan is upgraded) comes after PR #296.

## 2026-12-05 - Engineer Acceptance apply plan drafted
- [Draft plan](ENGINEER_ACCEPTANCE_PLAN_20261205.md), 272 -> 280. Read only on Acceptance: 272 / `20261205090001`.
- Blocked on: a place to measure and rehearse without local Docker, the gate entry and smoke, the merge, and a restore-verified snapshot. Nothing applied.

## 2026-12-05 - Engineer measurement and forward-fix rehearsal moved to GitHub
- Owner decision: no local Docker. Added a temporary workflow and scratch-proof script; locally only syntax-checked, first real run is on the PR.

## 2026-12-05 - Engineer proof result and review of the six changed functions
- `engineer-apply-proof` passed on `ec389431`. Code reading found no incompatibility with `main`'s callers; recorded in the draft plan. No hosted change.

## 2026-12-05 - Engineer Acceptance apply tooling written
- Added the `engineer-account` gate plan, read-only smoke (SQL and judge), preflight/apply wiring and a static test. Script tests 710 passed, 3 skipped.
- Not run against any database. No hosted change. Next: commit/push and merge decisions are the owner's; then a restore-verified snapshot.

## 2026-12-06 - Engineer Acceptance plan flagged out of order; snapshot pinned
- Acceptance holds `20261206090001` (`site_content`, PR #345). Renumbering the Engineer migrations (PR #348, closed) is refused by `migration-policy`. Added a reviewed `outOfOrder` plan flag (`--include-all` only for `engineer-account`) and `migration-history-guard --allow-out-of-order`. Plan is now 273 -> 281.
- Pinned the restore-tested snapshot `aladdin-acceptance-20261206T015522Z` (backup run 47595482788, restore run 47630420021: PASS). No hosted change. Blockers: PR #345 merge, then regenerate the permission contract chain.

## 2026-12-06 - PR #345 merged; Engineer plan contracts fixed
- PR #345 (`site_content`) was merged with `main` (both conflicts resolved, its contract rebuilt on top of the Engineer contract; CI clean replay passed) and merged as `0f3ee655`. The `engineer-account` plan now checks `20261206090001` after the apply and a reviewed pre-state file before it (`verify-permissions-readonly` accepts a contract path). Nothing applied.

## 2026-12-06 - Gate plans for the site-media migration (PR #353)
- Added `site-media` (Acceptance, 281 -> 282, in order, after `engineer-account`) and `prod-site-content-media` (Production, 280 -> 282, plain push of `20261206090001` + `20261206120001`, after the Engineer migrations) to `acceptance-gate.mjs`, with preflight/apply allowlists, the pinned forward-fix `forward-fix/site-media-remove.sql` and `site-media-plan.test.mjs`. `engineer-account` is unchanged.
- `changed` was measured by CI (`site-media-apply-proof`, run 47660968570, 36 and 99 objects); the same run rehearsed the forward-fix (refuses with a row, restores the `20261206090001` catalog exactly). Script tests 577 passed.
- Not applied anywhere; no bucket, secret or Worker touched. Blockers: `engineer-account` on Acceptance, a Production plan for the Engineer migrations, fresh restore-verified snapshots (Acceptance >= 281, Production >= 280; none pinned). Remove the temporary workflow after the release.

## 2026-12-06 - Acceptance order corrected: one plan `engineer-site-media`
- The owner's real `acceptance-preflight.sh engineer-account` (Acceptance 273 / `20261206090001`) was REFUSED: nine migrations are pending (the eight Engineer ones plus `20261206120001`, which is on `main`), and the plan wants exactly eight, all older than the latest applied. The order "`engineer-account`, then `site-media`" written in PR #353 could never run; its tests only covered the state after `20261206120001` is applied. Nothing was written to Acceptance (the preflight is read-only).
- Added the plan `engineer-site-media` (273 -> 282, one `--include-all` push; `inOrderTail` lets the gate accept `20261206120001` as the one pending version newer than the latest applied), made the Engineer smoke plan-aware, wired preflight/apply, corrected the plan document. Tests: `engineer-site-media-plan.test.mjs` replays the real preflight state; the whole `scripts/hosted-db` suite passes (593).
- Not measured as one run: `changed` is the union of the two measured lists (the catalog-diff after the push enforces it). Recovery of the Engineer part is the two forward-fixes and the snapshot; no hosted change.
- Owner's machine: `bash` from PowerShell is WSL (no node); run the hosted scripts with Git Bash.

## 2026-12-06 - engineer-site-media APPLIED to Acceptance (owner run); hosted catalog diff expected CI-only grants
- The owner ran `acceptance-apply.sh --plan engineer-site-media` on `8189718f` (PR #355): 9 migrations pushed, history 282 / `20261206120001`, 1133 functions match contract `20261206120001`, six new tables empty. Pre checks, recovery gate and the history guard passed.
- The script then FAILED at "post: catalog diff": 88 expected changes missing (it printed 20), all `service_role` column grants on the five new Engineer tables. Read-only checks on Acceptance (Supabase MCP): `service_role` has no privilege on any table the migrations create, nor on `site_pages`, `site_page_versions` or `notifications`; the default ACL of `postgres` in `public` gives it none. The lists were measured on CI, where it does. Compared with the printed diff: 0 unexpected changes, 88 missing, all of that kind. The post smoke (not reached by the script) was run read-only the same way and judged by `judgeFacts`: OK.
- No forward-fix was run and none is indicated. Fix: `changed` stays the measured list (CI proofs compare it exactly); `describe` hands the hosted scripts `hostedExpected(P)` (without those 88) for the two Engineer plans, other plans unchanged. Test `hosted-default-acl.test.mjs`.
- NOT checked: Production's default ACL (a read there was not permitted in this session) - the first Production plan for the Engineer migrations must check it before the same list is reused. Not checked: whether any code uses `service_role` directly on these tables. Not done: R2 credential scope check, preview redeploy, real upload test. The pinned snapshot is still the 273 one.

## 2026-12-07 - Gated Production plan prod-engineer-site-media (272 -> 282), prepared, not applied
- Read-only on Production (Supabase connector, `kkpkgjrweysgvhvkhzun`): 272 applied, latest `20261205090001`, none of the new tables, default ACL of `postgres` in `public` gives `postgres` only (no `service_role`), as on Acceptance.
- All ten pending migrations (eight Engineer, site content, site media) sort after Production's latest, so ONE plain push, no `--include-all`. A plan for the Engineer migrations alone, or `prod-site-content-media` (starts at 280) on top of them, is refused at 272 because the dry run lists ten (the lapse of the first Acceptance order). New plan `prod-engineer-site-media` in `acceptance-gate.mjs`: `changed` = union of the measured Engineer list and `PROD_SITE_CONTENT_MEDIA_CHANGED`, `hostedDefaultAcl: true` (the hosted diff omits the 88 CI-only grants).
- `production-apply.sh` and `production-preflight.sh` accept the plan; apply runs the read-only Engineer smoke before and after (`judgeFacts` now ends an in-order plan at its last pending migration). New test file `prod-engineer-site-media-plan.test.mjs`; document `ENGINEER_SITE_MEDIA_PRODUCTION_PLAN_20261207.md`. All 618 script tests pass.
- NOT done: no Production snapshot at 272 or later is pinned (the newest, `aladdin-production-20261205T030940Z`, has 271), so the gate refuses until a backup is taken, restore-tested and pinned; the scripts have not run against Production; `changed` was not measured as one scratch run; the four remaining `service_role` SELECT entries (view, `profiles.gender`) were not checked against Production's privileges; whether the frontend live on Production works with the new database before the new one is promoted was not checked. Applying stays the owner's, with an explicit GO.

## 2026-12-07 - site media upload tested on the stable preview (Acceptance data)
- The stable preview was redeployed from `main` `1bd33fef` (manual "Cloudflare frontend preview" run 47786048155, success). Signed in as the test Admin `acc6-admin@example.test` (Super Admin) on `/admin/site-content/media`.
- Accepted and served from `/site-media/<uuid>.<ext>` (200, correct `content-type`, `nosniff`, `public, max-age=31536000, immutable`): PNG, JPG, WebP (a 1x1 test file; format only, not quality).
- Refused with the right Arabic message: a text file named `.png` ("not a valid picture"), a GIF ("PNG, JPG or WebP only"), a 6 MB file ("larger than 5 MB").
- View-only role: the test account with the "Administrator" role (`site_content.view` only) sees the upload button, but the upload was refused by the server ("you do not have permission"); the library stayed at 66 pictures. Possible follow-up: hide the upload and delete controls for view-only admins.
- Deleting a picture needs a reason; after deletion the URL returns 404 (a plain `fetch` showed 200 only from the browser cache; `cache: no-store` showed 404). All three test pictures were deleted: the library is back to 66.
- NOT tested: the R2 key scope probe (`check-r2-credential-scope.mjs`, owner-run; on Windows its direct-run guard `import.meta.url === file://${argv[1]}` never matches, so the script prints nothing - call `checkScope` directly); refusing to delete a picture used in a page; viewing a picture while signed out; the five audience pages and publishing from the landing/audience editors; pgTAP for the upload functions. The existing draft on the Marketplace home was not touched.
- Production is untouched: it still needs its own plan for the Engineer migrations, a check of its default ACL, and a snapshot at 280 or later.

## 2026-12-07 - Engineer profile showed a raw translation key for "Ready now"
- Owner test on Acceptance: the profile page showed `onboarding.professional.availabilities.immediate` (the Engineer migration added the `immediate` readiness, the catalogs had no label; the editor special-cased it, the view did not). Added `immediate` to the ar and en catalogs and a test that every readiness value has a label. Frontend only; nothing hosted changed.

## 2026-12-07 - Production snapshot aladdin-production-20261207T011500Z pinned (272, restore PASS)
- The owner took a Production backup at 272 (run 47727688772, ledger `app.backup_runs`) and ran the restore test (run 47810245070, succeeded). Log read: `RESULT: PASS`, fingerprint, 234 tables / 34671 rows and R2 inventory exact, 1380 files, 21/21 sampled, site bucket 0 objects.
- Pinned in `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS` (`acceptance-gate.mjs`); `prod-engineer-site-media` now passes the recovery check with that label; the 271 snapshot stays refused. Tests updated (618 pass).
- Production is still untouched. A restore to this snapshot loses writes after 01:14Z 2026-12-07; take a fresher backup if activity is heavy. Preflight and apply remain owner-run with an explicit GO.

## 2026-12-07 - Production apply of prod-engineer-site-media recorded; view-only admins no longer see upload/delete; pgTAP for site media
- Owner applied `prod-engineer-site-media` to Production (272 -> 282); output: smoke post OK, history 282, permissions match `20261206120001`, catalog diff limited to the plan, media/storage counts verified. I re-read Production read-only: 282 / `20261206120001`, 9 new tables with RLS, `site_media` 0 rows, `site_pages` 7. The frontend is not deployed yet; upload stays off.
- `MediaLibrary` takes `canManage` (default true, for the picker inside the editor); the media page passes `can(access, "site_content.manage")`, shows the view-only panel, and hides the upload box and the delete buttons for an Administrator. The database refused them before; this removes buttons that could only fail. Vitest: 12 pass.
- New `supabase/tests/461_site_media_test.sql` (34 assertions, written without a local database; the CI job `supabase-rls` is its first run): closed table, access by role, prepare/finalize/abandon, a page may only use a ready picture, a picture used by a draft is refused with 23503, delete keeps the row with who and why. The "refuse to delete a used picture" case is therefore covered at the database level; it was not clicked through on the preview.
- NOT tested: audience pages and publishing from the landing/audience editors on the preview; R2 scope probes (owner-run); Production frontend promotion.

## 2026-12-07 - Production frontend promoted; site media upload ON for Production (config)
- Tested on the preview: publishing the `individuals` audience page and the landing page from Admin (draft, save, publish, public page shows it, revert to the shipped design).
- Production frontend: uploaded `bf9ddfcd` (run 47824585051), owner added it at 0% then promoted it to 100%. Finding: the 0% header test cannot work on an uploaded-only version (outside the deployment); fixed in the plan doc and the workflow comment. Read-only live smoke passed (see RUNTIME_STATE).
- R2 probes (owner-run) PASS; `check-r2-credential-scope.mjs` fixed for Windows (direct-run guard).
- `wrangler.jsonc` Production `SITE_MEDIA_UPLOAD_ENABLED` is now `"true"` (owner approval), pinned by a test in `environment-manifest.test.ts`; ADR-0033 and `site-content.md` updated. Takes effect only after the next frontend release (upload + owner promote). Not done: that release; a first real upload on Production.

## 2026-12-09 - Admin View-As: impersonation without banner; access closes on leave (uncommitted, branch feat/admin-impersonation-20261208)
- Eye on `/admin/users` opens the real account (profile/settings only, read-only) on `VIEW_AS_ORIGIN` in one named tab; no banner or visible expiry; leaving the page ends the audited view (beacon). ADR-0039, `ADMIN_VIEW_AS_ARCHITECTURE.md` updated.
- Acceptance DB (`nxossqhdfltcqdwvbewi`) got migration `20261209150001` plus two follow-ups folded into that file: `view_as_kind_matches` follows `app.user_account_type`; `app.api_pre_request` exempts `/rpc/view_as_end_self` from the read-only transaction (it was returning 405, so views never closed). Production untouched.
- Verified in Chrome on Acceptance: 5 real craftsman accounts open; typed URLs redirect; POST 403; leaving ends the row. NOT verified: isolated Back button, pgTAP 469 (CI only), other account kinds (deferred), expiry sweep, Storage/Auth-endpoint read-only (security review note, see ADR residual risks). Needs a dev-server restart for `allowedDevOrigins: ["127.0.0.1"]`.
- Nothing committed.

## 2026-12-09 (later) - Admin View-As: engineer and showroom kinds (uncommitted)
- Registry now has craftsman, engineer, showroom; `view_as_kind_matches` and the `ck_admin_view_sessions_kind` constraint extended (folded into migration `20261209150001`, applied to Acceptance). Eye sends the kind; ticket carries the landing; guard moved to the root layout. Verified in Chrome on Acceptance: engineer (`engineer test`) and showrooms with a business (acc6, test1, Preview Test One) open; a showroom with no business shows the "not ready" page. Not done: supplier, manufacturer, importer, contractor, sales, personal; pgTAP 469 not extended/run.
- Users list now loads its independent reads together (little measurable gain: Acceptance database latency dominates).

## 2026-12-08 - Units for measurement fields (ADR-0040)

Branch `feat/marketplace-measurement-units`, stacked on `feat/market-product-page-noon-layout`. The showroom product form has a unit list beside length, width, thickness, weight and volume fields; values are still stored as mm / g / ml, and the product page shows the chosen unit. Migration `20261209140001` (new table + 3 functions), contract `20261209140001.json` (by hand), pgTAP 470, 125 RPC count 56. Cart, orders, filters and bulk import unchanged. pgTAP NOT run; the migration is not applied to any database.

Owner change (same day): the unit list no longer offers mm, km, g or tonne; weight gains litre (1 L = 1000 g). Lengths: cm, m, inch, foot; weight: kg, pound, litre; volume unchanged. Defaults: cm, kg, litre (thickness no longer starts in mm). A stored unit that is no longer offered falls back to the default. The SQL check in `marketplace_seller_units_set` matches the new list; pgTAP 470 gained A6-A9 (13 checks), NOT run. Checks: `tsc --noEmit` clean; ESLint clean on the touched files; Vitest `src/features/marketplace` 391 passed (new `units.test.tsx`). Not checked in a browser. Note: products saved earlier with mm, km, g or t keep their stored numbers (stored in mm/g) but show in the default unit until saved again.

## 2026-12-09 - Unified product catalog, step 1 (ADR-0042)

Branch `feat/unified-product-foundation`. Owner decisions: one product entered once in "My products"; an admin approves it and it is then visible to B2B automatically (the seller can hide, show or delete it); the Marketplace listing is picked from the catalog; warehouses per branch with a channel (B2B, B2C or both); the new product types replace the old categories; old product data is test data. Inventory finding: the Marketplace already had stock locations (showroom or warehouse), so they gain `channel_use` instead of a new warehouse system.

Done: migration `20261209150001` (channel on locations, Marketplace stock counts only b2c/both, both checkout paths patched, seller location list/save) and `20261209160001` (review status recorded by the existing product review, `b2b_visible`, seller visibility, one visibility helper), contracts, pgTAP 471, 125 RPC count 61. pgTAP NOT run; nothing applied to any database; no screen yet.

Next steps (not started): B2B readers and RFQ/quotation/offer/saved references on the unified product; the unified My products form (all Marketplace sections) and pick-from-catalog screen; warehouse screen; require approval before a Marketplace listing; then the removal of the legacy tables and screens in its own PR after the owner approves the list.

## 2026-12-09 - Unified product catalog, step 2 (B2B readers and references)

Branch `feat/unified-product-b2b-references`. Owner decisions: independent publishers are deferred and keep their legacy tables; offers will move to the unified product (later step). Done: migration `20261209170001` (`b2b_catalog_products`, `rfq_items.marketplace_product_id` and `add_rfq_item` accepting a unified product, `saved_marketplace_products` with save/unsave/list), contract, pgTAP 472, ADR step 2. pgTAP NOT run locally; nothing applied to any database; no screen yet. Finding: the media read path serves product images only to the seller's members and moderators (the buyer-facing path is the public Marketplace one), so B2B-only products need a buyer image path before their pages can show pictures.

Next: that image path; offers on the unified product; then the frontend (B2B catalog, RFQ and saved pages) and the unified My products form.

## 2026-12-09 - Unified product catalog, step 3 (B2B image door)

Branch `feat/unified-product-b2b-images`. Finding from step 2: product images were readable only by the seller's members and moderators (private) or by anyone once published in the Marketplace (public). Done: migration `20261209180001` adds a third door on the private path for signed-in buyers while the product is B2B-visible and the image verified (`app.marketplace_b2b_image_visible`, patched into `app.marketplace_media_can_read`; the media Worker and the app proxy ask the same rule on every request) and `b2b_product_images`; contract, pgTAP 473, ADR step 3. The public door is untouched. pgTAP NOT run locally; nothing applied to any database; the frontend does not use it yet.

Next: offers on the unified product; then the frontend (B2B catalog, RFQ and saved pages with images through `marketplacePrivateImageUrls`) and the unified My products form.

## 2026-12-09 - Admin View-As session hardening (PR #381)

Branch `claude/view-as-session-hardening-4b2251`. Migration `20261209220001_admin_view_as_session_hardening.sql` (renumbered after main's latest, `20261209210001` product reviews): ending a view deletes its Auth session and refresh tokens; `app.view_as_sweep_expired()` ends views that outlived their expiry or whose admin lost authority; triggers block password, e-mail, phone, MFA and identity changes on a viewed account and deletion of its other sessions (time-bounded); restrictive Storage policies refuse leftover tokens. Applied to Acceptance only (rolled-back SQL checks); pgTAP `474_admin_view_as_session_hardening_test` and the changed assertion in `469` run only in CI. pg_cron is not installed on Acceptance, so the sweep is unscheduled (call `select app.view_as_sweep_expired();` from a trusted job). Contract `20261209220001.json` is main's `20261209210001` plus the seven new functions. Residual risks and the delete-lock exception are in ADR-0043 (supersedes ADR-0039 in part).

## 2026-12-09 - Unified product catalog, step 4 (database for the unified form)

Branch `feat/unified-product-form` (based on the step 3 branch, #383 not yet merged). Owner decisions: the B2B audience stays in the form (it is a B2B classification); the price is optional and required only to list in the Marketplace. Done: migration `20261209190001` relaxes the catalog writes from `seller_is_enabled` to an active organization (guarded text patches of the existing functions, listed in the migration), makes `price_egp` nullable with a published-product guard, adds `marketplace_product_audiences` + `marketplace_seller_product_audiences_set`, and makes the catalog reader, RFQ item, shortlist and image door honour the audience. Contract, pgTAP 474. pgTAP NOT run locally; nothing applied to any database.

Next: the unified form (`showroom/my-products/new` and edit with the Marketplace sections plus the audience), then `/showroom/catalog` reads the unified product.

## 2026-12-09 - Unified product catalog, step 5 (the unified form, part 1)

Branch `feat/unified-product-form-ui` (on top of #384). `ProductForm` of the Marketplace seller gets a `unified` mode (no price/stock/image required, no store setup or publish, B2B audience section, saves audiences through `marketplace_seller_product_audiences_set`); `showroom/my-products/new` and `[productId]/edit` now render it (gate: catalog.write, not an approved seller). Types: `marketplace_product_audiences`, nullable variant price. Tests: form-model unified cases. NOT done yet: the My products LIST still reads the legacy `products` table and the edit page has no hide/show/delete controls (they come next: list from unified products, `marketplace_seller_b2b_visibility_set`, archive). Until then the list links to the new edit page with legacy ids. Nothing applied to any database.

Update (same day, step 5 part 2): migration `20261210100001` adds `marketplace_seller_catalog_page` (the My products list: search, category, status tabs, sort, whole-shelf counts), `marketplace_seller_product_archive_set` (delete / restore), and relaxes the product guard so ANY live organization can own a unified product (listing in the Marketplace stays showroom-only). The list page, cards, switch and archive now read/write the unified product: active = visible to B2B now, inactive = waiting review / rejected / hidden, archived; category chips = Marketplace categories; the card status vocabulary is unchanged. Offers state is not shown until offers move to the unified product. pgTAP 475, contract, 108 fixture, 125 count 64. NOT run locally; nothing applied to any database.
