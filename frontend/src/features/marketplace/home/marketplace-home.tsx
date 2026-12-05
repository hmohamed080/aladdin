"use client";

import { ArrowRightIcon, ArrowUUpLeftIcon, DresserIcon, EnvelopeSimpleIcon, HandshakeIcon, HouseLineIcon, LightningIcon, MegaphoneIcon, PackageIcon, SealPercentIcon, ShoppingBagIcon, StarIcon, TagIcon, TicketIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useState, type ComponentType } from "react";
import { fmtNum } from "../live/live-copy";
import { ProductCard } from "../live/product-card";
import type { PublicCard } from "../live/public-contract";
import type { Locale } from "../marketplace-types";
import { HomeProductCard } from "./home-card";
import { label, type HomeCard, type MarketplaceHomeData } from "./home-types";
import { HourglassSparkIcon, PrizeWheelIcon } from "./market-icons";
import { isActive, remaining, type Newsletter, type Schedule, type ShortcutIcon } from "./marketplace-sections";
import { Rail } from "./rail";
import { useRecentlyViewed } from "./recently-viewed";
import { useNow } from "./use-now";
import styles from "./marketplace-home.module.css";

export type MarketplaceHomeProps = MarketplaceHomeData & { locale: Locale };

const copy = {
  ar: { prev: "السابق", next: "التالي", recent: "شاهدتها مؤخرًا", categories: "تسوق حسب القسم", newest: "وصل حديثًا", showrooms: "معارض موثّقة", all: "عرض الكل", ends: "ينتهي خلال", d: "يوم", h: "ساعة", m: "دقيقة", ended: "انتهى العرض", shortcuts: "اختصارات", title: "الماركت", email: "اكتب بريدك الإلكتروني", subscribe: "اشترك", demo: "ده محتوى تجريبي: الاشتراك لسه مش متاح." },
  en: { prev: "Previous", next: "Next", recent: "Recently viewed", categories: "Shop by category", newest: "New arrivals", showrooms: "Verified showrooms", all: "See all", ends: "Ends in", d: "d", h: "h", m: "m", ended: "Offer ended", shortcuts: "Shortcuts", title: "Marketplace", email: "Enter your email", subscribe: "Subscribe", demo: "Sample content: subscribing is not available yet." },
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
function HeroTitle({ text, timed }: { text: string; timed?: boolean }) {
  const [first, ...rest] = text.split(" ");
  return (
    <>
      <span>{first}{timed ? <> <HourglassSparkIcon className={styles.hourglass} /></> : null}</span>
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
    <section className={styles.newsletter} aria-labelledby="mh-news">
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
export function MarketplaceHome({ locale, content, categories, recentSample, newest, rows, flashItems, showrooms, demo = false }: MarketplaceHomeProps) {
  const t = copy[locale];
  const now = useNow();
  const viewed = useRecentlyViewed();
  // A scheduled surface depends on the clock, so it appears after hydration (never a server/client mismatch); one with no schedule is in the server HTML.
  const live = <S extends Schedule>(s: S | null): S | null => (s && ((!s.startsAt && !s.endsAt) || (now && isActive(s, now))) ? s : null);
  const hero = live(content.campaignHero);
  const percent = live(content.percentBanner);
  const banner = live(content.collectionBanner);
  const flash = live(content.flash);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const recent: HomeCard[] = viewed.length > 0
    ? viewed.map((i) => ({ key: i.slug, href: `/market/products/${i.slug}`, title: { ar: i.name, en: i.name }, imageId: i.imageId, priceEgp: i.priceEgp ?? null }))
    : recentSample;
  const rail = (cards: HomeCard[], name: string) => (
    <Rail label={name} prev={t.prev} next={t.next} dir={dir}>
      {cards.map((card) => <li key={card.key}><HomeProductCard card={card} locale={locale} wishlist={demo} /></li>)}
    </Rail>
  );
  const catalogRail = (items: PublicCard[], name: string) => (
    <Rail label={name} prev={t.prev} next={t.next} dir={dir}>
      {items.map((item) => <li key={item.slug}><ProductCard item={item} locale={locale} /></li>)}
    </Rail>
  );
  const head = (id: string, title: string, href?: string) => (
    <div className={styles.head}>
      <h2 id={id}>{title}</h2>
      {href ? <Link href={href} className={styles.seeAll}>{t.all}<Arrow size={16} /></Link> : null}
    </div>
  );

  return (
    <div className={styles.home}>
      <h1 className={styles.srOnly}>{t.title}</h1>

      {hero ? (
        <section className={styles.hero} aria-label={label(hero.title, locale)}>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <h2>
                <HeroTitle text={label(hero.title, locale)} timed={hero.timed} />
              </h2>
              <p>{label(hero.eyebrow, locale)}</p>
              {label(hero.body, locale) ? <p className={styles.heroBody}>{label(hero.body, locale)}</p> : null}
              <Cta href={hero.href} text={label(hero.cta, locale)} />
            </div>
            <div className={styles.heroImg}><Image src={hero.image.src} alt={label(hero.image.alt, locale)} fill priority sizes="(max-width: 900px) 100vw, 45vw" /></div>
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
      ) : null}

      {content.shortcuts.length > 0 ? (
        <nav aria-label={t.shortcuts} className={styles.shortcuts}>
          <ul>
            {content.shortcuts.map((s) => {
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
      ) : null}

      {percent ? (
        <section id="offers" className={styles.percent} aria-label={`${label(percent.lead, locale)} ${percent.percent}% ${label(percent.off, locale)}`}>
          <div className={styles.percentGrid}>
            <div className={styles.percentCopy}>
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
              {percent.images.map((src) => <span key={src}><Image src={src} alt="" fill sizes="(max-width: 767px) 40vw, 220px" /></span>)}
            </div>
          </div>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section className={styles.block} aria-labelledby="mh-recent">
          {head("mh-recent", t.recent)}
          {rail(recent, t.recent)}
        </section>
      ) : null}

      {flash && flashItems.length > 0 && now ? (
        <section id={percent ? undefined : "offers"} className={styles.flash} aria-labelledby="mh-flash">
          <div className={styles.flashCopy}>
            <h2 id="mh-flash"><LightningIcon size={28} aria-hidden="true" />{label(flash.title, locale)}</h2>
            {flash.body ? <p>{label(flash.body, locale)}</p> : null}
            <Countdown endsAt={flash.endsAt} now={now} locale={locale} />
          </div>
          <div className={styles.flashRail}>{rail(flashItems, label(flash.title, locale))}</div>
        </section>
      ) : null}

      {categories.length > 0 ? (
        <section className={styles.block} aria-labelledby="mh-categories">
          {head("mh-categories", t.categories)}
          <div className={styles.categories}>
            <Rail label={t.categories} prev={t.prev} next={t.next} dir={dir}>
              {categories.map((c) => (
                <li key={c.key}>
                  <Link href={c.href}>
                    <span className={styles.categoryMedia}>{c.image ? <Image src={c.image} alt="" fill sizes="170px" /> : <PackageIcon size={32} />}</span>
                    <span>{label(c.label, locale)}</span>
                  </Link>
                </li>
              ))}
            </Rail>
          </div>
        </section>
      ) : null}

      {banner ? (
        <section className={styles.banner} aria-label={label(banner.title, locale)}>
          <Image src={banner.image.src} alt={label(banner.image.alt, locale)} fill sizes="100vw" />
          <div className={styles.bannerCopy}>
            <h2>{label(banner.title, locale)}</h2>
            <p>{label(banner.body, locale)}</p>
            <Cta href={banner.href} text={label(banner.cta, locale)} />
          </div>
        </section>
      ) : null}

      {newest.length > 0 ? (
        <section className={styles.block} aria-labelledby="mh-new">
          {head("mh-new", t.newest)}
          {catalogRail(newest, t.newest)}
        </section>
      ) : null}

      {rows.map((row) => {
        const name = (locale === "ar" ? row.category.name_ar : row.category.name_en) || row.category.name_ar || row.category.name_en;
        return (
          <section key={row.category.key} className={styles.block} aria-labelledby={`mh-row-${row.category.key}`}>
            {head(`mh-row-${row.category.key}`, name, `/market?category=${row.category.key}`)}
            {catalogRail(row.items, name)}
          </section>
        );
      })}

      {showrooms.length > 0 ? (
        <section className={styles.block} aria-labelledby="mh-showrooms">
          {head("mh-showrooms", t.showrooms)}
          <ul className={styles.chips}>{showrooms.map((s) => <li key={s.slug}><Link href={`/market/sellers/${s.slug}`}>{s.name}</Link></li>)}</ul>
        </section>
      ) : null}

      {content.newsletter ? <NewsletterBand content={content.newsletter} locale={locale} /> : null}
    </div>
  );
}
