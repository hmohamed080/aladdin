"use client";

import { HeartIcon, PackageIcon } from "@phosphor-icons/react";
import Image from "next/image";
import { isSiteMediaSrc } from "@/lib/site-content/image-directories";
import Link from "next/link";
import { useState } from "react";
import { useCardOpening } from "../live/card-opening";
import { useMarketplaceImageSrc } from "../live/image-urls";
import { fmtEgp, fmtNum } from "../live/live-copy";
import { PriceParts } from "../live/product-card";
import type { Locale } from "../marketplace-types";
import { label, type HomeCard } from "./home-types";
import styles from "./marketplace-home.module.css";

/** The home's compact product card: photo, discount mark, name and price. Details and ordering live on the product page. */
export function HomeProductCard({ card, locale, wishlist = false }: { card: HomeCard; locale: Locale; wishlist?: boolean }) {
  const imageSrc = useMarketplaceImageSrc();
  // No wishlist backend exists: the heart is a sample control of the local demo and forgets on reload.
  const [saved, setSaved] = useState(false);
  const title = label(card.title, locale);
  // the name link already stretches over the whole card (CSS), so only the spinner is added here
  const { probe, overlay } = useCardOpening(locale);
  // "Name, finish" reads as two lines.
  const [name, ...finish] = title.split(/[,،]\s*/);
  return (
    <article className={styles.card} data-card>
      {overlay}
      <div className={styles.cardMedia}>
        {card.src ? (
          <Image src={card.src} alt="" fill sizes="(max-width: 767px) 60vw, 360px" unoptimized={isSiteMediaSrc(card.src)} />
        ) : card.imageId ? (
          // eslint-disable-next-line @next/next/no-img-element -- media Worker / no-store proxy; next/image would re-cache it
          <img src={imageSrc(card.imageId, "card")} alt="" loading="lazy" decoding="async" />
        ) : (
          <PackageIcon size={40} />
        )}
        {wishlist ? (
          <button type="button" className={styles.heart} aria-pressed={saved} aria-label={`${locale === "ar" ? "حفظ" : "Save"} ${title}`} onClick={() => setSaved((v) => !v)}>
            <HeartIcon size={20} weight={saved ? "fill" : "regular"} aria-hidden="true" />
          </button>
        ) : null}
        {card.discountPct ? <span className={styles.discount}><bdi dir="ltr">-{fmtNum(card.discountPct, locale)}%</bdi></span> : null}
      </div>
      <div className={styles.cardBody}>
        <h3><Link href={card.href}>{name}{finish.length > 0 ? <span>{finish.join(", ")}</span> : null}{probe}</Link></h3>
        {card.oldPriceEgp ? <del>{fmtEgp(card.oldPriceEgp, locale)}</del> : null}
        {card.priceEgp !== null ? (
          <p className={styles.price}>
            <PriceParts value={card.priceEgp} locale={locale} />
            {card.unit ? <span> / {label(card.unit, locale)}</span> : null}
          </p>
        ) : null}
      </div>
    </article>
  );
}
