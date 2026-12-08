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
