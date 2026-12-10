import { useLocalEngineerSamples as getLocalEngineerSamples } from "@/features/engineer/sample-content";
import { listOrganizations } from "@/server/queries/directory";
import { cookies } from "next/headers";
import { requireEngineer } from "@/server/queries/engineer";
import { getCatalogProduct, type CatalogRow } from "@/server/queries/commerce";

/** Marketplace selling unit -> request unit (mirrors `app.marketplace_product_rfq_unit`). */
const UNIFIED_UNIT: Record<string, string> = { roll: "roll", board: "sheet", linear_meter: "linear_meter", square_meter: "square_meter", pack: "pack" };
import { RequestComposer } from "@/features/engineer/request-composer";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { UNIFIED_TYPE_TO_CANONICAL_CATEGORY } from "@/features/commerce/constants";
import { isUuid } from "@/features/purchase-requests/model";
export const dynamic = "force-dynamic";
export default async function NewRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; supplier?: string }>;
}) {
  const { supabase } = await requireEngineer();
  const { product: productId, supplier } = await searchParams;
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  // A unified product (ADR-0042) first, then the legacy one. The request line only needs its name, code, supplier and unit.
  const { data: unified } = productId && isUuid(productId) ? await supabase.rpc("b2b_catalog_product_get", { p_product_id: productId }) : { data: null };
  const u = (unified ?? null) as { id: string; organization_id: string; name_ar: string; name_en: string; code: string | null; type_key: string; variants: Array<{ selling_unit: string }> } | null;
  const product: CatalogRow | null = u
    ? ({
        id: u.id, organization_id: u.organization_id, name: locale === "en" ? u.name_en : u.name_ar, sku: u.code,
        unit: UNIFIED_UNIT[u.variants[0]?.selling_unit ?? ""] ?? "piece", category_code: UNIFIED_TYPE_TO_CANONICAL_CATEGORY[u.type_key] ?? null,
      } as unknown as CatalogRow)
    : productId && isUuid(productId)
      ? await getCatalogProduct(supabase, null, productId)
      : null;
  const showrooms = (
    await listOrganizations(supabase, { types: ["showroom_dealer"] })
  ).flatMap((s) => (s.id ? [{ id: s.id, name: s.name ?? "" }] : []));
  const selected = supplier ?? product?.organization_id;
  return (
    <div lang={locale}>
      <RequestComposer
        sample={getLocalEngineerSamples()}
        product={product}
        showrooms={showrooms}
        context={{
          location: "",
          showroomIds:
            selected && showrooms.some((s) => s.id === selected)
              ? [selected]
              : [],
        }}
      />
    </div>
  );
}

