"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { categoryOrder, landingMarketplaceContent, previewProducts, type CategoryFilter } from "../marketplace/landing-marketplace-content";
import { CategoryIcon } from "../marketplace/landing-marketplace-icons";
import { isMarketplaceDemoEnabled, isMarketplaceOrderingEnabled } from "@/lib/env";
import { CategoryBar } from "../../marketplace/home/category-bar";
import type { HomeCategory } from "../../marketplace/home/home-types";
import { Rail } from "../../marketplace/home/rail";
import { ProductCard } from "../../marketplace/live/product-card";
import type { PublicCard } from "../../marketplace/live/public-contract";
import marketStyles from "../../marketplace/marketplace-v2.module.css";
import type { Locale } from "@/lib/i18n/locales";
import { brandCopy } from "./landing-brand-content";
import { BrandIcon } from "./landing-brand-icons";
import styles from "./landing-brand.module.css";

const MAX_CARDS = 6;

/** Where a sample card leads: the store's filters for that product type (the keys are the database ones). */
const storeHref = (key: CategoryFilter) =>
  key === "all" ? "/market#catalog" : `/market/${key}#${isMarketplaceDemoEnabled() ? "cat-products" : "catalog"}`;

/** Category chips + a horizontally scrolling row of at most six preview products; real products replace both while the Marketplace is open. */
export function LandingBrandMarket({ live = [], categories = [], locale = "ar" }: { live?: PublicCard[]; categories?: HomeCategory[]; locale?: Locale } = {}) {
  const showLive = live.length > 0;
  const t = brandCopy(locale).market;
  const cat = landingMarketplaceContent[locale];
  const [favs, setFavs] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const products = (filter === "all" ? previewProducts.filter((p) => p.featured) : previewProducts.filter((p) => p.type === filter)).slice(0, MAX_CARDS);
  const row = useRef<HTMLUListElement>(null);
  // Scroll by one card; in RTL scrollLeft runs negative, so "next" moves the other way.
  const step = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const card = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 240;
    el.scrollBy({ left: dir * (locale === "ar" ? -1 : 1) * (card + 20), behavior: "smooth" });
  };
  const [prevLabel, nextLabel] = locale === "en" ? ["Previous", "Next"] : ["السابق", "التالي"];
  const nf = new Intl.NumberFormat("en-US");

  return (
    <>
      {showLive ? (
        <>
          {/* the Marketplace's own category strip, row and card */}
          <div className={styles.liveBar}><CategoryBar locale={locale} categories={categories} /></div>
          <div className={styles.liveRail}>
            <Rail label={t.title} prev={prevLabel} next={nextLabel} dir={locale === "ar" ? "rtl" : "ltr"}>
              {/* `embedded` keeps the card readable outside the store's light shell */}
              {live.map((item) => <li key={item.slug} className={marketStyles.embedded}><ProductCard item={item} locale={locale} /></li>)}
            </Rail>
          </div>
        </>
      ) : (
      <>
      <nav className={styles.chips} aria-label={cat.filterLabel}>
        {(["all", ...categoryOrder] as CategoryFilter[]).map((key) => (
          <button key={key} type="button" aria-pressed={filter === key} className={filter === key ? styles.chipOn : undefined} onClick={() => setFilter(key)}>
            <CategoryIcon type={key} /><span>{cat.categories[key]}</span>
          </button>
        ))}
      </nav>
      <div className={styles.carousel}>
      <button type="button" className={styles.arrow} aria-label={prevLabel} onClick={() => step(-1)}><BrandIcon name="chevron" size={18} className={styles.chevPrev} /></button>
      <ul className={styles.cards} ref={row}>
        {products.map((p) => {
          const copy = p.copy[locale];
          const on = !!favs[p.id];
          return (
            <li key={p.id} className={styles.card}>
              <div className={styles.cardImg}>
                <Image src={p.image} alt="" fill sizes="(max-width: 900px) 33vw, 260px" />
                <a href={storeHref(p.type)} className={styles.cardLink} aria-label={copy.title} />
                <button type="button" className={styles.heart} aria-pressed={on} aria-label={copy.title} onClick={() => setFavs({ ...favs, [p.id]: !on })}>
                  <BrandIcon name="heart" size={26} fill={on ? "currentColor" : "none"} />
                </button>
              </div>
              <div className={styles.cardBody}>
                <div><strong><a href={storeHref(p.type)}>{copy.title}</a></strong><span>{nf.format(p.priceEgp)} <small>{t.currency}</small></span></div>
                {isMarketplaceOrderingEnabled() ? <a href={storeHref(p.type)} aria-label={cat.addToCart} className={styles.cartBtn}><BrandIcon name="cart" size={18} /></a> : null}
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.arrow} aria-label={nextLabel} onClick={() => step(1)}><BrandIcon name="chevron" size={18} className={styles.chevNext} /></button>
      </div>
      {products.length === 0 ? <p role="status">{cat.empty}</p> : null}
      </>
      )}
    </>
  );
}
