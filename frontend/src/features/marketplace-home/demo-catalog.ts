/**
 * The local demo's products per product type, taken from the SAMPLE cards the home already shows (`demo-content.ts`),
 * and the hover panel of each type. Read only when `isMarketplaceDemoEnabled()` is true.
 */
import { demoCategories, demoFilterHref, demoFlashCards, demoRecentCards } from "./demo-content";
import type { HomeCard } from "./home-types";
import type { Localized } from "./marketplace-sections";

export type DemoProduct = HomeCard & { category: string; kind: Localized; finish: Localized };
export type MenuColumn = { title: Localized; links: { label: Localized; href: string }[] };

const l = (en: string, ar: string): Localized => ({ en, ar });

const CATEGORY_OF: Record<string, string> = {
  "recent-panel": "wall_panel",
  "flash-panel": "wall_panel",
  "flash-marble": "marble_alternative",
  "recent-wood": "wood_alternative",
  "recent-paper": "wallpaper",
  "flash-paper": "wallpaper",
  "recent-marble": "marble_alternative",
  "flash-wood": "wood_alternative",
  sheeboard: "sheeboard",
  cornice: "cornice",
  corner_trim: "corner_trim",
};

export const demoCategoryHref = (key: string) => `/market?type=${key}`;

/** "Name, finish" split into its two halves, in both languages. */
const half = (title: Localized, index: 0 | 1): Localized => ({
  en: title.en.split(/,\s*/)[index] ?? "",
  ar: title.ar.split(/[،,]\s*/)[index] ?? "",
});

/** Types the home cards do not cover but the landing page samples do (same photos and prices as there). */
const extra = (type: string, en: string, ar: string, priceEgp: number, unit: Localized): HomeCard => ({
  key: type,
  href: demoFilterHref(type),
  title: l(en, ar),
  src: `/preview/landing/marketplace/${type}-1.webp`,
  priceEgp,
  unit,
});

const extraCards = [
  extra("sheeboard", "Sheeboard, decorative", "شيبورد، ديكوري", 420, l("board", "لوح")),
  extra("cornice", "Cornices, Futec", "كرانيش، فيوتك", 280, l("bar", "عود")),
  extra("corner_trim", "Corner trims, decor", "زوايا، ديكور", 180, l("bar", "عود")),
];

export const demoProducts: DemoProduct[] = [...demoFlashCards, ...demoRecentCards, ...extraCards].flatMap((card) => {
  const category = CATEGORY_OF[card.key];
  return category ? [{ ...card, href: demoFilterHref(category), category, kind: half(card.title, 0), finish: half(card.title, 1) }] : [];
});

/** The finish as a query value; the English name is unique inside a category. */
export const finishParam = (finish: Localized) => finish.en.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The hover panel of each category: its products, their finishes, and the offers. */
export const demoMenus: Record<string, MenuColumn[]> = Object.fromEntries(
  demoCategories.map((category) => {
    const items = demoProducts.filter((p) => p.category === category.key);
    const offers = items.filter((p) => p.discountPct);
    const columns: MenuColumn[] = [
      { title: l("Products", "المنتجات"), links: items.map((p) => ({ label: p.title, href: `${category.href}&finish=${finishParam(p.finish)}` })) },
      { title: l("Colour and finish", "اللون والتشطيب"), links: items.map((p) => ({ label: p.finish, href: `${category.href}&finish=${finishParam(p.finish)}` })) },
      {
        title: l("Shop", "تسوق"),
        links: [
          { label: l("All in this category", "كل منتجات القسم"), href: category.href },
          ...(offers.length > 0 ? [{ label: l("Offers", "العروض"), href: `${category.href}&offers=1` }] : []),
        ],
      },
    ];
    // A type without sample products offers only its own page.
    return [category.key, columns.filter((c) => c.links.length > 0)];
  }),
);
