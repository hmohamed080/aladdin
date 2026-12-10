"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { requireShowroomContext } from "@/features/showroom-shell/context";
import { parseShowroomCatalogParams } from "@/features/showroom-shell/catalog/catalog-params";
import { loadUnifiedCatalogBatch, type UnifiedCatalogBatch } from "@/features/showroom-shell/catalog/unified-catalog-data";
import { PAGE_BATCH } from "@/lib/pagination/batches";

const MAX_OFFSET = 10_000;

export type UnifiedCatalogBatchResult = ({ ok: true } & UnifiedCatalogBatch) | { ok: false };

/**
 * "Show more" for Browse products: the next bounded batch for the given filters. The viewer's organization comes from the
 * session (never from the client) and the filters are re-validated by the same parser the URL goes through.
 */
export async function loadUnifiedCatalogBatchAction(
  raw: { q?: string; category?: string; supplier?: string },
  offset: number,
): Promise<UnifiedCatalogBatchResult> {
  if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) return { ok: false };
  try {
    const { supabase, org } = await requireShowroomContext();
    const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
    return { ok: true, ...(await loadUnifiedCatalogBatch(supabase, org.organizationId, parseShowroomCatalogParams(raw), offset, PAGE_BATCH, locale)) };
  } catch {
    return { ok: false };
  }
}
