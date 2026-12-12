import { canonicalBrands } from "@/lib/marketplace/brand-slug";

/**
 * A product's public address is `/market/<type>/<slug>/p`, and the link a seller shares is `/market/<code>/p`: the code
 * (`AL-7K3Q9`) alone identifies the product, and the page moves a code to the slug address.
 */
export const PRODUCT_CODE_RE = /^AL-[2-9A-HJ-NP-Z]{5}$/i;

/** A product's own page: `/market/<type>/<slug>/p`. Without a type it is `/market/<slug>/p`, which moves there. */
export function productPagePath(slug: string, typeKey?: string | null): string {
  return `/market${typeKey ? `/${encodeURIComponent(typeKey)}` : ""}/${encodeURIComponent(slug)}/p`;
}

/** The shareable link by code, built on the origin the seller is looking at (the site's own address). */
export function productLinkPath(code: string): string {
  return `/market/${encodeURIComponent(code)}/p`;
}

export function productLinkUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}${productLinkPath(code)}`;
}

export function withQuery(path: string, searchParams: Record<string, string | undefined>): string {
  const query = new URLSearchParams(Object.entries(searchParams).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  return query ? `${path}?${query}` : path;
}

const TYPE_KEY = /^[a-z0-9_]{1,64}$/;

/**
 * The catalogue: `/market`, `/market/<type>`, `/market/<brand>/<brand>` or `/market/<type>/<brand>/<brand>`. The type and the
 * brands are part of the path (brands in alphabetical order, as in Noon), never a query. Categories have no page of their
 * own, so `category` is dropped. Every other filter stays in the query.
 */
export function catalogPath(query: URLSearchParams | string = "", hash = ""): string {
  const sp = new URLSearchParams(query);
  const type = sp.get("type") ?? "";
  const brands = canonicalBrands((sp.get("brand") ?? "").split(","));
  sp.delete("type");
  sp.delete("category");
  sp.delete("brand");
  const rest = sp.toString();
  const segments = [...(TYPE_KEY.test(type) ? [type] : []), ...brands];
  return `/market${segments.map((s) => `/${s}`).join("")}${rest ? `?${rest}` : ""}${hash}`;
}
