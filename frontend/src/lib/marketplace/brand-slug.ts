/**
 * The address of a brand. A brand is the free text a seller typed on the product; its slug is what the catalogue
 * filters on and what appears in `/market/<brand>`. It mirrors `app.marketplace_brand_slug` in the database exactly:
 * lower case, every run of characters other than a-z and 0-9 becomes one hyphen, hyphens at the ends are dropped.
 * A brand with nothing a-z or 0-9 in it (Arabic only) has no slug: it is shown as text and is not a link.
 */
export const BRAND_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function brandSlug(brand: string | null | undefined): string | null {
  const slug = (brand ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug === "" ? null : slug;
}

/** The brands of an address or a query, validated, de-duplicated and in the one canonical (alphabetical) order. */
export function canonicalBrands(raw: readonly string[]): string[] {
  return [...new Set(raw.filter((b) => b.length <= 80 && BRAND_SLUG_RE.test(b)))].sort().slice(0, 12);
}
