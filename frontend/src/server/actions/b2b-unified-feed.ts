"use server";

import { getPageContext } from "@/server/queries/page-context";
import { parseShowroomCatalogParams } from "@/features/showroom-shell/catalog/catalog-params";
import { loadUnifiedCatalogBatch } from "@/features/showroom-shell/catalog/unified-catalog-data";
import type { UnifiedCatalogBatchResult } from "@/server/actions/unified-catalog-feed";
import { PAGE_BATCH } from "@/lib/pagination/batches";

const MAX_OFFSET = 10_000;

async function batch(raw: { q?: string; category?: string; supplier?: string }, offset: number, savedOnly: boolean): Promise<UnifiedCatalogBatchResult> {
  if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) return { ok: false };
  try {
    const ctx = await getPageContext();
    if (!ctx) return { ok: false };
    return { ok: true, ...(await loadUnifiedCatalogBatch(ctx.supabase, ctx.org.organizationId, parseShowroomCatalogParams(raw), offset, PAGE_BATCH, ctx.locale, savedOnly)) };
  } catch {
    return { ok: false };
  }
}

/** "Show more" for the B2B workspace's Browse products (any business account; the organization comes from the session). */
export async function loadB2bCatalogBatchAction(raw: { q?: string; category?: string; supplier?: string }, offset: number) {
  return batch(raw, offset, false);
}

/** "Show more" for the B2B workspace's Saved products. */
export async function loadB2bSavedBatchAction(raw: { q?: string; category?: string }, offset: number) {
  return batch(raw, offset, true);
}
