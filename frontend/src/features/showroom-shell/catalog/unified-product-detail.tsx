import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import type { Database } from "@/types/database.types";
import type { Locale } from "@/lib/i18n/locales";
import { createTranslator } from "@/lib/i18n/translate";
import { SaveProductButton } from "@/features/commerce/save-product-button";
import { ProductMedia } from "@/features/commerce/product-media";
import { Badge } from "@/components/ui/primitives";
import { BadgeCheckIcon } from "@/components/ui/icons";
import { marketplacePrivateImageUrls } from "@/server/media/marketplace-public-images";

type Detail = {
  id: string; organization_id: string; name_ar: string; name_en: string; description_ar: string | null; description_en: string | null;
  brand: string | null; code: string | null; supplier_name: string; supplier_verified: boolean;
  type_name_ar: string; type_name_en: string; category_name_ar: string; category_name_en: string;
  attributes: { key: string; name_ar: string; name_en: string; value: unknown }[];
  variants: { id: string; sku: string; selling_unit: string }[];
};

/** The reader returns option KEYS; `names` maps this attribute's keys to their label. Free text and numbers pass through. */
const show = (v: unknown, names?: Map<string, string>): string =>
  Array.isArray(v) ? v.map((x) => show(x, names)).join(", ")
  : typeof v === "boolean" ? (v ? "✓" : "—")
  : v == null ? ""
  : (names?.get(String(v)) ?? String(v));

/**
 * Product detail over the UNIFIED product (ADR-0042), shared by every B2B surface: what a buyer may see (names, supplier, type,
 * attributes, SKUs, photos) and never a price or a stock level; the quantity is asked in the RFQ. A product that is hidden,
 * archived, pending review or outside the viewer's audience is absent from `b2b_catalog_product_get`, so it is a 404.
 */
export async function UnifiedProductDetail({
  supabase, orgId, canManageSales, capabilities, locale, productId, backHref,
}: {
  supabase: SupabaseClient<Database>;
  orgId: string;
  canManageSales: boolean;
  capabilities: readonly string[];
  locale: Locale;
  productId: string;
  backHref: string;
}) {
  const t = createTranslator(locale);
  const ar = locale === "ar";

  const { data } = await supabase.rpc("b2b_catalog_product_get", { p_org_id: orgId, p_product_id: productId });
  const product = (data ?? null) as Detail | null;
  if (!product) notFound();

  const [{ data: imgs }, { data: savedRows }, { data: definitions }] = await Promise.all([
    supabase.rpc("b2b_product_images", { p_product_ids: [product.id] }),
    supabase.rpc("saved_marketplace_products_for", { p_organization_id: orgId }),
    supabase
      .from("marketplace_attribute_definitions")
      .select("key, marketplace_attribute_options(key, name_ar, name_en)")
      .in("key", product.attributes.map((a) => a.key)),
  ]);
  const optionNames = new Map(
    (definitions ?? []).flatMap((d) =>
      d.marketplace_attribute_options.length
        ? [[d.key, new Map(d.marketplace_attribute_options.map((o) => [o.key, ar ? o.name_ar : o.name_en]))] as const]
        : [],
    ),
  );
  const rows = ((imgs ?? []) as { object_key: string; is_primary: boolean; sort_order: number; variant_id: string | null }[])
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  const urls = await marketplacePrivateImageUrls(supabase, rows.map((r) => r.object_key), "full");
  const images = rows.flatMap((r) => { const u = urls.get(r.object_key); return u ? [u] : []; });
  const saved = ((savedRows ?? []) as { id: string }[]).some((r) => r.id === product.id);

  const isOwnOrg = product.organization_id === orgId;
  const canRfq = !isOwnOrg && (canManageSales || capabilities.includes("rfq.create") || capabilities.includes("org.manage"));
  const name = ar ? product.name_ar : product.name_en;
  const description = ar ? product.description_ar : product.description_en;

  return (
    <div className="flex flex-col gap-md" data-testid="showroom-catalog-detail">
      <Link href={backHref} className="inline-flex items-center text-label text-fg-secondary hover:text-fg">
        <span aria-hidden="true" className="me-1 rtl:rotate-180">←</span>
        {t("showroomCatalog.detailBack")}
      </Link>
      <div className="grid gap-md tablet:grid-cols-2">
        <div className="flex flex-col gap-sm">
          <ProductMedia src={images[0] ?? null} alt={name} aspect="aspect-[4/3]" />
          {images.length > 1 ? (
            <ul className="grid grid-cols-4 gap-sm">
              {images.slice(1, 5).map((u) => <li key={u}><ProductMedia src={u} alt={name} aspect="aspect-square" /></li>)}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col gap-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{ar ? product.category_name_ar : product.category_name_en}</Badge>
            <span className="text-label text-fg-muted">{ar ? product.type_name_ar : product.type_name_en}</span>
          </div>
          <h1 className="text-title font-semibold text-fg" dir="auto">{name}</h1>
          <p className="inline-flex items-center gap-1 text-label text-fg-secondary">
            <span dir="auto">{product.supplier_name}</span>
            {product.supplier_verified ? <span className="text-success"><BadgeCheckIcon size={14} /></span> : null}
          </p>
          {product.brand ? <p className="text-label text-fg-muted" dir="auto">{product.brand}</p> : null}
          {product.code ? <p className="text-label text-fg-muted" dir="ltr">{product.code}</p> : null}
          {description ? <p className="text-body text-fg-secondary" dir="auto">{description}</p> : null}
          <div className="flex flex-wrap items-center gap-sm pt-2">
            {canRfq ? (
              <Link href={`/b2b/rfqs/new?product=${product.id}`} className="inline-flex h-10 items-center rounded-sm bg-accent-solid px-4 text-label font-medium text-on-accent">
                {t("engineerCatalog.requestQuote")}
              </Link>
            ) : null}
            {isOwnOrg ? null : <SaveProductButton unified orgId={orgId} productId={product.id} saved={saved} />}
          </div>
        </div>
      </div>
      {product.attributes.length > 0 ? (
        <dl className="grid gap-x-md gap-y-1 rounded-md border bg-surface p-md tablet:grid-cols-2">
          {product.attributes.map((a) => (
            <div key={a.key} className="flex gap-2 text-label">
              <dt className="text-fg-muted">{ar ? a.name_ar : a.name_en}:</dt>
              <dd className="text-fg" dir="auto">{show(a.value, optionNames.get(a.key))}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {product.variants.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="SKU">
          {product.variants.map((v) => <li key={v.id}><Badge tone="neutral"><span dir="ltr">{v.sku}</span></Badge></li>)}
        </ul>
      ) : null}
    </div>
  );
}
