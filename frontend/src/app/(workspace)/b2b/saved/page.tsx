import { cookies } from "next/headers";
import Link from "next/link";
import { getPageContext } from "@/server/queries/page-context";
import { BookmarkIcon } from "@/components/ui/icons";
import { getMessages } from "@/lib/i18n/translate";
import { PageHeader } from "@/components/ui/workspace-layout";
import { StatePanel } from "@/components/ui/primitives";
import { CATALOG_VIEW_COOKIE, resolveCatalogView } from "@/lib/ui/catalog-view";
import { PAGE_BATCH } from "@/lib/pagination/batches";
import { parseShowroomCatalogParams } from "@/features/showroom-shell/catalog/catalog-params";
import { loadUnifiedCatalogBatch } from "@/features/showroom-shell/catalog/unified-catalog-data";
import { UnifiedCatalogResults } from "@/features/showroom-shell/catalog/unified-catalog-results";
import { loadB2bSavedBatchAction } from "@/server/actions/b2b-unified-feed";

export const dynamic = "force-dynamic";

/**
 * Saved Products — the buying team's shared shortlist of UNIFIED products (ADR-0042).
 *
 * Owned by the ORGANIZATION, not the individual: when a buyer shortlists a product, their colleague sees it too, because
 * purchasing in a business is a team activity. A saved product that stops being visible to B2B drops out of the list.
 */
export default async function SavedProductsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const ctx = await getPageContext();
  if (!ctx) return null;
  const { supabase, org, locale } = ctx;
  const m = getMessages(locale);
  const params = parseShowroomCatalogParams(await searchParams);
  const view = resolveCatalogView((await cookies()).get(CATALOG_VIEW_COOKIE)?.value);
  const batch = await loadUnifiedCatalogBatch(supabase, org.organizationId, { category: params.category }, 0, PAGE_BATCH, locale, true);

  return (
    <div className="flex flex-col gap-lg pb-16 tablet:pb-0">
      <PageHeader locale={locale} Icon={BookmarkIcon} title={m.saved.title} subtitle={m.saved.subtitle} count={batch.total} />
      {batch.products.length === 0 ? (
        <StatePanel
          icon={<BookmarkIcon size={22} />}
          title={m.saved.emptyTitle}
          body={m.saved.emptyBody}
          action={<Link href="/b2b/catalog" className="text-label font-medium text-accent hover:underline">{m.saved.browse}</Link>}
        />
      ) : (
        <UnifiedCatalogResults
          key={`${params.category ?? ""}|${batch.products.map((p) => p.id).join(",")}`}
          savedOnly
          products={batch.products}
          total={batch.total}
          filters={{ category: params.category }}
          orgId={org.organizationId}
          savedIds={batch.savedIds}
          initialView={view}
          imageUrls={batch.imageUrls}
          detailBase="/b2b/catalog"
          loadMore={loadB2bSavedBatchAction}
        />
      )}
    </div>
  );
}
