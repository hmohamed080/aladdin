/**
 * Units of measurement fields (ADR-0040). The database stores every measurement in the canonical unit of its kind
 * (length = mm, weight = g, volume = ml); a unit here is only how the showroom types it and how the buyer reads it.
 */

type Unit = { code: string; factor: number; ar: string; en: string };

export const MEASUREMENT_UNITS: Record<string, readonly Unit[]> = {
  length: [
    { code: "cm", factor: 10, ar: "سم", en: "cm" },
    { code: "m", factor: 1000, ar: "م", en: "m" },
    { code: "in", factor: 25.4, ar: "بوصة", en: "in" },
    { code: "ft", factor: 304.8, ar: "قدم", en: "ft" },
  ],
  weight: [
    { code: "kg", factor: 1000, ar: "كجم", en: "kg" },
    { code: "lb", factor: 453.59237, ar: "رطل", en: "lb" },
    { code: "l", factor: 1000, ar: "لتر", en: "L" },
  ],
  volume: [
    { code: "ml", factor: 1, ar: "مل", en: "ml" },
    { code: "l", factor: 1000, ar: "لتر", en: "L" },
    { code: "gal", factor: 3785.411784, ar: "جالون", en: "gal" },
  ],
};

/** Attribute key → unit code, for one product (all its variants read a field in the same unit). */
export type UnitMap = Record<string, string>;

export function findUnit(kind: string | null | undefined, code: string | undefined): Unit | undefined {
  return kind && code ? MEASUREMENT_UNITS[kind]?.find((u) => u.code === code) : undefined;
}

/** The unit a field starts with when none was chosen: cm, kg, litres. */
export function defaultUnit(kind: string): string {
  if (kind === "length") return "cm";
  return kind === "weight" ? "kg" : "l";
}

/** What the database stores (four decimals, like its column). An unknown unit leaves the number as it is. */
export function toCanonical(value: number, kind: string | null | undefined, code: string | undefined): number {
  const unit = findUnit(kind, code);
  return unit ? Number((value * unit.factor).toFixed(4)) : value;
}

export function fromCanonical(value: number, kind: string | null | undefined, code: string | undefined): number {
  const unit = findUnit(kind, code);
  return unit ? Number((value / unit.factor).toFixed(6)) : value;
}
