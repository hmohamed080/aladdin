"use client";

import { ArrowRightIcon, ArrowUUpLeftIcon, DresserIcon, EnvelopeSimpleIcon, HandshakeIcon, HouseLineIcon, LightningIcon, MegaphoneIcon, PackageIcon, SealPercentIcon, ShoppingBagIcon, StarIcon, TagIcon, TicketIcon } from "@phosphor-icons/react";
import Image from "next/image";
import { isSiteMediaSrc } from "@/lib/site-content/image-directories";
import Link from "next/link";
import { Fragment, useState, type ComponentType } from "react";
import { fmtNum } from "../live/live-copy";
import type { PublicCard } from "../live/public-contract";
import type { Locale } from "../marketplace-types";
import { BlockFrame } from "./block-frame";
import { blocksOf, type CatalogBlockId, type HomeBlock } from "./blocks";
import { HomeProductCard } from "./home-card";
import { label, type HomeCard, type MarketplaceHomeData } from "./home-types";
import { HourglassSparkIcon, PrizeWheelIcon } from "./market-icons";
import { isActive, remaining, type Newsletter, type Schedule, type ShortcutIcon } from "./marketplace-sections";
import { Rail } from "./rail";
import { useRecentlyViewed } from "./recently-viewed";
import { useNow } from "./use-now";
import styles from "./marketplace-home.module.css";

export type MarketplaceHomeProps = MarketplaceHomeData & { locale: Locale; /** builder preview only: the picked block */ selected?: string | null };

const copy = {
  ar: { prev: "السابق", next: "التالي", recent: "شاهدتها مؤخرًا", categories: "تسوق حسب القسم", newest: "وصل حديثًا", showrooms: "معارض موثّقة", all: "عرض الكل", ends: "ينتهي خلال", d: "يوم", h: "ساعة", m: "دقيقة", ended: "انتهى العرض", shortcuts: "اختصارات", title: "الماركت", email: "اكتب بريدك الإلكتروني", subscribe: "اشترك", demo: "ده محتوى تجريبي: الاشتراك لسه مش متاح.", empty: "القسم ده فاضي دلوقتي" },
  en: { prev: "Previous", next: "Next", recent: "Recently viewed", categories: "Shop by category", newest: "New arrivals", showrooms: "Verified showrooms", all: "See all", ends: "Ends in", d: "d", h: "h", m: "m", ended: "Offer ended", shortcuts: "Shortcuts", title: "Marketplace", email: "Enter your email", subscribe: "Subscribe", demo: "Sample content: subscribing is not available yet.", empty: "Nothing to show in this section yet" },
} as const;

const SHORTCUT_ICONS: Record<ShortcutIcon, ComponentType<{ size?: number; weight?: "duotone"; "aria-hidden"?: "true" }>> = {
  deals: MegaphoneIcon,
  flash: LightningIcon,
  discount: SealPercentIcon,
  play: (props) => <PrizeWheelIcon size={props.size} aria-hidden="true" />,
  voucher: TicketIcon,
  reward: StarIcon,
  pros: HandshakeIcon,
  cart: ShoppingBagIcon,
  orders: PackageIcon,
  returns: ArrowUUpLeftIcon,
};

/** The forward arrow, mirrored in right-to-left. */
function Arrow({ size = 20 }: { size?: number }) {
  return <ArrowRightIcon size={size} className={styles.flip} aria-hidden="true" />;
}

/** The campaign title in two tones: the first word, then the rest in the accent with the hourglass beside it. */
function HeroTitle({ text }: { text: string }) {
  const [first, ...rest] = text.split(" ");
  return (
    <>
      <span>{first} <HourglassSparkIcon className={styles.hourglass} /></span>
      {rest.length > 0 ? <> <em>{rest.join(" ")}</em></> : null}
    </>
  );
}

function OfferIcon({ icon }: { icon?: "stock" | "home" }) {
  const Glyph = icon === "stock" ? DresserIcon : icon === "home" ? HouseLineIcon : TagIcon;
  return <Glyph size={52} weight="duotone" aria-hidden="true" />;
}

function Cta({ href, text }: { href: string; text: string }) {
  return (
    <Link href={href} className={styles.cta}>
      {text}
      <Arrow />
    </Link>
  );
}

function Countdown({ endsAt, now, locale }: { endsAt: string; now: Date; locale: Locale }) {
  const t = copy[locale];
  const r = remaining(endsAt, now);
  if (r.done) return <p className={styles.countdown}>{t.ended}</p>;
  const pad = (n: number) => String(n).padStart(2, "0");
  const cells = [...(r.days > 0 ? [`${r.days}${t.d}`] : []), pad(r.hours), pad(r.minutes), pad(r.seconds)];
  return (
    <p className={styles.countdown} role="timer" aria-label={`${t.ends} ${r.days} ${t.d} ${r.hours} ${t.h} ${r.minutes} ${t.m}`}>
      <span>{t.ends}</span>
      <span className={styles.cells} dir="ltr">{cells.map((c, i) => <Fragment key={i}>{i > 0 ? <i>:</i> : null}<b>{c}</b></Fragment>)}</span>
    </p>
  );
}

function NewsletterBand({ content, locale }: { content: Newsletter; locale: Locale }) {
  const t = copy[locale];
  const [sent, setSent] = useState(false);
  return (
    <section className={styles.newsletter} aria-labelledby="mh-news" data-surface="">
      <EnvelopeSimpleIcon size={52} weight="light" aria-hidden="true" />
      <div>
        <h2 id="mh-news">{label(content.title, locale)}</h2>
        <p role="status">{sent ? t.demo : label(content.body, locale)}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
        <input type="email" required aria-label={t.email} placeholder={t.email} />
        <button type="submit" className={styles.cta}>{t.subscribe}<Arrow /></button>
      </form>
    </section>
  );
}

/**
 * Marketplace storefront home: campaign hero, shortcut tiles, percentage banner, recently viewed, flash deals, category
 * tiles, collection banner and newsletter, followed by the real catalog rows. Catalog sections use real data; campaign
 * sections appear only while their published window is open. Sections with nothing to show are omitted rather than faked.
 */
export function MarketplaceHome({ locale, content, categories, recentSample, newest, rows, flashItems, showrooms, demo = false, selected }: MarketplaceHomeProps) {
  const t = copy[locale];
  const now = useNow();
  const viewed = useRecentlyViewed();
  // Campaign surfaces depend on the clock, so they appear after hydration (never a server/client mismatch). The builder
  // preview shows them whatever their dates, so they can be edited.
  const builder = selected !== undefined;
  const live = <S extends Schedule>(s: S): S | null => (builder || (now && isActive(s, now)) ? s : null);
  const blocks = blocksOf(content);
  // `#offers` points at the first discount banner on show, else at the flash deals.
  const firstPercent = blocks.find((b) => b.type === "percent_banner" && live(b.data))?.id;
  const dir = locale === "ar" ? "rtl" : "ltr";
  const recent: HomeCard[] = viewed.length > 0
    ? viewed.map((i) => ({ key: i.slug, href: `/market/products/${i.slug}`, title: { ar: i.name, en: i.name }, imageId: i.imageId, priceEgp: i.priceEgp ?? null }))
    : recentSample;
  const rail = (cards: HomeCard[], name: string) => (
    <Rail label={name} prev={t.prev} next={t.next} dir={dir}>
      {cards.map((card) => <li key={card.key}><HomeProductCard card={card} locale={locale} wishlist={demo} /></li>)}
    </Rail>
  );
  // the live catalog rails use the same compact card as the offers rails: photo, name, price; details and ordering are on the product page
  const cardOf = (item: PublicCard): HomeCard => ({
    key: item.slug,
    href: `/market/products/${item.slug}`,
    title: { ar: item.name_ar, en: item.name_en },
    imageId: item.image_id,
    priceEgp: item.from_price_egp === null ? null : Number(item.from_price_egp),
  });
  const catalogRail = (items: PublicCard[], name: string) => (
    <Rail label={name} prev={t.prev} next={t.next} dir={dir}>
      {items.map((item) => <li key={item.slug}><HomeProductCard card={cardOf(item)} locale={locale} wishlist={demo} /></li>)}
    </Rail>
  );
  const head = (id: string, title: string, href?: string) => (
    <div className={styles.head}>
      <h2 id={id}>{title}</h2>
      {href ? <Link href={href} className={styles.seeAll}>{t.all}<Arrow size={16} /></Link> : null}
    </div>
  );

  const catalog = (id: CatalogBlockId) => {
    switch (id) {
      case "catalog-recent":
        return recent.length > 0 ? (
          <section className={styles.block} aria-labelledby="mh-recent" data-surface="">
            {head("mh-recent", t.recent)}
            {rail(recent, t.recent)}
          </section>
        ) : null;
      case "catalog-categories":
        return categories.length > 0 ? (
          <section className={styles.block} aria-labelledby="mh-categories" data-surface="">
            {head("mh-categories", t.categories)}
            <div className={styles.categories}>
              <Rail label={t.categories} prev={t.prev} next={t.next} dir={dir}>
                {categories.map((c) => (
                  <li key={c.key}>
                    <Link href={c.href}>
                      <span className={styles.categoryMedia}>{c.image ? <Image src={c.image} alt="" fill sizes="170px" unoptimized={isSiteMediaSrc(c.image)} /> : <PackageIcon size={32} />}</span>
                      <span>{label(c.label, locale)}</span>
                    </Link>
                  </li>
                ))}
              </Rail>
            </div>
          </section>
        ) : null;
      case "catalog-new":
        return newest.length > 0 ? (
          <section className={styles.block} aria-labelledby="mh-new" data-surface="">
            {head("mh-new", t.newest)}
            {catalogRail(newest, t.newest)}
          </section>
        ) : null;
      case "catalog-rows":
        return rows.length > 0 ? rows.map((row) => {
          const name = (locale === "ar" ? row.category.name_ar : row.category.name_en) || row.category.name_ar || row.category.name_en;
          return (
            <section key={row.category.key} className={styles.block} aria-labelledby={`mh-row-${row.category.key}`} data-surface="">
              {head(`mh-row-${row.category.key}`, name, `/market?category=${row.category.key}`)}
              {catalogRail(row.items, name)}
            </section>
          );
        }) : null;
      case "catalog-showrooms":
        return showrooms.length > 0 ? (
          <section className={styles.block} aria-labelledby="mh-showrooms" data-surface="">
            {head("mh-showrooms", t.showrooms)}
            <ul className={styles.chips}>{showrooms.map((s) => <li key={s.slug}><Link href={`/market/sellers/${s.slug}`}>{s.name}</Link></li>)}</ul>
          </section>
        ) : null;
    }
  };
  const draw = (block: HomeBlock) => {
    switch (block.type) {
      case "campaign_hero": {
        const hero = live(block.data);
        return hero ? (
          <section className={styles.hero} aria-label={label(hero.title, locale)}>
            <div className={styles.heroGrid} data-surface="">
              <div className={styles.heroCopy} data-copy="">
                <h2>
                  <HeroTitle text={label(hero.title, locale)} />
                </h2>
                <p>{label(hero.eyebrow, locale)}</p>
                {label(hero.body, locale) ? <p className={styles.heroBody}>{label(hero.body, locale)}</p> : null}
                <Cta href={hero.href} text={label(hero.cta, locale)} />
              </div>
              <div className={styles.heroImg}><Image src={hero.image.src} alt={label(hero.image.alt, locale)} fill priority sizes="(max-width: 900px) 100vw, 45vw" unoptimized={isSiteMediaSrc(hero.image.src)} /></div>
              {hero.offers?.length ? (
                <ul className={styles.sideOffers}>
                  {hero.offers.map((o) => (
                    <li key={o.id}>
                      <Link href={o.href}>
                        <OfferIcon icon={o.icon} />
                        <span><strong>{label(o.title, locale)}</strong><small>{label(o.body, locale)}</small></span>
                        <Arrow />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ) : null;
      }
      case "shortcuts": {
        const items = block.data.items;
        return items.length > 0 ? (
          <nav aria-label={t.shortcuts} className={styles.shortcuts} data-surface="">
            <ul>
              {items.map((s) => {
                const Icon = SHORTCUT_ICONS[s.id];
                return (
                  <li key={s.id}>
                    <Link href={s.href}>
                      <Icon size={48} weight="duotone" aria-hidden="true" />
                      {/* "A|B|C" stacks the label, with the middle line in the accent. */}
                      <span>{label(s.label, locale).split("|").map((line, i) => <Fragment key={i}>{i > 0 ? " " : null}<span>{line}</span></Fragment>)}</span>
                      <Arrow />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null;
      }
      case "percent_banner": {
        const percent = live(block.data);
        return percent ? (
          <section id={block.id === firstPercent ? "offers" : undefined} className={styles.percent} data-surface="" aria-label={`${label(percent.lead, locale)} ${percent.percent}% ${label(percent.off, locale)}`}>
            <div className={styles.percentGrid}>
              <div className={styles.percentCopy} data-copy="">
                {/* Layered S-shaped edge between the copy and the swatches, painted back to front; the navy layer joins the panel. */}
                <svg className={styles.percentWave} viewBox="0 0 105 300" preserveAspectRatio="none" aria-hidden="true">
                  <path className={styles.waveSoft} d="M4 0H66C50 55 62 95 90 145C118 200 92 260 74 300H4Z" />
                  <path className={styles.waveRibbon} d="M4 0H52C34 55 45 97 73 146C101 200 75 260 57 300H4Z" />
                  <path className={styles.waveLine} d="M4 0H33C15 55 26 99 54 147C82 200 56 260 38 300H4Z" />
                  <path d="M0 0H28C10 55 21 100 49 148C77 200 51 260 33 300H0Z" />
                </svg>
                <p className={styles.percentLead}>{label(percent.lead, locale)}</p>
                <p className={styles.percentBig} dir="ltr"><b>{fmtNum(percent.percent, locale)}</b><span><i>%</i><em dir="auto">{label(percent.off, locale)}</em></span></p>
                <p className={styles.percentBody}>{label(percent.body, locale)}</p>
                <Cta href={percent.href} text={label(percent.cta, locale)} />
              </div>
              <div className={styles.percentArt} aria-hidden="true">
                {percent.images.map((src) => <span key={src}><Image src={src} alt="" fill sizes="(max-width: 767px) 40vw, 220px" unoptimized={isSiteMediaSrc(src)} /></span>)}
              </div>
            </div>
          </section>
        ) : null;
      }
      case "flash_window": {
        const flash = live(block.data);
        return flash && flashItems.length > 0 && now ? (
          <section id={firstPercent ? undefined : "offers"} className={styles.flash} aria-labelledby="mh-flash" data-surface="">
            <div className={styles.flashCopy} data-copy="">
              <h2 id="mh-flash"><LightningIcon size={28} aria-hidden="true" />{label(flash.title, locale)}</h2>
              {flash.body ? <p>{label(flash.body, locale)}</p> : null}
              <Countdown endsAt={flash.endsAt} now={now} locale={locale} />
            </div>
            <div className={styles.flashRail}>{rail(flashItems, label(flash.title, locale))}</div>
          </section>
        ) : null;
      }
      case "collection_banner": {
        const banner = live(block.data);
        return banner ? (
          <section className={styles.banner} aria-label={label(banner.title, locale)} data-surface="">
            <Image src={banner.image.src} alt={label(banner.image.alt, locale)} fill sizes="100vw" unoptimized={isSiteMediaSrc(banner.image.src)} />
            <div className={styles.bannerCopy} data-copy="">
              <h2>{label(banner.title, locale)}</h2>
              <p>{label(banner.body, locale)}</p>
              <Cta href={banner.href} text={label(banner.cta, locale)} />
            </div>
          </section>
        ) : null;
      }
      case "newsletter":
        return <NewsletterBand content={block.data} locale={locale} />;
      case "catalog":
        return catalog(block.id);
    }
  };

  return (
    <div className={styles.home}>
      <h1 className={styles.srOnly}>{t.title}</h1>
      {blocks.map((block) => (
        <BlockFrame key={block.id} id={block.id} style={block.style} selected={selected} empty={t.empty}>
          {draw(block)}
        </BlockFrame>
      ))}
    </div>
  );
}
