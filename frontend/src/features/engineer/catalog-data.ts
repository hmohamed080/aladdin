import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Locale } from "@/lib/i18n/locales";
import { loadEngineerCollections } from "@/server/queries/engineer-collections";
import { loadUnifiedCatalogBatch, type UnifiedCatalogBatch } from "@/features/showroom-shell/catalog/unified-catalog-data";
import type { ShowroomCatalogParams } from "@/features/showroom-shell/catalog/catalog-params";

/**
 * One bounded batch of the catalog for an ENGINEER: the same unified-product rows, filters, images and batch shape the showroom's
 * "Browse products" uses (ADR-0042), for a viewer with no organization: nothing is excluded as "your own products", and
 * "saved" comes from the engineer's personal collection instead of an organization's list.
 */
export async function loadEngineerCatalogBatch(
  supabase: SupabaseClient<Database>,
  params: ShowroomCatalogParams,
  offset: number,
  limit: number,
  locale: Locale,
): Promise<UnifiedCatalogBatch> {
  const [batch, collections] = await Promise.all([
    loadUnifiedCatalogBatch(supabase, null, params, offset, limit, locale),
    loadEngineerCollections(),
  ]);
  const saved = new Set((collections.find((c) => c.kind === "saved")?.entries ?? []).filter((e) => e.type === "product").map((e) => e.id));
  return { ...batch, savedIds: batch.products.map((p) => p.id).filter((id) => saved.has(id)) };
}
