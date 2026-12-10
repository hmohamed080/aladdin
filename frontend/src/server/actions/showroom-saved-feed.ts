"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { requireShowroomContext } from "@/features/showroom-shell/context";
import { loadUnifiedCatalogBatch } from "@/features/showroom-shell/catalog/unified-catalog-data";
import { parseShowroomCatalogParams } from "@/features/showroom-shell/catalog/catalog-params";
import type { UnifiedCatalogBatchResult } from "@/server/actions/unified-catalog-feed";
import { PAGE_BATCH } from "@/lib/pagination/batches";

const MAX_OFFSET = 10_000;

export type ShowroomSavedBatchResult = UnifiedCatalogBatchResult;

/**
 * "Show more" for the showroom Saved Products page: the next bounded batch of the ACTIVE organization's shortlist
 * (unified products, ADR-0042). The organization comes from the session; the filters pass the same parser the URL does.
 */
export async function loadShowroomSavedBatchAction(raw: { q?: string; category?: string }, offset: number): Promise<ShowroomSavedBatchResult> {
  if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) return { ok: false };
  try {
    const { supabase, org } = await requireShowroomContext();
    const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
    return { ok: true, ...(await loadUnifiedCatalogBatch(supabase, org.organizationId, parseShowroomCatalogParams(raw), offset, PAGE_BATCH, locale, true)) };
  } catch {
    return { ok: false };
  }
}
