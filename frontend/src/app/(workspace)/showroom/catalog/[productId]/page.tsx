import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { requireApprovedShowroomContext } from "@/features/showroom-shell/context";
import { SHOWROOM_GROUPS, SHOWROOM_ROOT, canNavigate } from "@/features/showroom-shell/navigation";
import { UnifiedProductDetail } from "@/features/showroom-shell/catalog/unified-product-detail";

export const dynamic = "force-dynamic";

export default async function ShowroomCatalogProductPage({ params }: { params: Promise<{ productId: string }> }) {
  const { supabase, org } = await requireApprovedShowroomContext();
  const item = SHOWROOM_GROUPS.flatMap((g) => g.items).find((entry) => entry.id === "catalog");
  if (!item || !canNavigate(item, org.capabilities)) notFound();
  const { productId } = await params;
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return (
    <UnifiedProductDetail
      supabase={supabase} orgId={org.organizationId} canManageSales={org.canManageSales} capabilities={org.capabilities}
      locale={locale} productId={productId} backHref={`${SHOWROOM_ROOT}/catalog`}
    />
  );
}
