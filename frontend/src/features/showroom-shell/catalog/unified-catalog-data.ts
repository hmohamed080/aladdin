import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Locale } from "@/lib/i18n/locales";
import { marketplacePrivateImageUrls } from "@/server/media/marketplace-public-images";
import type { ShowroomCatalogParams } from "./catalog-params";

/** One product card of Browse products (the unified product, ADR-0042): discovery data only, never a price. */
export type UnifiedCatalogCard = {
  id: string;
  organizationId: string;
  name: string;
  code: string | null;
  brand: string | null;
  supplierName: string;
  supplierVerified: boolean;
  categoryLabel: string;
  typeLabel: string;
};

export type UnifiedCatalogBatch = {
  products: UnifiedCatalogCard[];
  total: number;
  /** Product id -> card-size image URL for THIS batch. */
  imageUrls: Record<string, string>;
  /** The products of THIS batch the organization has saved. */
  savedIds: string[];
};

type Item = {
  id: string; organization_id: string; name_ar: string; name_en: string; brand: string | null; code: string | null;
  supplier_name: string; supplier_verified: boolean; type_name_ar: string; type_name_en: string;
  category_name_ar: string; category_name_en: string; cover_key: string | null;
};

/**
 * One bounded batch of "Browse products": the products visible to the viewer's organization in B2B (approved by the platform
 * team, shown by their supplier, inside the product's audience, supplier live), the caller's own excluded in the query.
 * The first batch (server render) and every "Show more" (server action) go through here.
 */
export async function loadUnifiedCatalogBatch(
  supabase: SupabaseClient<Database>,
  orgId: string | null,
  params: ShowroomCatalogParams,
  offset: number,
  limit: number,
  locale: Locale,
  savedOnly = false,
): Promise<UnifiedCatalogBatch> {
  const { data } = await supabase.rpc("b2b_catalog_page", {
    p_org_id: orgId ?? undefined,
    p_query: params.q,
    p_category: params.category,
    p_supplier: params.supplier,
    p_limit: limit,
    p_offset: offset,
    p_saved_only: savedOnly,
  });
  const page = (data ?? null) as { total?: number; items?: Item[] } | null;
  const items = page?.items ?? [];
  const ids = items.map((i) => i.id);
  const [urls, saved] = await Promise.all([
    marketplacePrivateImageUrls(supabase, items.map((i) => i.cover_key).filter((k): k is string => Boolean(k)), "card"),
    ids.length && orgId
      ? supabase.rpc("saved_marketplace_products_for", { p_organization_id: orgId })
      : Promise.resolve({ data: [] as { id: string }[] }),
  ]);
  const savedAll = new Set(((saved.data ?? []) as { id: string }[]).map((r) => r.id));
  const ar = locale === "ar";
  const imageUrls: Record<string, string> = {};
  const products = items.map((i): UnifiedCatalogCard => {
    const url = i.cover_key ? urls.get(i.cover_key) : undefined;
    if (url) imageUrls[i.id] = url;
    return {
      id: i.id,
      organizationId: i.organization_id,
      name: ar ? i.name_ar : i.name_en,
      code: i.code,
      brand: i.brand,
      supplierName: i.supplier_name,
      supplierVerified: i.supplier_verified,
      categoryLabel: ar ? i.category_name_ar : i.category_name_en,
      typeLabel: ar ? i.type_name_ar : i.type_name_en,
    };
  });
  return { products, total: Number(page?.total ?? 0), imageUrls, savedIds: ids.filter((id) => savedAll.has(id)) };
}
