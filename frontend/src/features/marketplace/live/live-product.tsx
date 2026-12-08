"use client";

import { RecentlyViewedTracker } from "../home/recently-viewed";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProductGallery } from "./product-gallery";
import { RelatedColumn } from "./related-column";
import { ChevronLeftIcon, ChevronRightIcon, ShoppingBagIcon, StorefrontIcon, TruckIcon, PackageIcon, BadgeCheckIcon, RefreshIcon } from "@/components/ui/icons";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { useI18n } from "@/lib/i18n/context";
import { DeliveryBlock } from "./delivery-block";
import { RETURNABILITY_COPY } from "@/features/marketplace/returns/copy";
import { deliveryCopy } from "./live-delivery-copy";
import { OfficialBadge } from "./product-card";
import { useIsOwnShowroom } from "./viewer-context";
import { liveCartCopy } from "./live-cart-copy";
import { useLiveCart } from "./live-cart-store";
import { CART_MAX_QTY, type BuyerPlace, type DeliveryTerms, type PublicCard, type PublicProduct } from "./public-contract";
import { fmtEgp, fmtNum, liveCopy } from "./live-copy";
import type { Locale } from "../marketplace-types";
import { attributeSwatch, attributeText as valueText, labelOf as label } from "./live-format";
import styles from "./pdp.module.css";
import { VideoPlayer } from "@/features/video/video-player";
import type { VideoPlayback } from "@/server/video/playback";

const copy = {
  ar: { allSpecs: "عرض كل المواصفات", lessSpecs: "عرض أقل", explore: "استكشف المزيد من", know: "اعرف قبل أن تشتري", knowSub: "ما يخص هذا المنتج", video: "فيديو المنتج", playVideo: (v: string) => `تشغيل ${v}`, videoUnavailable: "تعذّر تشغيل الفيديو", files: "ملفات المنتج", openPdf: "افتح ملف PDF للمنتج", home: "الرئيسية", buyNow: "اشتري الآن", soldBy: "البائع", details: "وصف المنتج", specsTab: "المواصفات", related: "منتجات ذات صلة", also: "قد يعجبك أيضًا", noDescription: "لم يضف المعرض وصفًا لهذا المنتج بعد.", quantity: "الكمية", less: "تقليل الكمية", more: "زيادة الكمية", inStock: "متوفر", fromSeller: "المزيد من هذا المعرض", type: "النوع", category: "القسم", currency: "ج.م", freeShip: "شحن مجاني", freeFrom: (v: string) => `شحن مجاني للطلبات من ${v}`, delivery: "توصيل من المعرض", pickup: "استلام من المعرض", official: "متجر رسمي موثّق", madeToOrder: "مصنوع حسب الطلب" },
  en: { allSpecs: "Show all specifications", lessSpecs: "Show fewer", explore: "Explore more in", know: "Know before you buy", knowSub: "What applies to this item", video: "Product video", playVideo: (v: string) => `Play ${v}`, videoUnavailable: "The video could not be played", files: "Product files", openPdf: "Open the product PDF", home: "Home", buyNow: "Buy now", soldBy: "Sold by", details: "Product description", specsTab: "Specifications", related: "Related products", also: "You may also like", noDescription: "The showroom has not added a description yet.", quantity: "Quantity", less: "Decrease quantity", more: "Increase quantity", inStock: "In stock", fromSeller: "View more from this seller", type: "Type", category: "Category", currency: "EGP", freeShip: "Free shipping", freeFrom: (v: string) => `Free shipping on orders from ${v}`, delivery: "Delivered by the showroom", pickup: "Pickup from the showroom", official: "Verified official store", madeToOrder: "Made to order" },
} as const;

/** Specification rows shown before "show all", so delivery stays close to the price. */
const SPEC_PREVIEW = 5;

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
 * Live product page, in Noon's order of information: gallery (approved images only) · brand, name, price, key facts,
 * choices, description and specifications · showroom and buy box, with delivery under the gallery; then video, files and
 * other products.
 * Every offer and benefit shown comes from the product or its delivery terms; there are no ratings, warranties,
 * instalments or bank offers to show.
 */
export function LiveProduct({ product, terms = null, place = null, similar = [], pdfUrl = null, video = null }: { product: PublicProduct; terms?: DeliveryTerms | null; place?: BuyerPlace | null; similar?: PublicCard[]; pdfUrl?: string | null; video?: VideoPlayback | null }) {
  const { locale, t: tr } = useI18n();
  const t = liveCopy[locale];
  const d = deliveryCopy[locale];
  const Sep = locale === "ar" ? ChevronLeftIcon : ChevronRightIcon;
  const c = liveCartCopy[locale];
  const cart = useLiveCart();
  // a showroom's own people cannot buy from it: no add-to-cart on its products (the database refuses it too)
  const ownShowroom = useIsOwnShowroom(product.seller_slug);
  const [added, setAdded] = useState<"added" | "cart_full" | null>(null);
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

  const router = useRouter();
  const p = copy[locale];
  const price = variant ? Number(variant.price_egp) : null;
  const canOrder = Boolean(variant) && isMarketplaceOrderingEnabled() && !ownShowroom;
  const sellerHref = product.seller_slug ? `/market/sellers/${product.seller_slug}` : null;
  const specs = [...product.attributes, ...(variant?.attributes ?? [])];
  // measurements stay in the table: a bare number on a chip says nothing
  const chips = specs.filter((a) => a.data_type !== "measurement" && a.value !== false).slice(0, 3);
  const [quantity, setQuantity] = useState(1);
  const [allSpecs, setAllSpecs] = useState(false);
  const maxQuantity = variant?.stock_left || CART_MAX_QTY;
  const qty = Math.min(quantity, maxQuantity);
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
  const offers = [
    product.ships_free || terms?.product_free ? p.freeShip : null,
    terms && terms.free_min_egp !== null ? p.freeFrom(fmtEgp(Number(terms.free_min_egp), locale)) : null,
  ].filter((o): o is string => Boolean(o));
  const benefits = [
    terms?.configured && terms.status !== "not_available" ? { icon: TruckIcon, text: p.delivery } : null,
    terms?.pickup_available ? { icon: StorefrontIcon, text: p.pickup } : null,
    product.seller_official ? { icon: BadgeCheckIcon, text: p.official } : null,
    product.non_returnable ? { icon: RefreshIcon, text: RETURNABILITY_COPY[locale].notice } : null,
  ].filter((b) => b !== null);

  const typeHref = `/market?category=${product.category_key}&type=${product.product_type_key}`;

  const addToCart = () => {
    if (variant) setAdded(cart.add(product.slug, variant.sku, qty));
  };
  // "Buy now" is the cart's own checkout: put the item there once and go.
  const buyNow = () => {
    if (!variant) return;
    if (!cart.has(product.slug, variant.sku)) {
      const result = cart.add(product.slug, variant.sku, qty);
      if (result === "cart_full") {
        setAdded(result);
        return;
      }
    }
    router.push("/market/cart");
  };
  const addLabel = variant ? (variant.purchasable ? (cart.has(product.slug, variant.sku) ? c.inCart : c.addToCart) : t.outOfStock) : "";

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
        <Link href={`/market?category=${product.category_key}`}>{categoryName}</Link>
        <Sep size={14} aria-hidden="true" />
        <Link href={typeHref} aria-current="true">{typeName}</Link>
      </nav>

      <div className={styles.grid}>
        <div className={styles.galleryCell}>
          <ProductGallery images={images} index={index} onSelect={setIndex} title={title} />
        </div>

        <div className={styles.info}>
          <Link href={product.brand ? `/market?q=${encodeURIComponent(product.brand)}` : typeHref} className={styles.brandLink}>
            {product.brand || typeName}
            <Sep size={16} aria-hidden="true" />
          </Link>
          <h1 className={styles.title} data-plain>{title}</h1>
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
          {product.variants.length > 1 ? (
            <fieldset className={styles.variants}>
              <legend>{t.choose}</legend>
              <ul>
                {product.variants.map((v) => {
                  const own = v.attributes.filter((a) => distinguishing.has(a.key));
                  const swatch = own.map(attributeSwatch).find(Boolean);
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
                        {swatch ? <span className={styles.swatch} style={{ background: swatch }} aria-hidden="true" /> : null}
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
          <section id="pdp-description" className={styles.about}>
            <h2>{p.details}</h2>
            <p className={description ? styles.description : styles.meta}>{description || p.noDescription}</p>
          </section>
          <section id="pdp-specs" className={styles.about}>
            <h2>{p.specsTab}</h2>
            <dl id="pdp-spec-rows" className={styles.specs} aria-label={t.specs}>
              {rows.map((r, i) => (
                <div key={r.key} hidden={!allSpecs && i >= SPEC_PREVIEW}>
                  <dt>{r.name}</dt>
                  <dd>{r.value}</dd>
                </div>
              ))}
            </dl>
            {rows.length > SPEC_PREVIEW ? (
              <button type="button" className={styles.specsToggle} aria-expanded={allSpecs} aria-controls="pdp-spec-rows" onClick={() => setAllSpecs((v) => !v)}>
                {allSpecs ? p.lessSpecs : p.allSpecs}
              </button>
            ) : null}
          </section>
        </div>

        {/* under the picture on wide screens, after the information on phones (grid areas) */}
        {offers.length || terms ? (
          <div className={styles.shipping}>
            {offers.length ? (
              <ul className={styles.offers}>
                {offers.map((offer) => (
                  <li key={offer}>
                    <TruckIcon size={20} aria-hidden="true" />
                    <strong>{offer}</strong>
                  </li>
                ))}
              </ul>
            ) : null}
            {terms ? (
              <div className={styles.delivery}>
                <DeliveryBlock locale={locale} terms={terms} place={place} unitPrice={price} />
              </div>
            ) : null}
          </div>
        ) : null}

        <aside className={styles.buy}>
          <div className={styles.card}>
            <div className={styles.seller}>
              <span className={styles.sellerIcon}>
                <StorefrontIcon size={22} aria-hidden="true" />
              </span>
              <dl>
                <dt>{p.soldBy}</dt>
                <dd>
                  {sellerHref ? <Link href={sellerHref}>{product.seller_name}</Link> : <span>{product.seller_name}</span>}
                  {product.seller_official ? <OfficialBadge locale={locale} href={sellerHref ?? undefined} /> : null}
                </dd>
              </dl>
            </div>
            {sellerHref ? (
              <Link href={sellerHref} className={styles.sellerMore}>
                {p.fromSeller}
                <Sep size={16} aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          {benefits.length || (variant && (canOrder || !variant.purchasable)) ? (
            <div className={styles.card}>
              {benefits.length ? (
                <>
                  <div className={styles.know}>
                    <h2 data-plain>{p.know}</h2>
                    <p className={styles.meta}>{p.knowSub}</p>
                  </div>
                  <ul className={styles.benefits}>
                    {benefits.map(({ icon: Glyph, text }) => (
                      <li key={text}>
                        <Glyph size={20} aria-hidden="true" />
                        {text}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {variant && !variant.purchasable && !canOrder ? <p className={styles.stockWarn}>{t.outOfStock}</p> : null}
            {variant && canOrder ? (
              <div className={styles.actions} ref={actions}>
                {variant.purchasable ? (
                  <div className={styles.quantity}>
                    <span id="pdp-quantity">{p.quantity}</span>
                    <div className={styles.stepper} role="group" aria-labelledby="pdp-quantity">
                      <button type="button" aria-label={p.less} disabled={qty <= 1} onClick={() => setQuantity(qty - 1)}>−</button>
                      <output>{fmtNum(qty, locale)}</output>
                      <button type="button" aria-label={p.more} disabled={qty >= maxQuantity} onClick={() => setQuantity(qty + 1)}>+</button>
                    </div>
                    <span className={styles.inStock}>{p.inStock}</span>
                  </div>
                ) : null}
                <button type="button" className={styles.primary} disabled={!variant.purchasable} onClick={addToCart}>
                  <ShoppingBagIcon size={20} aria-hidden="true" />
                  {addLabel}
                </button>
                {variant.purchasable ? (
                  <button type="button" className={styles.secondary} onClick={buyNow}>{p.buyNow}</button>
                ) : null}
                {added === "cart_full" ? <p className={styles.note} role="status">{c.cartFull}</p> : null}
                {added === "added" && cart.has(product.slug, variant.sku) ? (
                  <p className={styles.note} role="status">
                    {c.addedToCart} · <Link href="/market/cart">{c.viewCart}</Link>
                  </p>
                ) : null}
              </div>
            ) : null}
            </div>
          ) : null}
        </aside>
      </div>

      <div className={styles.sections}>
        {video ? (
          <section id="pdp-video" className={styles.column}>
            <h2>{p.video}</h2>
            <div className={`${styles.video} relative w-full overflow-hidden rounded-md bg-black aspect-video`} data-testid="product-video">
              <VideoPlayer fill source={video} title={video.title} width={video.width} height={video.height}
                labels={{ play: p.playVideo(video.title), unavailable: p.videoUnavailable }} />
            </div>
          </section>
        ) : null}
        {pdfUrl ? (
          <section id="pdp-files" className={styles.column}>
            <h2>{p.files}</h2>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className={styles.description}>
              {p.openPdf}
            </a>
          </section>
        ) : null}
        <RelatedColumn id="pdp-related" title={p.related} href={typeHref} items={related} locale={locale} />
        <RelatedColumn id="pdp-also" title={p.also} href={`/market?category=${product.category_key}`} items={also} locale={locale} />
      </div>

      {scrolledPast && variant && canOrder ? (
        <div className={styles.stickyBar}>
          <Price value={Number(variant.price_egp)} locale={locale} />
          <button type="button" className={styles.primary} disabled={!variant.purchasable} onClick={addToCart}>{addLabel}</button>
        </div>
      ) : null}
    </div>
  );
}
