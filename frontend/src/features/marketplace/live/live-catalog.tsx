"use client";

import { catalogPath } from "@/lib/marketplace/product-link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { FilterIcon, PackageIcon } from "@/components/ui/icons";
import type { BuyerPlace, Facets, PublicPage, PublicSort } from "./public-contract";
import { PUBLIC_PAGE_SIZE } from "./public-contract";
import type { Locale } from "../marketplace-types";
import { fmtNum, liveCopy } from "./live-copy";
import { HERO_TYPES, typeCover } from "./type-covers";
import { CategoryIcon } from "@/features/landing/marketplace/landing-marketplace-icons";
import { categoryOrder, type CategoryFilter } from "@/features/landing/marketplace/landing-marketplace-content";
import { deliveryCopy } from "./live-delivery-copy";
import { PlacePicker } from "./place-picker";
import { ProductCard } from "./product-card";
import styles from "../marketplace.module.css";
import v2 from "../marketplace-v2.module.css";
import store from "../marketplace-store.module.css";

export type CatalogParams = {
  category: string;
  type: string;
  q: string;
  sort: PublicSort;
  page: number;
  priceMin: number | null;
  priceMax: number | null;
  /** only products that ship free */
  freeShipping: boolean;
  /** only products whose estimate starts within this many days */
  maxDays: number | null;
  /** the buyer's place for the delivery estimate */
  place: BuyerPlace | null;
  /** attribute key → option keys */
  attrs: Record<string, string[]>;
  /** brand slugs (alphabetical); they are part of the address, `/market/<type>/<brand>/<brand>` */
  brands: string[];
};

export function catalogHref(p: CatalogParams, patch: Partial<CatalogParams> = {}) {
  const n = { ...p, page: 1, ...patch };
  const sp = new URLSearchParams();
  if (n.category) sp.set("category", n.category);
  if (n.type) sp.set("type", n.type);
  if (n.brands.length) sp.set("brand", n.brands.join(","));
  if (n.q) sp.set("q", n.q);
  if (n.sort !== "newest") sp.set("sort", n.sort);
  if (n.priceMin !== null) sp.set("pmin", String(n.priceMin));
  if (n.priceMax !== null) sp.set("pmax", String(n.priceMax));
  if (n.freeShipping) sp.set("free", "1");
  if (n.maxDays !== null) sp.set("days", String(n.maxDays));
  if (n.place) {
    sp.set("gov", n.place.gov);
    if (n.place.area) sp.set("area", n.place.area);
  }
  for (const [k, v] of Object.entries(n.attrs)) if (v.length) sp.set(`f.${k}`, v.join(","));
  if (n.page > 1) sp.set("page", String(n.page));
  return catalogPath(sp);
}

const name = (o: { name_ar: string; name_en: string }, locale: Locale) => (locale === "ar" ? o.name_ar : o.name_en) || o.name_ar || o.name_en;

function Section({ title, open, count, children }: { title: string; open: boolean; count?: number; children: ReactNode }) {
  return (
    <details className={store.section} open={open}>
      <summary className={store.sectionSummary}>
        <span>{title}</span>
        {count ? <span className={store.sectionCount}>{count}</span> : null}
      </summary>
      <div className={store.sectionBody}>{children}</div>
    </details>
  );
}

/** The brand filter: a checkbox per brand with its product count, and a small search box once the list is long (Noon's brand filter). */
function BrandList({ brands, selected, onToggle, label, searchLabel, count }: { brands: { key: string; name: string; count: number }[]; selected: string[]; onToggle: (key: string) => void; label: string; searchLabel: string; count: (n: number) => string }) {
  const [term, setTerm] = useState("");
  const shown = brands.filter((b) => b.name.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <div className={store.typeList}>
      {brands.length > 8 ? <input type="search" className={styles.checkRow} aria-label={searchLabel} placeholder={searchLabel} value={term} onChange={(e) => setTerm(e.target.value)} /> : null}
      <div role="group" aria-label={label}>
        {shown.map((b) => (
          <label key={b.key} className={styles.checkRow}>
            <input type="checkbox" checked={selected.includes(b.key)} onChange={() => onToggle(b.key)} />
            <span>
              {b.name} ({count(b.count)})
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

/**
 * The storefront in the approved layout (hero, type strip, side filters,
 * grid/list) driven ONLY by database results: every filter is a URL parameter
 * the server turns into `marketplace_public_catalog_page` arguments, and the
 * option filters / counts come from `marketplace_public_facets`. Nothing here
 * invents products, offers, ratings or delivery promises.
 */
/** `bare`: the page frame already has the search box and the category bar, so the hero and the pill bar are left out. */
export function LiveCatalog({ locale, dir, params, page, facets, bare = false }: { locale: Locale; dir: "rtl" | "ltr"; params: CatalogParams; page: PublicPage | null; facets: Facets; bare?: boolean }) {
  const t = liveCopy[locale];
  const d = deliveryCopy[locale];
  const router = useRouter();
  const pathname = usePathname();
  const [panelOpen, setPanelOpen] = useState(false);
  const [q, setQ] = useState(params.q);
  const [pmin, setPmin] = useState(params.priceMin?.toString() ?? "");
  const [pmax, setPmax] = useState(params.priceMax?.toString() ?? "");
  // The URL stays the source of truth: when back/forward or a chip changes it, the typed boxes follow.
  // Adjusting state during render (React's documented pattern) avoids the extra render an effect would cause.
  const [synced, setSynced] = useState({ q: params.q, min: params.priceMin, max: params.priceMax });
  if (synced.q !== params.q || synced.min !== params.priceMin || synced.max !== params.priceMax) {
    setSynced({ q: params.q, min: params.priceMin, max: params.priceMax });
    setQ(params.q);
    setPmin(params.priceMin?.toString() ?? "");
    setPmax(params.priceMax?.toString() ?? "");
  }

  const go = (patch: Partial<CatalogParams>) => router.push(catalogHref(params, patch), { scroll: false });
  // A category pill opens that category's products: filter, then bring the results into view.
  const goCategory = (patch: Partial<CatalogParams>) => {
    go(patch);
    document.getElementById("mp-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const total = page ? Number(page.total) : 0;
  const pages = Math.max(1, Math.ceil(total / PUBLIC_PAGE_SIZE));
  const types = facets.categories.flatMap((c) => c.types.map((ty) => ({ ...ty, category: c.key })));
  const activeType = types.find((ty) => ty.key === params.type);
  const anyPublished = facets.categories.some((c) => c.count > 0);
  const filtered = Boolean(
    params.type || params.category || params.q || params.brands.length > 0 || params.freeShipping || params.maxDays !== null || params.place !== null || params.priceMin !== null || params.priceMax !== null || Object.values(params.attrs).some((v) => v.length),
  );
  const num = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? null : Math.max(0, Number(v)));
  const applyPrice = () => {
    const a = num(pmin);
    const b = num(pmax);
    if (a !== params.priceMin || b !== params.priceMax) go({ priceMin: a, priceMax: b });
  };

  const chips: { id: string; label: string; patch: Partial<CatalogParams> }[] = [];
  for (const f of facets.filters) {
    for (const key of params.attrs[f.key] ?? []) {
      const opt = f.options.find((o) => o.key === key);
      chips.push({
        id: `${f.key}:${key}`,
        label: `${name(f, locale)}: ${opt ? name(opt, locale) : key}`,
        patch: { attrs: { ...params.attrs, [f.key]: (params.attrs[f.key] ?? []).filter((x) => x !== key) } },
      });
    }
  }
  for (const b of params.brands) {
    chips.push({ id: `brand:${b}`, label: `${t.brand}: ${facets.brands.find((x) => x.key === b)?.name ?? b}`, patch: { brands: params.brands.filter((x) => x !== b) } });
  }
  if (params.priceMin !== null || params.priceMax !== null) {
    chips.push({ id: "price", label: `${t.price}: ${params.priceMin ?? "…"}–${params.priceMax ?? "…"}`, patch: { priceMin: null, priceMax: null } });
  }
  if (params.freeShipping) chips.push({ id: "free", label: d.freeShippingFilter, patch: { freeShipping: false } });
  if (params.maxDays !== null) chips.push({ id: "days", label: `${d.speedTitle}: ${d.withinDays(fmtNum(params.maxDays, locale))}`, patch: { maxDays: null } });
  if (params.q) chips.push({ id: "q", label: `“${params.q}”`, patch: { q: "" } });

  const heroArt = HERO_TYPES.map(typeCover).filter((x): x is string => Boolean(x));

  const allOn = !params.type && !params.category;
  const pillKeys = new Set<string>(categoryOrder);
  const stripItems = [
    <button
      key="all"
      type="button"
      className={`${store.pill} ${allOn ? store.pillActive : ""}`}
      aria-pressed={allOn}
      onClick={() => goCategory({ type: "", category: "", attrs: {} })}
    >
      <CategoryIcon type="all" />
      <span>{t.allProducts}</span>
    </button>,
    ...types.map((ty) => {
      const on = params.type === ty.key;
      return (
        <button
          key={ty.key}
          type="button"
          className={`${store.pill} ${on ? store.pillActive : ""}`}
          aria-pressed={on}
          onClick={() => goCategory({ type: ty.key, category: ty.category, attrs: {} })}
        >
          {pillKeys.has(ty.key) ? <CategoryIcon type={ty.key as CategoryFilter} /> : <PackageIcon size={22} aria-hidden="true" />}
          <span>{name(ty, locale)}</span>
        </button>
      );
    }),
  ];

  return (
    <div className={styles.browser} dir={dir}>
      {bare ? <h1 className={store.srOnly}>{t.title}</h1> : (
      <>
      <section className={store.hero} dir={dir} aria-labelledby="mp-hero-title">
        <div className={store.heroText}>
          <h1 id="mp-hero-title" className={store.heroTitle}>{t.title}</h1>
          <p className={store.heroTagline}>{t.heroTagline}</p>
          <p className={store.heroLine}>{t.subtitle}</p>
          <form
            className={store.heroSearch}
            role="search"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              go({ q: q.trim().slice(0, 100) });
            }}
          >
            <label className={store.srOnly} htmlFor="mp-search">{t.search}</label>
            <input id="mp-search" type="search" value={q} maxLength={100} placeholder={t.search} onChange={(e) => setQ(e.target.value)} />
            <button type="submit">{t.searchButton}</button>
          </form>
        </div>
        <div className={store.heroArt} aria-hidden="true">
          {heroArt.map((src) => (
            <span key={src}>
              <Image src={src} alt="" fill unoptimized sizes="160px" />
            </span>
          ))}
        </div>
      </section>

      {/* One pill bar with an icon per type (same look as the landing market section); scrolls sideways on narrow screens. */}
      <div className={store.pillBar} role="group" aria-label={t.categories}>
        {stripItems}
      </div>

      </>
      )}

      <div id="mp-results" className={store.body}>
        <aside className={store.side} aria-label={t.filters}>
          <h2 className={store.sideHead}>
            <FilterIcon size={18} aria-hidden="true" />
            {t.filters}
          </h2>
          <button type="button" className={store.sideToggle} aria-expanded={panelOpen} onClick={() => setPanelOpen((v) => !v)}>
            {t.filters}
            {chips.length ? ` (${chips.length})` : ""}
          </button>
          <div className={`${store.sideBody} ${panelOpen ? store.sideBodyOpen : ""}`}>
            <Section title={t.price} open count={params.priceMin !== null || params.priceMax !== null ? 1 : 0}>
              <form
                className={store.priceRow}
                onSubmit={(e) => {
                  e.preventDefault();
                  applyPrice();
                }}
              >
                <input type="number" inputMode="numeric" min={0} aria-label={t.min} placeholder={facets.price.min !== null ? String(Math.floor(facets.price.min)) : t.min} value={pmin} onChange={(e) => setPmin(e.target.value)} onBlur={applyPrice} />
                <span aria-hidden="true">–</span>
                <input type="number" inputMode="numeric" min={0} aria-label={t.max} placeholder={facets.price.max !== null ? String(Math.ceil(facets.price.max)) : t.max} value={pmax} onChange={(e) => setPmax(e.target.value)} onBlur={applyPrice} />
                <button type="submit" className="sr-only">{t.searchButton}</button>
              </form>
            </Section>

            <Section title={t.type} open count={params.type ? 1 : 0}>
              <div className={store.typeList} role="radiogroup" aria-label={t.type}>
                <label className={styles.checkRow}>
                  <input type="radio" name="mp-type" checked={!params.type} onChange={() => go({ type: "", category: "", attrs: {} })} />
                  <span>{t.allProducts}</span>
                </label>
                {types.map((ty) => (
                  <label key={ty.key} className={styles.checkRow}>
                    <input type="radio" name="mp-type" checked={params.type === ty.key} onChange={() => go({ type: ty.key, category: ty.category, attrs: {} })} />
                    <span>
                      {name(ty, locale)} ({fmtNum(ty.count, locale)})
                    </span>
                  </label>
                ))}
              </div>
            </Section>

            {facets.brands.length > 0 || params.brands.length > 0 ? (
              <Section title={t.brand} open count={params.brands.length}>
                <BrandList
                  brands={facets.brands}
                  selected={params.brands}
                  label={t.brand}
                  searchLabel={t.searchButton}
                  onToggle={(key) => go({ brands: params.brands.includes(key) ? params.brands.filter((b) => b !== key) : [...params.brands, key].sort() })}
                  count={(n) => fmtNum(n, locale)}
                />
              </Section>
            ) : null}

            {facets.filters.map((f) => {
              const selected = params.attrs[f.key] ?? [];
              const toggle = (key: string) =>
                go({ attrs: { ...params.attrs, [f.key]: selected.includes(key) ? selected.filter((x) => x !== key) : [...selected, key] } });
              const isColor = f.options.some((o) => o.swatch_hex);
              return (
                <Section key={f.key} title={name(f, locale)} open count={selected.length}>
                  {isColor ? (
                    <ul className={store.colors}>
                      {f.options.map((o) => {
                        const on = selected.includes(o.key);
                        const label = `${name(o, locale)} (${fmtNum(o.count, locale)})`;
                        return (
                          <li key={o.key}>
                            <button
                              type="button"
                              aria-pressed={on}
                              aria-label={label}
                              title={label}
                              className={`${store.colorBtn} ${store.colorDot} ${on ? store.colorBtnActive : ""}`}
                              style={{ background: o.swatch_hex ?? undefined }}
                              onClick={() => toggle(o.key)}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <ul className={styles.options}>
                      {f.options.map((o) => (
                        <li key={o.key}>
                          <label className={styles.checkRow}>
                            <input type="checkbox" checked={selected.includes(o.key)} onChange={() => toggle(o.key)} />
                            <span>
                              {name(o, locale)} ({fmtNum(o.count, locale)})
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              );
            })}

            <Section title={d.deliverToFilter} open count={params.place ? 1 : 0}>
              <PlacePicker locale={locale} place={params.place} idPrefix="mp-place" onChange={(place) => go({ place })} />
            </Section>

            <Section title={d.speedTitle} open count={params.maxDays !== null ? 1 : 0}>
              <div className={store.typeList} role="radiogroup" aria-label={d.speedTitle}>
                {[null, 2, 3, 5, 7].map((n) => (
                  <label key={n ?? "any"} className={styles.checkRow}>
                    <input type="radio" name="mp-speed" checked={params.maxDays === n} onChange={() => go({ maxDays: n })} />
                    <span>{n === null ? d.anySpeed : d.withinDays(fmtNum(n, locale))}</span>
                  </label>
                ))}
              </div>
            </Section>

            <label className={`${styles.checkRow} ${store.stockRow}`}>
              <input type="checkbox" checked={params.freeShipping} onChange={() => go({ freeShipping: !params.freeShipping })} />
              <span>{d.freeShippingFilter}</span>
            </label>

            <div className={store.sideActions}>
              <button type="button" className={store.resetBtn} disabled={!filtered} onClick={() => router.push(pathname, { scroll: false })}>
                {t.reset}
              </button>
            </div>
          </div>
        </aside>

        <section className={store.main} aria-label={t.allProducts}>
          <div className={store.headRow}>
            <h2 className={store.heading}>{activeType ? name(activeType, locale) : t.allProducts}</h2>
          </div>

          <div className={styles.resultsHead}>
            <p role="status" aria-live="polite">
              {t.results(fmtNum(total, locale))}
            </p>
            {chips.length ? (
              <ul className={styles.chips} aria-label={t.filters}>
                {chips.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => go(c.patch)} aria-label={`${c.label} ×`}>
                      {c.label} <span aria-hidden="true">×</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {!page || page.items.length === 0 ? (
            <div className={styles.empty}>
              <h2>{filtered || anyPublished ? t.noMatchTitle : t.emptyTitle}</h2>
              <p>{filtered || anyPublished ? t.noMatchBody : t.emptyBody}</p>
            </div>
          ) : (
            <ul className={v2.grid}>
              {page.items.map((item) => (
                <li key={item.slug}>
                  <ProductCard item={item} locale={locale} place={params.place} />
                </li>
              ))}
            </ul>
          )}

          {pages > 1 ? (
            <nav aria-label={t.page(fmtNum(params.page, locale), fmtNum(pages, locale))}>
              <ul className={store.pager}>
                <li>
                  <button type="button" className={store.pageBtn} disabled={params.page <= 1} onClick={() => go({ page: params.page - 1 })}>
                    {t.prev}
                  </button>
                </li>
                <li>
                  <span className={store.pageBtn}>{t.page(fmtNum(params.page, locale), fmtNum(pages, locale))}</span>
                </li>
                <li>
                  <button type="button" className={store.pageBtn} disabled={params.page >= pages} onClick={() => go({ page: params.page + 1 })}>
                    {t.next}
                  </button>
                </li>
              </ul>
            </nav>
          ) : null}
        </section>
      </div>
    </div>
  );
}
