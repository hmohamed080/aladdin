import type { Locale } from "../marketplace-types";
import { fmtNum, liveCopy } from "./live-copy";
import type { AttrValue, PublicAttribute, PublicProduct } from "./public-contract";
import { findUnit, fromCanonical, type UnitMap } from "../units";

/** A bilingual name in the shown language, falling back to the other one when it is empty. */
export function labelOf(o: { name_ar: string; name_en: string }, locale: Locale): string {
  return (locale === "ar" ? o.name_ar : o.name_en) || o.name_ar || o.name_en;
}

/**
 * Measurements are stored in the canonical unit of their kind (length = mm, weight = g, volume = ml) and carry NO
 * display unit, so printing the raw number gave a bare, meaningless value (the «II» dimension bug).
 */
function measurementText(v: number, kind: string | null, locale: Locale, chosen?: string): string | null {
  const ar = locale === "ar";
  const unit = findUnit(kind, chosen);
  if (unit) return `${fmtNum(fromCanonical(v, kind, chosen), locale)} ${ar ? unit.ar : unit.en}`;
  if (kind === "length") return `${fmtNum(v / 10, locale)} ${ar ? "سم" : "cm"}`;
  if (kind === "weight") return v >= 1000 ? `${fmtNum(v / 1000, locale)} ${ar ? "كجم" : "kg"}` : `${fmtNum(v, locale)} ${ar ? "جم" : "g"}`;
  if (kind === "volume") return v >= 1000 ? `${fmtNum(v / 1000, locale)} ${ar ? "لتر" : "L"}` : `${fmtNum(v, locale)} ${ar ? "مل" : "ml"}`;
  return null;
}

/** The shown text of one attribute value (option name, number with its unit, yes/no, free text). */
export function attributeText(a: PublicAttribute, locale: Locale): string {
  const v: AttrValue = a.value;
  const t = liveCopy[locale];
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? t.yes : t.no;
  if (typeof v === "number") {
    if (a.data_type === "measurement") {
      const m = measurementText(v, a.unit_kind, locale, a.display_unit);
      if (m) return m;
    }
    const unit = locale === "ar" ? a.unit_ar : a.unit_en;
    return unit ? `${fmtNum(v, locale)} ${unit}` : fmtNum(v, locale);
  }
  if (typeof v === "string") return v;
  return labelOf(v, locale);
}

/** The product with each measurement marked with the unit its showroom chose. */
export function withUnits(product: PublicProduct, units: UnitMap): PublicProduct {
  const mark = (list: PublicAttribute[]) => list.map((a) => (units[a.key] ? { ...a, display_unit: units[a.key] } : a));
  return { ...product, attributes: mark(product.attributes), variants: product.variants.map((v) => ({ ...v, attributes: mark(v.attributes) })) };
}

/** The swatch colour of an option-valued attribute (e.g. a colour), when it has one. */
export function attributeSwatch(a: PublicAttribute): string | null {
  const v = a.value;
  return v !== null && typeof v === "object" ? v.swatch_hex : null;
}

/** A stated warranty in words: whole years where the months make them, and "no warranty" for 0. */
export function warrantyText(months: number, locale: Locale): string {
  if (months === 0) return locale === "ar" ? "بدون ضمان" : "No warranty";
  const years = months % 12 === 0;
  const n = years ? months / 12 : months;
  if (locale === "en") return `${n}-${years ? "year" : "month"} warranty`;
  const [one, two, few, many] = years ? ["سنة", "سنتين", "سنوات", "سنة"] : ["شهر", "شهرين", "أشهر", "شهرًا"];
  return `ضمان ${n === 1 ? one : n === 2 ? two : `${fmtNum(n, "ar")} ${n <= 10 ? few : many}`}`;
}
