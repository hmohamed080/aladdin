"use client";

import Link from "next/link";
import type { Locale } from "../marketplace-types";
import { useMarketplaceImageSrc } from "./image-urls";
import { fmtEgp } from "./live-copy";
import { labelOf } from "./live-format";
import type { PublicCard } from "./public-contract";
import styles from "./pdp.module.css";

/** A narrow column of other published products under the product: photo, name and price. */
export function RelatedColumn({ id, title, href, items, locale }: { id: string; title: string; href: string; items: PublicCard[]; locale: Locale }) {
  const imageSrc = useMarketplaceImageSrc();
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
            <Link href={`/market/products/${item.slug}`}>
              {item.image_id ? (
                // eslint-disable-next-line @next/next/no-img-element -- no-store proxy
                <img src={imageSrc(item.image_id, "thumb")} alt="" loading="lazy" decoding="async" />
              ) : (
                <span />
              )}
              <strong>{labelOf(item, locale)}</strong>
              {item.from_price_egp !== null ? <em>{fmtEgp(Number(item.from_price_egp), locale)}</em> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
