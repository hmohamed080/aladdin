/**
 * The public link of a Marketplace product: `/market/products/<type>/<code>`. The code (`AL-7K3Q9`) alone identifies the
 * product; the type keys in front of it (more of them when the catalogue grows a deeper tree) are for people and are
 * corrected by the page when they do not match.
 */
export const PRODUCT_CODE_RE = /^AL-[2-9A-HJ-NP-Z]{5}$/i;

export function productLinkPath(path: readonly string[], code: string): string {
  return `/market/products/${[...path, code].map(encodeURIComponent).join("/")}`;
}

/** The full link, built on the origin the seller is looking at (the site's own address). */
export function productLinkUrl(origin: string, path: readonly string[], code: string): string {
  return `${origin.replace(/\/+$/, "")}${productLinkPath(path, code)}`;
}

/** A product's own page: `/market/<type>/<slug>`. Without a type the old address is used, which redirects there. */
export function productPagePath(slug: string, typeKey?: string | null): string {
  return typeKey ? `/market/${encodeURIComponent(typeKey)}/${slug}` : `/market/products/${slug}`;
}

export function withQuery(path: string, searchParams: Record<string, string | undefined>): string {
  const query = new URLSearchParams(Object.entries(searchParams).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  return query ? `${path}?${query}` : path;
}

const TYPE_KEY = /^[a-z0-9_]{1,64}$/;

/**
 * The catalogue: `/market`, or `/market/<type>` for one product type. The type is part of the path, never a query.
 * Categories have no page of their own, so `category` is dropped. Every other filter stays in the query.
 */
export function catalogPath(query: URLSearchParams | string = "", hash = ""): string {
  const sp = new URLSearchParams(query);
  const type = sp.get("type") ?? "";
  sp.delete("type");
  sp.delete("category");
  const rest = sp.toString();
  return `/market${TYPE_KEY.test(type) ? `/${type}` : ""}${rest ? `?${rest}` : ""}${hash}`;
}
