/**
 * SAMPLE content for design review of the Marketplace home. Nothing here is a real offer, product or price. It is
 * read only when `isMarketplaceDemoEnabled()` is true: local development or the isolated preview, never Production.
 */
import { typeCover } from "../live/type-covers";
import type { HomeCard, HomeCategory } from "./home-types";
import type { Localized, MarketplaceHomeContent } from "./marketplace-sections";

const IMG = "/assets/pages/marketplace";
const HOME = `${IMG}/home`;
const OFFERS = "/market#offers";

const l = (en: string, ar: string): Localized => ({ en, ar });

export function demoHomeContent(now: Date): MarketplaceHomeContent {
  const flashEnds = new Date(now.getTime() + (12 * 3600 + 36 * 60 + 25) * 1000);
  const lastChance = new Date(now.getTime() + 48 * 3_600_000);
  const when = (locale: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "short", timeZone: "Africa/Cairo" }).format(lastChance);
  return {
    dealsBar: { text: l("Aladdin Deals | Catch the offers now!", "عروض علاء الدين | الحق العروض دلوقتي!"), href: OFFERS },
    campaignHero: {
      timed: true,
      eyebrow: l(`${when("en-GB")} at 12:00 PM`, `${when("ar-EG-u-nu-latn")} الساعة 12:00 م`),
      title: l("Last Chance", "الفرصة الأخيرة"),
      body: l("", ""),
      cta: l("Shop the deals", "تسوق العروض"),
      href: OFFERS,
      image: { src: `${HOME}/hero-lounge.webp`, alt: l("An armchair and a side table with greenery against wood slats and marble", "كرسي وترابيزة عليها زرع أمام شرائح خشب ورخام") },
      offers: [
        { id: "brands", icon: "stock", title: l("Extra 25% off", "خصم إضافي 25%"), body: l("on selected brands", "على ماركات مختارة"), href: OFFERS },
        { id: "decor", icon: "home", title: l("Extra 15% off", "خصم إضافي 15%"), body: l("on home & decoration, up to 120 EGP", "على الديكور، بحد أقصى 120 ج.م"), href: OFFERS },
      ],
    },
    shortcuts: [
      { id: "deals", label: l("ALADDIN|Deals|Live now", "عروض|علاء الدين|دلوقتي"), href: OFFERS },
      { id: "flash", label: l("Flash sale", "عروض خاطفة"), href: OFFERS },
      { id: "discount", label: l("Extra discount", "خصم إضافي"), href: OFFERS },
      { id: "play", label: l("Play and win", "العب واكسب"), href: OFFERS },
      { id: "voucher", label: l("Vouchers save more", "قسايم توفير"), href: OFFERS },
      { id: "reward", label: l("Reward points", "نقاط المكافآت"), href: OFFERS },
      { id: "pros", label: l("For professionals", "للمحترفين"), href: "/auth/sign-up" },
    ],
    percentBanner: {
      lead: l("Up to", "حتى"),
      percent: 30,
      off: l("OFF", "خصم"),
      body: l("on selected wood alternatives", "على بدائل خشب مختارة"),
      cta: l("Shop now", "تسوق الآن"),
      href: "/market?type=wood_alternative",
      images: ["walnut-slats", "oak", "herringbone", "cream-fluted"].map((name) => `${HOME}/swatch-${name}.webp`),
    },
    flash: {
      title: l("Flash Deals", "عروض خاطفة"),
      body: l("Limited time offers on selected products", "عروض لفترة محدودة على منتجات مختارة"),
      categoryKey: "demo",
      endsAt: flashEnds.toISOString(),
    },
    collectionBanner: {
      title: l("Create your space", "صمم مساحتك"),
      body: l("Material solutions for modern interiors", "خامات لتشطيبات عصرية"),
      cta: l("Shop the collection", "تسوق المجموعة"),
      href: "/market?type=wall_panel",
      image: { src: `${HOME}/banner.webp`, alt: l("A living room with a linen sofa", "غرفة معيشة بكنبة كتان") },
    },
    newsletter: { title: l("Get the latest offers", "اعرف أحدث العروض"), body: l("Be the first to know about new products and special deals.", "كن أول من يعرف المنتجات الجديدة والعروض.") },
  };
}

const category = (key: string, en: string, ar: string): HomeCategory => ({ key, label: l(en, ar), href: `/market?type=${key}`, image: typeCover(key) });

/** The product types the owner sells, in the owner's order and Arabic names. Keys are the database product-type keys. */
export const demoCategories: HomeCategory[] = [
  category("wallpaper", "Wallpaper", "ورق حائط"),
  category("wood_alternative", "Wood alternative", "بديل خشب"),
  category("marble_alternative", "Marble alternative", "بديل رخام"),
  category("sheeboard", "Sheeboard", "شيبورد"),
  category("cornice", "Cornices", "كرانيش"),
  category("corner_trim", "Corner trims", "زوايا"),
  category("wall_panel", "Wall panels", "بانوهات"),
  category("skirting", "Skirting", "وزر"),
  category("interior_door", "Interior doors", "أبواب داخلية"),
  category("armored_door", "Armored doors", "أبواب مصفحة"),
  category("vinyl_flooring", "Vinyl flooring", "أرضيات فينيل"),
  category("spc_flooring", "SPC flooring", "أرضيات SPC"),
  category("curtain", "Curtains", "ستائر"),
  category("poster", "Posters", "بوسترات"),
  category("paint", "Paints", "دهانات"),
];

/** A category page of the demo, opened at its filters and product list. */
export const demoFilterHref = (type: string) => `/market?type=${type}#cat-products`;

const card = (type: string, key: string, en: string, ar: string, image: string, priceEgp: number, unit: "m" | "roll", oldPriceEgp?: number): HomeCard => ({
  key,
  href: demoFilterHref(type),
  title: l(en, ar),
  src: `${HOME}/${image}.webp`,
  priceEgp,
  unit: unit === "m" ? l("m²", "م²") : l("roll", "رول"),
  ...(oldPriceEgp ? { oldPriceEgp, discountPct: Math.round((1 - priceEgp / oldPriceEgp) * 100) } : {}),
});

export const demoRecentCards: HomeCard[] = [
  card("wall_panel", "recent-panel", "Wall panel, warm oak", "بانوه، أرو دافئ", "panel-oak", 1250, "m"),
  card("marble_alternative", "recent-marble", "Marble alternative, Carrara", "بديل رخام، كرارا", "marble-carrara", 490, "m"),
  card("wallpaper", "recent-paper", "Wallpaper, linen beige", "ورق حائط، بيج", "wallpaper-botanical", 720, "roll"),
  card("wood_alternative", "recent-wood", "Wood alternative, natural walnut", "بديل خشب، جوز طبيعي", "wood-diagonal", 1180, "m"),
];

export const demoFlashCards: HomeCard[] = [
  card("wall_panel", "flash-panel", "Wall panel, mocha", "بانوه، موكا", "panel-mocha", 1320, "m", 1650),
  card("marble_alternative", "flash-marble", "Marble alternative, Calacatta", "بديل رخام، كالاكاتا", "marble-calacatta", 1207, "m", 1420),
  card("wallpaper", "flash-paper", "Wallpaper, botanical beige", "ورق حائط نباتي، بيج", "wallpaper-botanical", 784, "roll", 980),
  card("wood_alternative", "flash-wood", "Wood alternative, natural oak", "بديل خشب، أرو طبيعي", "swatch-oak", 527, "m", 620),
];
