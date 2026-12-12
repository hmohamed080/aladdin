"use client";

import { brandSlug } from "@/lib/marketplace/brand-slug";
import { catalogPath } from "@/lib/marketplace/product-link";
import { RecentlyViewedTracker } from "../home/recently-viewed";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ProductGallery } from "./product-gallery";
import { WishlistButton } from "./wishlist-button";
import { ProductCard } from "./product-card";
import { Shelf } from "./product-shelf";
import { ChevronLeftIcon, ChevronRightIcon, CartCheckIcon, MinusIcon, PlusIcon, TrashIcon, ChevronDownIcon, StorefrontIcon, TruckIcon, PackageIcon, BadgeCheckIcon, RefreshIcon, ShieldIcon } from "@/components/ui/icons";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { useI18n } from "@/lib/i18n/context";
import { dateRangeText, estimateText, feeText, termsForPrice } from "./delivery-model";
import { useMarketplaceImageSrc } from "./image-urls";
import { RETURNABILITY_COPY } from "@/features/marketplace/returns/copy";
import { deliveryCopy } from "./live-delivery-copy";
import { OfficialBadge } from "./product-card";
import { useIsOwnShowroom } from "./viewer-context";
import { liveCartCopy } from "./live-cart-copy";
import { useLiveCart } from "./live-cart-store";
import { type DeliveryTerms, type PublicCard, type PublicProduct, type PublicReviews } from "./public-contract";
import { fmtEgp, fmtNum, liveCopy } from "./live-copy";
import type { Locale } from "../marketplace-types";
import { attributeSwatch, attributeText as valueText, labelOf as label, warrantyText } from "./live-format";
import styles from "./pdp.module.css";
import { formatCount } from "@/lib/ui/format";
import { Stars } from "./rating";
import { ratingCopy } from "./rating-copy";
import { ReviewsSection } from "./reviews-section";
import ratingStyles from "./rating.module.css";
import type { VideoPlayback } from "@/server/video/playback";

const copy = {
  ar: { know: "اعرف قبل", knowRest: "أن تشتري", returns: "إرجاع سهل خلال 14 يومًا", returnsHow: "اطلب الإرجاع من صفحة طلباتك خلال 14 يومًا من الاستلام.", address: "عنوان المعرض", noAddress: "لم يضف المعرض عنوانه بعد.", allSpecs: "عرض كل المواصفات", lessSpecs: "عرض أقل", explore: "استكشف المزيد من", knowSub: "ما يخص هذا المنتج", video: "فيديو المنتج", playVideo: (v: string) => `تشغيل ${v}`, videoUnavailable: "تعذّر تشغيل الفيديو", files: "ملفات المنتج", openPdf: "افتح ملف PDF للمنتج", home: "الرئيسية", soldBy: "البائع", details: "وصف المنتج", specsTab: "المواصفات", related: "منتجات ذات صلة", also: "قد يعجبك أيضًا", noDescription: "لم يضف المعرض وصفًا لهذا المنتج بعد.", fromSeller: "المزيد من هذا المعرض", type: "النوع", category: "القسم", currency: "ج.م", freeShip: "توصيل مجاني", freeFrom: (v: string) => `توصيل مجاني للطلبات من ${v}`, pickup: "استلام من المعرض", official: "متجر رسمي موثّق", overview: "نظرة عامة على المنتج", ratingsTab: "التقييمات والمراجعات", tabs: "أقسام الصفحة", deliveryInfo: "معلومات التوصيل", fee: "رسوم التوصيل", choosePlace: "اختر منطقتك في السلة لتعرف موعد الوصول.", chosen: "المختار" },
  en: { know: "Know before", knowRest: "you buy", returns: "Easy returns within 14 days", returnsHow: "Ask for a return from My orders within 14 days of receiving it.", address: "Showroom address", noAddress: "The showroom has not added its address yet.", allSpecs: "Show all specifications", lessSpecs: "Show fewer", explore: "Explore more in", knowSub: "What applies to this item", video: "Product video", playVideo: (v: string) => `Play ${v}`, videoUnavailable: "The video could not be played", files: "Product files", openPdf: "Open the product PDF", home: "Home", soldBy: "Sold by", details: "Product description", specsTab: "Specifications", related: "Related products", also: "You may also like", noDescription: "The showroom has not added a description yet.", fromSeller: "View more from this seller", type: "Type", category: "Category", currency: "EGP", freeShip: "Free delivery", freeFrom: (v: string) => `Free delivery on orders from ${v}`, pickup: "Pickup from the showroom", official: "Verified official store", overview: "Product overview", ratingsTab: "Ratings & reviews", tabs: "Page sections", deliveryInfo: "Delivery information", fee: "Delivery fee", choosePlace: "Choose your area at checkout to see the arrival date.", chosen: "Selected" },
} as const;

/** Large price: accent currency label, navy figure, raised piastres. */
function Price({ value, locale, className = "" }: { value: number; locale: Locale; className?: string }) {
  const [whole = "0", cents = "00"] = value.toFixed(2).split(".");
  const currency = <small>{copy[locale].currency}</small>;
  return (
    <p className={`${styles.price} ${className}`}>
      {locale === "en" ? currency : null}
      <strong>
        <bdi>
          {fmtNum(Number(whole), locale)}
          <sup>.{cents}</sup>
        </bdi>
      </strong>
      {locale === "ar" ? currency : null}
    </p>
  );
}

/**
 * Live product page, in Noon's order of information: gallery (approved images and video) · brand, name, price, key facts,
 * choices, description and specifications · showroom and buy box (returns, warranty, free delivery and pickup rows); then
 * files and other products.
 * Every offer and benefit shown comes from the product, its delivery terms or its stated warranty; there are no ratings,
 * instalments or bank offers to show.
 */
export function LiveProduct({ product, terms = null, warrantyMonths = null, similar = [], pdfUrl = null, video = null, reviews = null, sellerLogo = null }: { sellerLogo?: string | null; reviews?: PublicReviews | null; product: PublicProduct; terms?: DeliveryTerms | null; warrantyMonths?: number | null; similar?: PublicCard[]; pdfUrl?: string | null; video?: VideoPlayback | null }) {
  const { locale, t: tr } = useI18n();
  const t = liveCopy[locale];
  const d = deliveryCopy[locale];
  const Sep = locale === "ar" ? ChevronLeftIcon : ChevronRightIcon;
  const c = liveCartCopy[locale];
  const cart = useLiveCart();
  // a showroom's own people cannot buy from it: no add-to-cart on its products (the database refuses it too)
  const ownShowroom = useIsOwnShowroom(product.seller_slug);
  const [added, setAdded] = useState<"added" | "cart_full" | null>(null);
  const imageSrc = useMarketplaceImageSrc();
  const [sku, setSku] = useState(product.variants[0]?.sku ?? "");
  const variant = product.variants.find((v) => v.sku === sku) ?? product.variants[0];

  // product-level images first, then the chosen variant's own images
  const images = useMemo(
    () => product.images.filter((i) => !i.variant_sku || i.variant_sku === variant?.sku),
    [product.images, variant?.sku],
  );
  const [index, setIndex] = useState(0);
  // a variant button names only what tells the variants apart (e.g. colour), not values they all share
  const distinguishing = useMemo(() => {
    const keys = new Set(product.variants.flatMap((v) => v.attributes.map((a) => a.key)));
    return new Set(
      [...keys].filter((k) => new Set(product.variants.map((v) => JSON.stringify(v.attributes.find((a) => a.key === k)?.value ?? null))).size > 1),
    );
  }, [product.variants]);
  const title = label(product, locale);
  const description = (locale === "ar" ? product.description_ar : product.description_en) || product.description_ar || product.description_en;
  const typeName = locale === "ar" ? product.product_type_name_ar : product.product_type_name_en;
  const categoryName = locale === "ar" ? product.category_name_ar : product.category_name_en;

  const p = copy[locale];
  const price = variant ? Number(variant.price_egp) : null;
  const canOrder = Boolean(variant) && isMarketplaceOrderingEnabled() && !ownShowroom;
  const sellerHref = product.seller_slug ? `/market/${product.seller_slug}` : null;
  const specs = [...product.attributes, ...(variant?.attributes ?? [])];
  // measurements stay in the table: a bare number on a chip says nothing
  const chips = specs.filter((a) => a.data_type !== "measurement" && a.value !== false).slice(0, 3);
  // one row of "know before you buy" is open at a time
  const [openRow, setOpenRow] = useState<"returns" | "pickup" | null>(null);
  // same type first; the rest of the category fills "you may also like"
  const related = similar.filter((i) => i.product_type_key === product.product_type_key).slice(0, 6);
  const also = similar.filter((i) => !related.includes(i)).slice(0, 6);
  const rows = [
    product.brand ? { key: "brand", name: t.brand, value: product.brand } : null,
    ...specs.map((a, i) => ({ key: `${i}:${a.key}`, name: label(a, locale), value: valueText(a, locale) })),
    variant ? { key: "unit", name: t.unit, value: tr(`marketplaceSeller.unit.${variant.selling_unit}`) } : null,
    variant ? { key: "sku", name: t.sku, value: <bdi dir="ltr">{variant.sku}</bdi> } : null,
    { key: "category", name: p.category, value: categoryName },
    { key: "type", name: p.type, value: typeName },
  ].filter((r) => r !== null);
  // free for one unit of this variant, else free from an order amount; nothing is said when delivery costs money
  const shipsFree = Boolean(product.ships_free || (terms && termsForPrice(terms, price).free_shipping));
  const freeDelivery = shipsFree ? p.freeShip : terms && terms.free_min_egp !== null ? p.freeFrom(fmtEgp(Number(terms.free_min_egp), locale)) : null;

  const typeHref = `/market/${product.product_type_key}`;
  const brandSlugOf = brandSlug(product.brand);
  const brandHref = brandSlugOf ? catalogPath(`brand=${brandSlugOf}`) : null;
  // Noon's "Delivery information": when it arrives, what it costs, and whether it is free; kept in the information column
  const arrival = terms && terms.status !== "not_available" ? (estimateText(terms, locale) ?? (terms.earliest ? d.getBy(dateRangeText(terms.earliest, terms.latest, locale)) : null)) : null;
  const fee = terms && !shipsFree ? feeText(terms, locale) : null;

  const addToCart = () => {
    if (variant) setAdded(cart.add(product.slug, variant.sku, 1));
  };
  const inCartQty = variant && cart.ready ? (cart.lines.find((l) => l.slug === product.slug && l.sku === variant.sku)?.qty ?? 0) : 0;
  // Noon: once the item is in the cart the button becomes a stepper (bin or minus, count, plus), and a green "In your cart" tag leads to the cart
  // Noon: Add to cart (and the bin, going back) turns into three dots for a moment, then into the stepper (bin or minus, count, plus); one box holds the faces so they cross-fade
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const id = window.setTimeout(() => setBusy(false), 350);
    return () => window.clearTimeout(id);
  }, [busy]);
  const face = busy ? "busy" : inCartQty > 0 ? "steps" : "add";
  // the faces that are not shown are inert, so focus would be lost on a swap: it follows to the face that appears
  const focusBack = useRef<Element | null>(null);
  useEffect(() => {
    const control = focusBack.current;
    if (!control || face === "busy") return;
    focusBack.current = null;
    if (document.activeElement && document.activeElement !== document.body && !control.contains(document.activeElement)) return;
    control.querySelector<HTMLButtonElement>(face === "add" ? "[data-face-add]" : "[data-face-steps] button:last-of-type")?.focus();
  }, [face]);
  const buyControl = (v: { sku: string; purchasable: boolean }) =>
    !v.purchasable ? (
      <button type="button" className={styles.primary} disabled>{addLabel}</button>
    ) : (
      <div className={styles.cartCtl} data-face={face}>
        <button type="button" className={`${styles.face} ${styles.faceAdd}`} data-face-add inert={face !== "add"} onClick={(e) => { focusBack.current = e.currentTarget.parentElement; if (cart.add(product.slug, v.sku, 1) === "added") setBusy(true); else setAdded("cart_full"); }}>{c.addToCart}</button>
        <div className={`${styles.face} ${styles.faceBusy}`} role="status" aria-label={c.addedToCart} inert={face !== "busy"}>
          <i /><i /><i />
        </div>
        <div className={`${styles.face} ${styles.faceSteps}`} role="group" aria-label={c.inCart} data-face-steps inert={face !== "steps"}>
          <button type="button" aria-label={inCartQty <= 1 ? c.removeFromCart : c.decreaseQty} onClick={(e) => { if (inCartQty <= 1) { focusBack.current = e.currentTarget.closest("[data-face]"); setBusy(true); cart.remove(product.slug, v.sku); } else cart.setQty(product.slug, v.sku, inCartQty - 1); }}>
            {inCartQty <= 1 ? <TrashIcon size={22} aria-hidden="true" /> : <MinusIcon size={22} aria-hidden="true" />}
          </button>
          <output aria-live="polite">{formatCount(inCartQty, locale)}</output>
          <button type="button" aria-label={c.increaseQty} onClick={addToCart}><PlusIcon size={22} aria-hidden="true" /></button>
        </div>
      </div>
    );
  const addLabel = variant ? (variant.purchasable ? (cart.has(product.slug, variant.sku) ? c.inCart : c.addToCart) : t.outOfStock) : "";

  const returnsLabel = product.non_returnable ? RETURNABILITY_COPY[locale].label : p.returns;
  const row = (key: "returns" | "pickup", Glyph: typeof TruckIcon, text: string, body: ReactNode) => (
    <li key={key}>
      <button type="button" aria-expanded={openRow === key} aria-controls={`pdp-${key}`} onClick={() => setOpenRow((current) => (current === key ? null : key))}>
        <Glyph size={20} aria-hidden="true" />
        <span>{text}</span>
        {openRow === key ? <ChevronDownIcon size={18} aria-hidden="true" /> : <Sep size={18} aria-hidden="true" />}
      </button>
      <div id={`pdp-${key}`} className={styles.panel} hidden={openRow !== key}>{body}</div>
    </li>
  );

  // the sticky tab bar marks the section in view
  const [tab, setTab] = useState<"overview" | "reviews">("overview");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = (["overview", "reviews"] as const).map((k) => [k, document.getElementById(`pdp-${k}`)] as const);
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setTab(e.target.id === "pdp-reviews" ? "reviews" : "overview");
    }, { rootMargin: "-25% 0px -65% 0px" });
    for (const [, node] of sections) if (node) observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // phones: a bottom purchase bar while the real button is off screen
  const actions = useRef<HTMLDivElement>(null);
  const [scrolledPast, setScrolledPast] = useState(false);
  useEffect(() => {
    const node = actions.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setScrolledPast(Boolean(entry && !entry.isIntersecting)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [canOrder]);

  return (
    <div className={styles.pdp}>
      <RecentlyViewedTracker slug={product.slug} name={title} imageId={product.cover_image_id} priceEgp={price} />
      <nav className={styles.crumbs} aria-label={t.back}>
        <Link href="/market">{p.home}</Link>
        <Sep size={14} aria-hidden="true" />
        <Link href={typeHref} aria-current="true">{typeName}</Link>
      </nav>

      <div className={styles.grid}>
        <div className={styles.galleryCell}>
          <div className={styles.pinned}>
            <ProductGallery images={images} index={index} onSelect={setIndex} title={title} video={video}
              videoLabels={{ name: p.video, play: video ? p.playVideo(video.title) : "", unavailable: p.videoUnavailable }} />
          </div>
        </div>

        <div className={styles.info}>
          {/* appears, with a transition, the moment the item goes into the cart */}
          <div className={styles.tagWrap} data-on={inCartQty > 0 && !busy}>
            <div>
              <span className={styles.inCartTag} aria-hidden={inCartQty > 0 && !busy ? undefined : true}>
                <CartCheckIcon size={18} />
                {c.inYourCart}
              </span>
            </div>
          </div>
          {/* above the title, on every product page: the brand the seller typed, leading to its page (/market/<brand>), as Noon does */}
          {product.brand ? (
            brandHref ? (
              <Link href={brandHref} className={styles.brandLink}>
                {product.brand}
                <Sep size={16} aria-hidden="true" />
              </Link>
            ) : (
              <span className={styles.brandLink}>{product.brand}</span>
            )
          ) : null}
          <h1 className={styles.title} data-plain>{title}</h1>
          <WishlistButton key={product.slug} slug={product.slug} title={title} locale={locale} wide />
          {reviews && reviews.count > 0 && reviews.average !== null ? (
            <a href="#pdp-reviews" className={ratingStyles.line} aria-label={ratingCopy[locale].chipLabel(fmtNum(reviews.average, locale), fmtNum(reviews.count, locale))}>
              <strong>{fmtNum(reviews.average, locale)}</strong>
              <Stars value={reviews.average} size={18} />
              <span>{ratingCopy[locale].ratingsLink(fmtNum(reviews.count, locale))}</span>
            </a>
          ) : null}
          {variant ? (
            <div className={styles.priceRow}>
              <Price value={Number(variant.price_egp)} locale={locale} />
              <span className={styles.meta}>/ {tr(`marketplaceSeller.unit.${variant.selling_unit}`)}</span>
            </div>
          ) : null}
          {chips.length || variant?.stock_left ? (
            <ul className={styles.chips}>
              {chips.map((a, i) => (
                <li key={`${i}:${a.key}`}>
                  <bdi>{a.value === true ? label(a, locale) : valueText(a, locale)}</bdi>
                </li>
              ))}
              {variant?.stock_left ? (
                <li className={styles.stockWarn}>
                  <PackageIcon size={16} aria-hidden="true" />
                  {d.onlyLeft(fmtNum(variant.stock_left, locale))}
                </li>
              ) : null}
            </ul>
          ) : null}
          {(terms && terms.configured) || freeDelivery ? (
            <section className={styles.delivery} aria-label={p.deliveryInfo}>
              <h2 data-plain>{p.deliveryInfo}</h2>
              <ul>
                {terms?.status === "not_available" ? (
                  <li className={styles.stockWarn}><TruckIcon size={20} aria-hidden="true" /><span>{d.notDelivered}</span></li>
                ) : arrival ? (
                  <li><TruckIcon size={20} aria-hidden="true" /><span>{arrival}</span></li>
                ) : terms?.configured ? (
                  <li><TruckIcon size={20} aria-hidden="true" /><span>{p.choosePlace}</span></li>
                ) : null}
                {fee ? <li><PackageIcon size={20} aria-hidden="true" /><span>{p.fee}: <strong>{fee}</strong></span></li> : null}
                {freeDelivery ? <li><BadgeCheckIcon size={20} aria-hidden="true" /><span>{freeDelivery}</span></li> : null}
              </ul>
            </section>
          ) : null}
          {product.variants.length > 1 ? (
            <fieldset className={styles.variants}>
              <legend>{t.choose}: <strong>{variant ? product.variants.find((v) => v.sku === variant.sku)?.attributes.filter((a) => distinguishing.has(a.key)).map((a) => valueText(a, locale)).join(" · ") || variant.sku : ""}</strong></legend>
              <ul>
                {product.variants.map((v) => {
                  const own = v.attributes.filter((a) => distinguishing.has(a.key));
                  const swatch = own.map(attributeSwatch).find(Boolean);
                  const photo = product.images.find((i) => i.variant_sku === v.sku);
                  return (
                    <li key={v.sku}>
                      <button
                        type="button"
                        aria-pressed={v.sku === variant?.sku}
                        onClick={() => {
                          setSku(v.sku);
                          setIndex(0);
                          setAdded(null);
                        }}
                      >
                        {photo ? (
                                <img src={imageSrc(photo.image_id, "thumb")} alt="" className={styles.variantPhoto} loading="lazy" decoding="async" />
                        ) : swatch ? <span className={styles.swatch} style={{ background: swatch }} aria-hidden="true" /> : null}
                        {own.map((a) => valueText(a, locale)).join(" · ") || v.sku}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ) : null}
          <Link href={typeHref} className={styles.explore}>
            <span>
              {p.explore} <strong>{typeName}</strong>
            </span>
            <Sep size={18} aria-hidden="true" />
          </Link>
        </div>

        <aside className={styles.buy}>
          {/* Noon's seller row: logo, "Sold by", the name, and the whole row leads to the seller's page; the logo slot shows the shop mark until a public logo exists */}
          {(() => {
            const body = (
              <>
                <span className={styles.sellerIcon}>
                  {sellerLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a private-bucket image proxied by the app route; the shop never uses next/image for media
                    <img src={sellerLogo} alt="" width={56} height={56} loading="lazy" decoding="async" />
                  ) : (
                    <StorefrontIcon size={26} aria-hidden="true" />
                  )}
                </span>
                <p>
                  {p.soldBy} <strong>{product.seller_name}</strong>
                  {product.seller_official ? <OfficialBadge locale={locale} /> : null}
                </p>
                {sellerHref ? <Sep size={20} aria-hidden="true" /> : null}
              </>
            );
            return sellerHref ? (
              <Link href={sellerHref} className={`${styles.card} ${styles.seller}`} aria-label={`${p.soldBy} ${product.seller_name}`}>{body}</Link>
            ) : (
              <div className={`${styles.card} ${styles.seller}`}>{body}</div>
            );
          })()}

          <div className={`${styles.card} ${styles.knowCard}`}>
            <div className={styles.know}>
              <h2 data-plain>
                <em>{p.know}</em> {p.knowRest}
              </h2>
              <p className={styles.meta}>{p.knowSub}</p>
            </div>
            <ul className={styles.covers}>
              {row("returns", RefreshIcon, returnsLabel, <p>{product.non_returnable ? RETURNABILITY_COPY[locale].notice : p.returnsHow}</p>)}
              {warrantyMonths !== null ? (
                <li className={styles.fact}>
                  <ShieldIcon size={20} aria-hidden="true" />
                  <span>{warrantyText(warrantyMonths, locale)}</span>
                </li>
              ) : null}
              {terms?.pickup_available
                ? row(
                    "pickup",
                    StorefrontIcon,
                    p.pickup,
                    <>
                      {terms.pickup_address ? (
                        <>
                          <strong>{p.address}</strong>
                          <address>{terms.pickup_address}</address>
                        </>
                      ) : terms.pickup_address === null ? (
                        <p>{p.noAddress}</p>
                      ) : null}
                      <p className={styles.meta}>{terms.pickup_instructions || d.pickup}</p>
                    </>,
                  )
                : null}
              {product.seller_official ? (
                <li className={styles.fact}>
                  <BadgeCheckIcon size={20} aria-hidden="true" />
                  <span>{p.official}</span>
                </li>
              ) : null}
            </ul>
            {variant && !variant.purchasable && !canOrder ? <p className={styles.stockWarn}>{t.outOfStock}</p> : null}
            {variant && canOrder ? (
              <div className={styles.actions} ref={actions}>
                {buyControl(variant)}
                {added === "cart_full" ? <p className={styles.note} role="status">{c.cartFull}</p> : null}
              </div>
            ) : null}
          </div>
        </aside>

      </div>

      {/* the tab bar sticks only while its own sections are in view, so it leaves once the ratings are passed */}
      <div className={styles.tabbed}>
      <nav className={styles.tabs} aria-label={p.tabs}>
        <a href="#pdp-overview" aria-current={tab === "overview" ? "true" : undefined}>{p.overview}</a>
        <a href="#pdp-reviews" aria-current={tab === "reviews" ? "true" : undefined}>{p.ratingsTab}</a>
      </nav>

      <div className={styles.sections}>
        <section id="pdp-overview" className={`${styles.column} ${styles.box}`}>
          <h2>{p.overview}</h2>
          <p className={description ? styles.description : styles.meta}>{description || p.noDescription}</p>
          <h3 className={styles.subhead}>{p.specsTab}</h3>
          <dl id="pdp-spec-rows" className={styles.specs} aria-label={t.specs}>
            {rows.map((r) => (
              <div key={r.key}>
                <dt>{r.name}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
          {pdfUrl ? (
            <section id="pdp-files" className={styles.column}>
              <h2>{p.files}</h2>
              <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className={styles.description}>
                {p.openPdf}
              </a>
            </section>
          ) : null}
          <ReviewsSection id="pdp-reviews" className={`${styles.column} ${styles.box}`} reviews={reviews} locale={locale} />
      </div>
      </div>

      <div className={styles.sections}>
          {([["pdp-related", p.related, typeHref, related], ["pdp-also", p.also, "/market", also]] as const).map(([id, heading, href, items]) => (
            <Shelf key={id} id={id} title={heading} more={{ href, label: locale === "ar" ? "عرض الكل" : "View all" }} locale={locale} dir={locale === "ar" ? "rtl" : "ltr"} items={items.map((item) => ({ key: item.slug, node: <ProductCard item={item} locale={locale} /> }))} />
          ))}
      </div>

      {scrolledPast && variant && canOrder ? (
        <div className={styles.stickyBar}>
          <Price value={Number(variant.price_egp)} locale={locale} />
          {buyControl(variant)}
        </div>
      ) : null}
    </div>
  );
}
