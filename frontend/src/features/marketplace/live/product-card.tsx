"use client";

import Link from "next/link";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { BadgeCheckFilledIcon, PackageIcon, TruckIcon } from "@/components/ui/icons";
import type { Locale } from "../marketplace-types";
import { CartAddButton } from "./cart-add-button";
import { estimateText } from "./delivery-model";
import { useMarketplaceImageSrc, useMarketplaceImageSrcSet } from "./image-urls";
import { fmtEgp, fmtNum, liveCopy } from "./live-copy";
import { deliveryCopy } from "./live-delivery-copy";
import { labelOf } from "./live-format";
import type { BuyerPlace, PublicCard } from "./public-contract";
import cart from "../marketplace.module.css";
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

/**
 * Amazon-sized product card (browse-only): image, showroom (with the official-store mark), name, price, free-shipping
 * mark, the delivery estimate and «Only N left» from 3 units or fewer. No «in stock» label (a product with no units is
 * withdrawn from the catalog), no «sold by» sentence, no rating (ratings come later). Everything shown is database output.
 */
export function ProductCard({ item, locale, place, compact = false }: { item: PublicCard; locale: Locale; place?: BuyerPlace | null; /** the home rails: same details, dressed like the offers cards (framed photo, bold name, red price) */ compact?: boolean }) {
  const t = liveCopy[locale];
  const d = deliveryCopy[locale];
  const title = labelOf(item, locale);
  const href = `/market/products/${item.slug}${placeQuery(place)}`;
  const imageSrc = useMarketplaceImageSrc();
  const imageSrcSet = useMarketplaceImageSrcSet();
  const eta = estimateText(item.delivery, locale);
  const notDelivered = item.delivery?.status === "not_available";
  return (
    <article className={compact ? `${styles.card} ${styles.compact}` : styles.card} data-product-type={item.product_type_key}>
      <div className={styles.mediaBox}>
      <Link href={href} className={styles.media} aria-label={title}>
        {item.image_id ? (
          // eslint-disable-next-line @next/next/no-img-element -- media Worker / no-store proxy; next/image would re-cache it
          <img src={imageSrc(item.image_id, "card")} srcSet={imageSrcSet(item.image_id)} sizes="(max-width: 767px) 50vw, 240px" alt="" loading="lazy" decoding="async" className={styles.image} />
        ) : (
          <span className={styles.placeholder} aria-hidden="true">
            <PackageIcon size={40} />
          </span>
        )}
      </Link>
      {compact && isMarketplaceOrderingEnabled() ? (
        <div className={styles.quickAdd}>
          <CartAddButton slug={item.slug} sku={item.cart_sku} inStock={item.in_stock} sellerSlug={item.seller_slug} className={styles.quick} doneClassName={styles.quickDone} quick />
        </div>
      ) : null}
      </div>
      <div className={styles.body}>
        <p className={styles.sellerLine}>
          {item.seller_slug ? <Link href={`/market/sellers/${item.seller_slug}`}>{item.seller_name}</Link> : <span>{item.seller_name}</span>}
          {item.seller_official ? <OfficialBadge locale={locale} /> : null}
        </p>
        <h3 className={styles.title}>
          <Link href={href}>{title}</Link>
        </h3>
        <p className={styles.meta}>
          {labelOf({ name_ar: item.product_type_name_ar, name_en: item.product_type_name_en }, locale)}
          {item.variant_count > 1 ? ` · ${t.variants(fmtNum(item.variant_count, locale))}` : ""}
        </p>
        {item.colors?.length ? (
          <ul className={cart.dots} aria-hidden="true">
            {item.colors.slice(0, 8).map((hex) => (
              <li key={hex} className={cart.dot} style={{ background: hex }} />
            ))}
          </ul>
        ) : null}
        {item.from_price_egp !== null ? (
          <p className={styles.price}>
            {item.variant_count > 1 ? <span className={styles.from}>{t.from}</span> : null}
            <strong>{fmtEgp(Number(item.from_price_egp), locale)}</strong>
          </p>
        ) : null}
        {item.free_shipping ? (
          <span className={styles.freeBadge}>
            <TruckIcon size={14} aria-hidden="true" />
            {d.freeShipping}
          </span>
        ) : null}
        {eta ? (
          <p className={styles.estimate}>
            <TruckIcon size={14} aria-hidden="true" />
            {eta}
          </p>
        ) : null}
        {notDelivered ? <p className={styles.pickup}>{d.notDelivered}</p> : null}
        {item.delivery?.pickup_available ? <p className={styles.pickup}>{d.pickup}</p> : null}
        {item.stock_left ? <p className={styles.lowStock}>{d.onlyLeft(fmtNum(item.stock_left, locale))}</p> : null}
        {!compact && isMarketplaceOrderingEnabled() ? (
          <div className={styles.cardAction}>
            <CartAddButton slug={item.slug} sku={item.cart_sku} inStock={item.in_stock} sellerSlug={item.seller_slug} className={cart.cardCart} doneClassName={cart.cardCartDone} />
          </div>
        ) : null}
      </div>
    </article>
  );
}
