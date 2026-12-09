import { getPageContext } from "@/server/queries/page-context";
import { UnifiedProductDetail } from "@/features/showroom-shell/catalog/unified-product-detail";

export const dynamic = "force-dynamic";

export default async function CatalogProductPage({ params }: { params: Promise<{ productId: string }> }) {
  const ctx = await getPageContext();
  if (!ctx) return null;
  const { supabase, org, locale } = ctx;
  const { productId } = await params;
  return (
    <UnifiedProductDetail
      supabase={supabase} orgId={org.organizationId} canManageSales={org.canManageSales} capabilities={org.capabilities}
      locale={locale} productId={productId} backHref="/b2b/catalog"
    />
  );
}
