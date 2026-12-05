"use client";

import { ArrowRightIcon, CaretRightIcon, LightningIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Select } from "@/components/ui/controls";
import { fmtEgp, fmtNum } from "../marketplace/live/live-copy";
import type { Locale } from "../marketplace/marketplace-types";
import { demoProducts, finishParam, type DemoProduct } from "./demo-catalog";
import { demoCategories } from "./demo-content";
import { HomeProductCard } from "./home-card";
import { label, type HomeCategory } from "./home-types";
import { Rail } from "./rail";
import base from "./marketplace-home.module.css";
import styles from "./demo-category-page.module.css";

const copy = {
  ar: { trail: "مسار الصفحة", home: "الرئيسية", upTo: "خصم حتى", shop: "تسوق الآن", offers: "عروض خاطفة", picks: "اختيارات مميزة", discover: "شوف أكتر", filters: "الفلاتر", finish: "اللون والتشطيب", price: "السعر (ج.م)", min: "من", max: "إلى", discounted: "المنتجات المخفضة بس", clear: "امسح الفلاتر", sort: "الترتيب", featured: "المقترح", low: "السعر: من الأقل", high: "السعر: من الأعلى", off: "الأعلى خصمًا", found: "منتج", empty: "مفيش منتجات مطابقة.", none: "لسه مفيش منتجات في القسم ده.", others: "منتجات تانية ممكن تعجبك", prev: "السابق", next: "التالي" },
  en: { trail: "Breadcrumb", home: "Home", upTo: "Up to", shop: "Shop now", offers: "Flash sales", picks: "Top picks", discover: "Discover more", filters: "Filters", finish: "Colour and finish", price: "Price (EGP)", min: "From", max: "To", discounted: "Discounted products only", clear: "Clear filters", sort: "Sort", featured: "Featured", low: "Price: low to high", high: "Price: high to low", off: "Biggest discount", found: "products", empty: "No matching products.", none: "No products in this category yet.", others: "You may also like", prev: "Previous", next: "Next" },
} as const;

type Sort = "featured" | "low" | "high" | "off";

/**
 * SAMPLE category landing page of the local demo: banner, offers, finish tiles, then the filterable list. Real
 * categories use the live catalog; this renders only when `isMarketplaceDemoEnabled()` is true.
 */
export function DemoCategoryPage({ locale, category, finish = "", offersOnly = false }: { locale: Locale; category: HomeCategory; finish?: string; offersOnly?: boolean }) {
  const t = copy[locale];
  const dir = locale === "ar" ? "rtl" : "ltr";
  const name = label(category.label, locale);
  const all = demoProducts.filter((p) => p.category === category.key);
  const offers = all.filter((p) => p.discountPct);
  const best = Math.max(0, ...offers.map((p) => p.discountPct ?? 0));
  const [picked, setPicked] = useState<string[]>(finish ? [finish] : []);
  const [discounted, setDiscounted] = useState(offersOnly);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState<Sort>("featured");

  const shown = all
    .filter((p) => (picked.length === 0 || picked.includes(finishParam(p.finish))) && (!discounted || p.discountPct) && (!min || (p.priceEgp ?? 0) >= Number(min)) && (!max || (p.priceEgp ?? 0) <= Number(max)))
    .sort((a, b) => (sort === "low" ? (a.priceEgp ?? 0) - (b.priceEgp ?? 0) : sort === "high" ? (b.priceEgp ?? 0) - (a.priceEgp ?? 0) : sort === "off" ? (b.discountPct ?? 0) - (a.discountPct ?? 0) : 0));
  const filtered = picked.length > 0 || discounted || min !== "" || max !== "";
  const clear = () => { setPicked([]); setDiscounted(false); setMin(""); setMax(""); };
  const rail = (items: DemoProduct[], title: string) => (
    <Rail label={title} prev={t.prev} next={t.next} dir={dir}>
      {items.map((p) => <li key={p.key}><HomeProductCard card={p} locale={locale} wishlist /></li>)}
    </Rail>
  );

  // The offer tiles: this type's finishes first, then other types until there are four.
  const tiles = [
    ...all.map((p) => ({ key: p.key, title: label(p.finish, locale), image: p.src, off: p.discountPct ?? 0, href: `${category.href}&finish=${finishParam(p.finish)}` })),
    ...demoCategories.filter((c) => c.key !== category.key).map((c) => ({ key: c.key, title: label(c.label, locale), image: c.image ?? undefined, off: 0, href: c.href })),
  ].slice(0, 4);

  return (
    <div className={`${base.home} ${styles.page}`}>
      <nav aria-label={t.trail} className={styles.trail}>
        <Link href="/market">{t.home}</Link><span aria-hidden="true">&gt;</span><span aria-current="page">{name}</span>
      </nav>

      <section className={styles.lead} aria-labelledby="cat-title">
        <div className={styles.banner}>
          <div className={styles.bannerImg}>{category.image ? <Image src={category.image} alt="" fill priority sizes="(max-width: 900px) 100vw, 800px" /> : null}</div>
          <div className={styles.bannerCopy}>
            <h1 id="cat-title">{name}</h1>
            {best > 0 ? <p>{t.upTo} <b dir="ltr">{fmtNum(best, locale)}%</b></p> : null}
          </div>
        </div>
        {all.length > 0 ? (
          <>
            <ul className={styles.minis}>
              {all.slice(0, 3).map((p) => (
                <li key={p.key}>
                  <a href="#cat-products">
                    <span className={styles.miniImg}>
                      {p.src ? <Image src={p.src} alt="" fill sizes="88px" /> : null}
                      {p.discountPct ? <em dir="ltr">-{fmtNum(p.discountPct, locale)}%</em> : null}
                    </span>
                    <span className={styles.miniText}>
                      <span>{label(p.title, locale)}</span>
                      <span><b>{p.priceEgp === null ? "" : fmtEgp(p.priceEgp, locale)}</b>{p.oldPriceEgp ? <del>{fmtEgp(p.oldPriceEgp, locale)}</del> : null}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            <a href="#cat-products" className={styles.discover}>{t.discover} <CaretRightIcon size={16} className={styles.flip} aria-hidden="true" /></a>
          </>
        ) : null}
      </section>

      {[tiles.slice(0, 2), tiles.slice(2)].map((pair, row) => (
        <ul key={row} className={styles.tiles}>
          {pair.map((tile) => (
            <li key={tile.key}>
              <Link href={tile.href}>
                <span className={styles.tileCopy}>
                  <strong>{tile.title}</strong>
                  {tile.off > 0 ? <em>{t.upTo} <bdi dir="ltr">{fmtNum(tile.off, locale)}%</bdi></em> : null}
                  <small>{t.shop} <ArrowRightIcon size={14} className={styles.flip} aria-hidden="true" /></small>
                </span>
                <span className={styles.tileImg}>{tile.image ? <Image src={tile.image} alt="" fill sizes="(max-width: 900px) 50vw, 360px" /> : null}</span>
              </Link>
            </li>
          ))}
        </ul>
      ))}

      {all.length === 0 ? <p className={styles.empty}>{t.none}</p> : null}

      {all.length > 0 ? (
        <section className={styles.block} aria-labelledby="cat-picks">
          <h2 id="cat-picks">{t.picks}</h2>
          {rail(all, t.picks)}
        </section>
      ) : null}

      {offers.length > 0 ? (
        <section className={styles.block} aria-labelledby="cat-offers">
          <h2 id="cat-offers" className={styles.strip}><LightningIcon size={22} weight="fill" aria-hidden="true" />{t.offers}</h2>
          {rail(offers, t.offers)}
        </section>
      ) : null}

      {all.length > 0 ? (
        <>
          <div id="cat-products" className={styles.catalog}>
            <aside className={styles.filters} aria-label={t.filters}>
              <fieldset>
                <legend>{t.finish}</legend>
                {all.map((p) => {
                  const value = finishParam(p.finish);
                  return (
                    <label key={p.key}>
                      <input type="checkbox" checked={picked.includes(value)} onChange={() => setPicked((v) => (v.includes(value) ? v.filter((x) => x !== value) : [...v, value]))} />
                      {label(p.finish, locale)}
                    </label>
                  );
                })}
              </fieldset>
              <fieldset>
                <legend>{t.price}</legend>
                <div className={styles.range}>
                  <input type="number" min={0} inputMode="numeric" aria-label={t.min} placeholder={t.min} value={min} onChange={(e) => setMin(e.target.value)} />
                  <input type="number" min={0} inputMode="numeric" aria-label={t.max} placeholder={t.max} value={max} onChange={(e) => setMax(e.target.value)} />
                </div>
              </fieldset>
              <label><input type="checkbox" checked={discounted} onChange={(e) => setDiscounted(e.target.checked)} />{t.discounted}</label>
              {filtered ? <button type="button" onClick={clear}>{t.clear}</button> : null}
            </aside>
            <section className={styles.results} aria-label={name}>
              <div className={styles.toolbar}>
                <p role="status"><b>{name}</b> ({fmtNum(shown.length, locale)} {t.found})</p>
                <div className={styles.sort}><span aria-hidden="true">{t.sort}</span>
                  <Select size="compact" aria-label={t.sort} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    <option value="featured">{t.featured}</option>
                    <option value="low">{t.low}</option>
                    <option value="high">{t.high}</option>
                    <option value="off">{t.off}</option>
                  </Select>
                </div>
              </div>
              {shown.length > 0 ? (
                <ul className={styles.grid}>{shown.map((p) => <li key={p.key}><HomeProductCard card={p} locale={locale} wishlist /></li>)}</ul>
              ) : (
                <p className={styles.empty}>{t.empty}</p>
              )}
            </section>
          </div>
        </>
      ) : null}

      <section className={styles.block} aria-labelledby="cat-others">
        <h2 id="cat-others">{t.others}</h2>
        {rail(demoProducts.filter((p) => p.category !== category.key), t.others)}
      </section>
    </div>
  );
}
