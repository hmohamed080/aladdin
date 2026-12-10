"use client";

import { productPagePath } from "@/lib/marketplace/product-link";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Locale } from "../marketplace-types";
import { catchEarlyFailure } from "./early-image-failure";
import { useMarketplaceImageSrc } from "./image-urls";
import { fmtEgp } from "./live-copy";
import { labelOf } from "./live-format";
import type { PublicCard } from "./public-contract";
import styles from "./pdp.module.css";

/** The card's photo; the brand mark when there is none or it does not load. */
function Thumb({ imageId }: { imageId: string | null }) {
  const imageSrc = useMarketplaceImageSrc();
  const [broken, setBroken] = useState(false);
  if (!imageId || broken) {
    return (
      <span>
        <Image src="/landing-brand/mark-navy.png" alt="" width={72} height={72} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- no-store proxy
  return <img ref={(el) => catchEarlyFailure(el, () => setBroken(true))} src={imageSrc(imageId, "thumb")} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />;
}

/** A shelf of other published products under the product: photo, name and price. */
export function RelatedColumn({ id, title, href, items, locale }: { id: string; title: string; href: string; items: PublicCard[]; locale: Locale }) {
  if (!items.length) return null;
  return (
    <section id={id} className={styles.column}>
      <div className={styles.columnHead}>
        <h2>{title}</h2>
        <Link href={href}>{locale === "ar" ? "عرض الكل" : "View all"}</Link>
      </div>
      <ul className={styles.cards}>
        {items.map((item) => (
          <li key={item.slug}>
            <Link href={productPagePath(item.slug, item.product_type_key)}>
              <Thumb imageId={item.image_id} />
              <strong>{labelOf(item, locale)}</strong>
              {item.from_price_egp !== null ? <em>{fmtEgp(Number(item.from_price_egp), locale)}</em> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
