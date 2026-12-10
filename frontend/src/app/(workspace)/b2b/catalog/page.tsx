import { cookies } from "next/headers";
import { getPageContext } from "@/server/queries/page-context";
import { SearchIcon } from "@/components/ui/icons";
import { getMessages } from "@/lib/i18n/translate";
import { PageHeader } from "@/components/ui/workspace-layout";
import { FilterBar } from "@/components/ui/filter-bar";
import { StatePanel } from "@/components/ui/primitives";
import { CATALOG_VIEW_COOKIE, resolveCatalogView } from "@/lib/ui/catalog-view";
import { PAGE_BATCH } from "@/lib/pagination/batches";
import { loadProductTypeSchemas } from "@/server/queries/marketplace-seller-catalog";
import { parseShowroomCatalogParams } from "@/features/showroom-shell/catalog/catalog-params";
import { loadUnifiedCatalogBatch } from "@/features/showroom-shell/catalog/unified-catalog-data";
import { UnifiedCatalogResults } from "@/features/showroom-shell/catalog/unified-catalog-results";
import { loadB2bCatalogBatchAction } from "@/server/actions/b2b-unified-feed";

export const dynamic = "force-dynamic";

/**
 * Browse Products — the cross-tenant catalog of UNIFIED products (ADR-0042): approved by the platform team, shown by their
 * supplier, inside the product's audience. `supplier` narrows to one business (how the Suppliers directory hands off); the
 * database decides what is visible and the filters can only narrow it.
 */
export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; supplier?: string }>;
}) {
  const ctx = await getPageContext();
  if (!ctx) return null;
  const { supabase, org, locale } = ctx;
  const m = getMessages(locale);
  const params = parseShowroomCatalogParams(await searchParams);
  const view = resolveCatalogView((await cookies()).get(CATALOG_VIEW_COOKIE)?.value);

  const [batch, schemas] = await Promise.all([
    loadUnifiedCatalogBatch(supabase, org.organizationId, params, 0, PAGE_BATCH, locale),
    loadProductTypeSchemas(supabase),
  ]);
  const categories = [...new Map(schemas.map((s) => [s.categoryKey, locale === "ar" ? s.categoryNameAr : s.categoryNameEn])).entries()];
  const supplierName = params.supplier ? (batch.products[0]?.supplierName ?? null) : null;
  const filterKey = JSON.stringify([params.q ?? "", params.category ?? "", params.supplier ?? ""]);

  return (
    <div className="pb-16 tablet:pb-0">
      <PageHeader locale={locale} Icon={SearchIcon} title={m.commerce.catalog.title} subtitle={supplierName ?? m.commerce.catalog.subtitle} count={batch.total} />
      <FilterBar
        basePath="/b2b/catalog"
        search={{ name: "q", value: params.q ?? "", placeholder: m.commerce.catalog.searchPlaceholder }}
        selects={[
          {
            name: "category",
            label: m.commerce.fields.category,
            value: params.category ?? "",
            anyLabel: m.commerce.catalog.allCategories,
            options: categories.map(([value, label]) => ({ value, label })),
          },
        ]}
      />
      {batch.products.length === 0 ? (
        <StatePanel icon={<SearchIcon size={22} />} title={m.commerce.catalog.emptyTitle} body={m.commerce.catalog.emptyBody} />
      ) : (
        <UnifiedCatalogResults
          key={filterKey}
          products={batch.products}
          total={batch.total}
          filters={{ q: params.q, category: params.category, supplier: params.supplier }}
          orgId={org.organizationId}
          savedIds={batch.savedIds}
          initialView={view}
          imageUrls={batch.imageUrls}
          detailBase="/b2b/catalog"
          loadMore={loadB2bCatalogBatchAction}
        />
      )}
    </div>
  );
}
