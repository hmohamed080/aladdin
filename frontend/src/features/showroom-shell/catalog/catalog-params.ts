import { normalizeSearchInput } from "@/lib/search/normalize";

export type ShowroomCatalogParams = {
  q?: string;
  /** A Marketplace category key (taxonomy), e.g. "walls". */
  category?: string;
  supplier?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Turns the raw URL into the filters the production `listCatalog` understands —
 * and nothing else. Unknown categories and malformed supplier ids are dropped rather than forwarded: the URL can only narrow what RLS
 * already shows, never smuggle a value into the query.
 */
export function parseShowroomCatalogParams(raw: {
  q?: string | string[];
  category?: string | string[];
  supplier?: string | string[];
}): ShowroomCatalogParams {
  const q = normalizeSearchInput(first(raw.q)) || undefined;
  const categoryRaw = first(raw.category);
  const category = categoryRaw && /^[a-z][a-z0-9_]{0,63}$/.test(categoryRaw) ? categoryRaw : undefined;
  const supplierRaw = first(raw.supplier);
  const supplier = supplierRaw && UUID.test(supplierRaw) ? supplierRaw : undefined;
  return { q, category, supplier };
}
