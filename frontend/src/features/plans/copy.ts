import type { Locale } from "@/lib/i18n/locales";

/** The page's own words. Everything an Admin edits comes from the plans document instead. */
const ar = {
  heading: "الباقات والاشتراكات",
  soon: "قريبًا",
  start: "ابدأ الآن",
  plans: "الباقات",
  feature: "الميزة",
  search: "ابحث عن ميزة",
  noMatch: "لا توجد ميزة بهذا الاسم",
  unlimited: "غير محدود",
  upTo: (n: number) => `حتى ${n}`,
  yes: "متاحة",
  no: "غير متاحة",
};
const en: typeof ar = {
  heading: "Plans and subscriptions",
  soon: "Coming soon",
  start: "Get started",
  plans: "Plans",
  feature: "Feature",
  search: "Search features",
  noMatch: "No feature has that name",
  unlimited: "Unlimited",
  upTo: (n: number) => `Up to ${n}`,
  yes: "Included",
  no: "Not included",
};

export const plansCopy = (locale: Locale) => (locale === "en" ? en : ar);
