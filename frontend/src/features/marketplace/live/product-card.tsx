"use client";

import { productPagePath } from "@/lib/marketplace/product-link";
import Link from "next/link";
import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { BadgeCheckFilledIcon, ChevronLeftIcon, ChevronRightIcon, PackageIcon, StarIcon, TruckIcon } from "@/components/ui/icons";
import type { Locale } from "../marketplace-types";
import { useCardOpening } from "./card-opening";
import { CartAddButton } from "./cart-add-button";
import { estimateText } from "./delivery-model";
import { useMarketplaceImageSrc, useMarketplaceImageSrcSet } from "./image-urls";
import { WishlistButton } from "./wishlist-button";
import { fmtNum, liveCopy } from "./live-copy";
import { deliveryCopy } from "./live-delivery-copy";
import { labelOf } from "./live-format";
import { RatingChip, compactCount } from "./rating";
import { ratingCopy } from "./rating-copy";
import type { BuyerPlace, PublicCard } from "./public-contract";
import styles from "../marketplace-v2.module.css";

/** `?gov=&area=` of the buyer's place, carried to the product page so its delivery block opens on the same place. */
export function placeQuery(place: BuyerPlace | null | undefined): string {
  if (!place) return "";
  const sp = new URLSearchParams({ gov: place.gov });
  if (place.area) sp.set("area", place.area);
  return `?${sp.toString()}`;
}

/** The blue «Official Store» mark of a business-verified showroom (the existing business-verification state). */
export function OfficialBadge({ locale, href }: { locale: Locale; href?: string }) {
  const label = deliveryCopy[locale].officialStore;
  const inner = (
    <>
      <BadgeCheckFilledIcon size={14} className={styles.officialIcon} aria-hidden="true" />
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={styles.official}>
      {inner}
    </Link>
  ) : (
    <span className={styles.official}>{inner}</span>
  );
}

/** A card's price: the currency small beside a large amount. */
export function PriceParts({ value, locale }: { value: number; locale: Locale }) {
  const currency = <small>{locale === "ar" ? "ج.م" : "EGP"}</small>;
  const amount = <strong>{fmtNum(value, locale)}</strong>;
  return locale === "ar" ? <>{amount} {currency}</> : <>{currency} {amount}</>;
}

/** How long each photo stays while the pointer rests on a card. */
const FLIP_MS = 1200;

/**
 * The photo of a card. With several photos (`image_ids`) it flips through them while a mouse pointer is over the card
 * (automatic, a fade) and has Noon-style grey arrows and dots to pick one by hand; leaving the card shows the cover again.
 * The other photos load on the first hover, never with the grid.
 */
function CardMedia({ item, locale, href, title, probe }: { item: PublicCard; locale: Locale; href: string; title: string; probe: ReactNode }) {
  const t = liveCopy[locale];
  const imageSrc = useMarketplaceImageSrc();
  const imageSrcSet = useMarketplaceImageSrcSet();
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const all = item.image_ids && item.image_ids.length > 0 ? item.image_ids : item.image_id ? [item.image_id] : [];
  const ids = all.filter((id, i) => i === 0 || !broken.has(id));
  const several = ids.length > 1;
  const [index, setIndex] = useState(0);
  const [warm, setWarm] = useState(false);
  const [hover, setHover] = useState(false);
  const [byHand, setByHand] = useState(false);
  const current = Math.min(index, ids.length - 1);

  useEffect(() => {
    if (!hover || byHand || !several || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % ids.length), FLIP_MS);
    return () => window.clearInterval(timer);
  }, [hover, byHand, several, ids.length]);

  const enter = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    setWarm(true);
    setHover(true);
  };
  const leave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    setHover(false);
    setByHand(false);
    setIndex(0);
  };
  const step = (by: number) => {
    setWarm(true);
    setByHand(true);
    setIndex((current + by + ids.length) % ids.length);
  };
  const rtl = locale === "ar";

  return (
    <div className={styles.flip} onPointerEnter={several ? enter : undefined} onPointerLeave={several ? leave : undefined}>
      <Link href={href} className={styles.media} aria-label={title}>
        {ids.length > 0 ? (
          ids.map((id, i) =>
            i === 0 || warm ? (
              // eslint-disable-next-line @next/next/no-img-element -- media Worker / no-store proxy; next/image would re-cache it
              <img
                key={id}
                src={imageSrc(id, "card")}
                srcSet={imageSrcSet(id)}
                sizes="(max-width: 767px) 60vw, 384px"
                alt=""
                loading="lazy"
                decoding="async"
                className={several ? `${styles.image} ${styles.flipImage} ${i === current ? styles.flipOn : ""}` : styles.image}
                onError={i === 0 ? undefined : () => setBroken((prev) => new Set(prev).add(id))}
              />
            ) : null,
          )
        ) : (
          <span className={styles.placeholder} aria-hidden="true">
            <PackageIcon size={40} />
          </span>
        )}
        {probe}
      </Link>
      {several ? (
        <>
          <button type="button" className={`${styles.flipArrow} ${styles.flipPrev}`} aria-label={t.prev} title={t.prev} onClick={() => step(-1)}>
            {rtl ? <ChevronRightIcon size={20} aria-hidden="true" /> : <ChevronLeftIcon size={20} aria-hidden="true" />}
          </button>
          <button type="button" className={`${styles.flipArrow} ${styles.flipNext}`} aria-label={t.next} title={t.next} onClick={() => step(1)}>
            {rtl ? <ChevronLeftIcon size={20} aria-hidden="true" /> : <ChevronRightIcon size={20} aria-hidden="true" />}
          </button>
          <span className={styles.flipDots} aria-hidden="true">
            {ids.map((id, i) => (
              <i key={id} data-on={i === current ? "true" : undefined} />
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
}

/**
 * The one product card of the Marketplace (rails, shelves, search, showroom page): tall photo with the official-store and
 * free-delivery marks and the quick add on it, then name, rating, price, type and ONE status line («only N left», else
 * not delivered, else the estimate, else pickup), so every card in a row has the same height. The product page has the
 * rest. Everything shown is database output.
 */
export function ProductCard({ item, locale, place }: { item: PublicCard; locale: Locale; place?: BuyerPlace | null }) {
  const t = liveCopy[locale];
  const d = deliveryCopy[locale];
  const title = labelOf(item, locale);
  const href = `${productPagePath(item.slug, item.product_type_key)}${placeQuery(place)}`;
  const eta = estimateText(item.delivery, locale);
  const notDelivered = item.delivery?.status === "not_available";
  const { link: openingLink, ...opening } = useCardOpening(locale);
  return (
    <article className={`${styles.card} ${opening.className}`} data-product-type={item.product_type_key} onClick={opening.onClick}>
      {opening.overlay}
      <div className={styles.mediaBox}>
        <CardMedia item={item} locale={locale} href={href} title={title} probe={opening.probe} />
        <WishlistButton slug={item.slug} title={title} locale={locale} />
        {item.seller_official || item.free_shipping ? (
          <span className={styles.officialTag}>
            {item.seller_official ? <OfficialBadge locale={locale} /> : null}
            {item.free_shipping ? (
              <span className={styles.freeBadge}>
                <TruckIcon size={14} aria-hidden="true" />
                {d.freeShipping}
              </span>
            ) : null}
          </span>
        ) : null}
        {isMarketplaceOrderingEnabled() ? (
          <div className={styles.quickAdd}>
            <CartAddButton slug={item.slug} sku={item.cart_sku} inStock={item.in_stock} sellerSlug={item.seller_slug} className={styles.quick} doneClassName={styles.quickDone} quick />
          </div>
        ) : null}
      </div>
      <div className={styles.body}>
        <h3 className={styles.title}>
          <Link href={href} ref={openingLink}>{title}{opening.probe}</Link>
        </h3>
        {/* an unrated product says so, so the prices stay level across a row */}
        <div className={styles.ratingRow}>
          <RatingChip
            average={item.rating_avg}
            count={item.rating_count}
            locale={locale}
            label={ratingCopy[locale].chipLabel(fmtNum(item.rating_avg ?? 0, locale), compactCount(item.rating_count ?? 0, locale))}
          />
          {!item.rating_count ? (
            <span className={styles.unrated}><StarIcon size={14} aria-hidden="true" />{ratingCopy[locale].none}</span>
          ) : null}
        </div>
        {item.from_price_egp !== null ? (
          <p className={styles.price}>
            {item.variant_count > 1 ? <span className={styles.from}>{t.from}</span> : null}
            <PriceParts value={Number(item.from_price_egp)} locale={locale} />
          </p>
        ) : null}
        <p className={styles.meta}>
          {labelOf({ name_ar: item.product_type_name_ar, name_en: item.product_type_name_en }, locale)}
          {item.variant_count > 1 ? ` · ${t.variants(fmtNum(item.variant_count, locale))}` : ""}
        </p>
        {item.stock_left ? (
          <p className={styles.lowStock}>{d.onlyLeft(fmtNum(item.stock_left, locale))}</p>
        ) : notDelivered ? (
          <p className={styles.pickup}>{d.notDelivered}</p>
        ) : eta ? (
          <p className={styles.estimate}>
            <TruckIcon size={14} aria-hidden="true" />
            {eta}
          </p>
        ) : item.delivery?.pickup_available ? (
          <p className={styles.pickup}>{d.pickup}</p>
        ) : null}
      </div>
    </article>
  );
}
