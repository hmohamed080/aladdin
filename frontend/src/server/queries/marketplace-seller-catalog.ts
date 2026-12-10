import "server-only";

import type { UnitMap } from "@/features/marketplace/units";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { marketplacePrivateImageUrls } from "@/server/media/marketplace-public-images";
import { DELIVERY_MISSING_CODES, type AttributeDataType, type ProductTypeSchema, type StoreSetup } from "@/features/marketplace/seller/form-model";

type Client = SupabaseClient<Database>;

/**
 * Every active product type with the fields the DATABASE defines for it
 * (`marketplace_product_type_attributes`), in the type's own order. Read under
 * the caller's session: the taxonomy is readable reference data.
 */
export async function loadProductTypeSchemas(supabase: Client): Promise<ProductTypeSchema[]> {
  const [{ data: types }, { data: mappings }] = await Promise.all([
    supabase
      .from("marketplace_product_types")
      .select("id, key, name_ar, name_en, sort_order, marketplace_categories!inner(key, name_ar, name_en, is_active)")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("marketplace_product_type_attributes")
      .select(
        "product_type_id, level, is_required, sort_order, name_ar_override, name_en_override, " +
          "marketplace_attribute_definitions!inner(key, name_ar, name_en, data_type, unit_kind, display_unit_ar, display_unit_en, is_active, " +
          "marketplace_attribute_options(key, name_ar, name_en, swatch_hex, is_active, sort_order))",
      )
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  type Mapping = {
    product_type_id: string;
    level: "product" | "variant";
    is_required: boolean;
    name_ar_override: string | null;
    name_en_override: string | null;
    marketplace_attribute_definitions: {
      key: string;
      name_ar: string;
      name_en: string;
      data_type: string;
      unit_kind: string | null;
      display_unit_ar: string | null;
      display_unit_en: string | null;
      is_active: boolean;
      marketplace_attribute_options: { key: string; name_ar: string; name_en: string; swatch_hex: string | null; is_active: boolean; sort_order: number }[];
    };
  };
  const rows = ((mappings ?? []) as unknown as Mapping[]).filter((m) => m.marketplace_attribute_definitions.is_active);

  return (types ?? [])
    .filter((t) => (t.marketplace_categories as unknown as { is_active: boolean }).is_active)
    .map((t) => {
      const cat = t.marketplace_categories as unknown as { key: string; name_ar: string; name_en: string };
      return {
        key: t.key,
        nameAr: t.name_ar,
        nameEn: t.name_en,
        categoryKey: cat.key,
        categoryNameAr: cat.name_ar,
        categoryNameEn: cat.name_en,
        fields: rows
          .filter((m) => m.product_type_id === t.id)
          .map((m) => {
            const d = m.marketplace_attribute_definitions;
            return {
              key: d.key,
              nameAr: m.name_ar_override ?? d.name_ar,
              nameEn: m.name_en_override ?? d.name_en,
              dataType: d.data_type as AttributeDataType,
              unitKind: d.unit_kind,
              unitAr: d.display_unit_ar,
              unitEn: d.display_unit_en,
              level: m.level,
              required: m.is_required,
              options: d.marketplace_attribute_options
                .filter((o) => o.is_active)
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((o) => ({ key: o.key, nameAr: o.name_ar, nameEn: o.name_en, swatchHex: o.swatch_hex })),
            };
          }),
      };
    });
}

export type SellerProductImage = {
  id: string;
  variantId: string | null;
  objectKey: string;
  sortOrder: number;
  isPrimary: boolean;
  status: "pending" | "verified" | "rejected";
  uploadState: "awaiting_upload" | "confirmed";
  url: string | null;
};

export type ReviewState = "approved" | "pending_review" | "rejected" | "no_image";

export type PublicationState = {
  status: string;
  lowStockThreshold: number;
  reviewState: ReviewState;
  paymentReady: boolean;
  deliveryReady: boolean;
  listed: boolean;
  canPublish: boolean;
};

export type SellerProductDetail = {
  id: string;
  organizationId: string;
  productTypeKey: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  brand: string | null;
  externalRef: string | null;
  slug: string;
  status: "draft" | "published" | "unpublished" | "archived";
  attributes: Record<string, unknown>;
  variants: {
    id: string;
    sku: string;
    selling_unit: string;
    price_egp: number | null;
    status: "active" | "inactive";
    attributes: Record<string, unknown>;
    stock: { location_id: string; location_name_ar: string; location_name_en: string; location_active: boolean; on_hand: number; reserved: number; available: number }[];
  }[];
  images: SellerProductImage[];
  blockers: string[];
  /** "Made to order, not returnable" (saved by its own seller RPC). */
  nonReturnable?: boolean;
  /** Facts that drive the required fields and the Publish button (no blocker list is ever shown). */
  publication: PublicationState | null;
  /** Images the seller removed whose bytes are not confirmed deleted yet (retryable). */
  pendingRemovals: { imageId: string; variantId: string | null }[];
};

export type SellerProductLink = { code: string; path: string[] };

/** The parts of the product's public link (its automatic code and its type path); null when the RPC refuses. */
export async function loadSellerProductLink(supabase: Client, productId: string): Promise<SellerProductLink | null> {
  const { data, error } = await supabase.rpc("marketplace_seller_product_link", { p_product_id: productId });
  const r = data as { code?: unknown; path?: unknown } | null;
  if (error || !r || typeof r.code !== "string" || !Array.isArray(r.path)) return null;
  return { code: r.code, path: r.path.map(String) };
}

/** The seller''s own product for editing (the RPC enforces membership), with short-lived image URLs. */
export async function loadSellerProduct(supabase: Client, productId: string): Promise<SellerProductDetail | null> {
  const { data, error } = await supabase.rpc("marketplace_seller_product_get", { p_product_id: productId });
  if (error || !data) return null;
  const p = data as Record<string, unknown>;
  const rawImages = (p.images ?? []) as {
    id: string;
    variant_id: string | null;
    object_key: string;
    sort_order: number;
    is_primary: boolean;
    status: SellerProductImage["status"];
    upload_state: SellerProductImage["uploadState"];
  }[];
  const confirmedKeys = rawImages.filter((i) => i.upload_state === "confirmed").map((i) => i.object_key);
  // Card size through the media Worker (or /api/media): every read re-checks the caller's membership.
  const urls = await marketplacePrivateImageUrls(supabase, confirmedKeys, "card");
  return {
    id: String(p.id),
    organizationId: String(p.organization_id),
    productTypeKey: String(p.product_type_key),
    nameAr: String(p.name_ar),
    nameEn: String(p.name_en),
    descriptionAr: (p.description_ar as string | null) ?? null,
    descriptionEn: (p.description_en as string | null) ?? null,
    brand: (p.brand as string | null) ?? null,
    externalRef: (p.external_ref as string | null) ?? null,
    slug: String(p.slug),
    status: p.status as SellerProductDetail["status"],
    attributes: (p.attributes ?? {}) as Record<string, unknown>,
    nonReturnable: p.non_returnable === true,
    variants: (p.variants ?? []) as SellerProductDetail["variants"],
    images: rawImages.map((i) => ({
      id: i.id,
      variantId: i.variant_id,
      objectKey: i.object_key,
      sortOrder: i.sort_order,
      isPrimary: i.is_primary,
      status: i.status,
      uploadState: i.upload_state,
      url: urls.get(i.object_key) ?? null,
    })),
    blockers: (p.blockers ?? []) as string[],
    publication: await loadPublicationState(supabase, productId),
    pendingRemovals: await loadPendingRemovals(supabase, productId),
  };
}

/** The organization's active stock locations (RLS: members only). */
export async function loadStockLocations(supabase: Client, organizationId: string) {
  const { data } = await supabase
    .from("marketplace_stock_locations")
    .select("id, name_ar, name_en")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .order("created_at");
  return data ?? [];
}

async function loadPendingRemovals(supabase: Client, productId: string): Promise<SellerProductDetail["pendingRemovals"]> {
  const { data } = await supabase.rpc("marketplace_seller_images_pending_removal", { p_product_id: productId });
  return ((data ?? []) as { image_id: string; variant_id: string | null }[]).map((r) => ({ imageId: r.image_id, variantId: r.variant_id }));
}

async function loadPublicationState(supabase: Client, productId: string): Promise<PublicationState | null> {
  const { data, error } = await supabase.rpc("marketplace_seller_product_publication_state", { p_product_id: productId });
  if (error || !data) return null;
  const d = data as Record<string, unknown>;
  return {
    status: String(d.status),
    lowStockThreshold: Number(d.low_stock_threshold ?? 5),
    reviewState: (d.review_state as ReviewState) ?? "no_image",
    paymentReady: Boolean(d.payment_ready),
    deliveryReady: Boolean(d.delivery_ready),
    listed: Boolean(d.listed),
    canPublish: Boolean(d.can_publish),
  };
}

/** Store-level setup for a product that does not exist yet: the same facts the publish gate reads (PR 8's readiness). */
export async function loadStoreSetup(supabase: Client, organizationId: string): Promise<StoreSetup> {
  const { data } = await supabase.rpc("marketplace_seller_commerce_readiness", { p_organization_id: organizationId });
  const r = (data ?? {}) as { payment_complete?: boolean; delivery_complete?: boolean; missing?: unknown };
  const missing: unknown[] = Array.isArray(r.missing) ? r.missing : [];
  return {
    paymentReady: Boolean(r.payment_complete),
    deliveryReady: Boolean(r.delivery_complete),
    deliveryMissing: DELIVERY_MISSING_CODES.filter((code) => missing.includes(code)),
  };
}

/** The units the showroom chose for this product's measurement fields; empty when none (or unreadable). */
export async function loadSellerProductUnits(supabase: Client, productId: string): Promise<UnitMap> {
  const { data, error } = await supabase.rpc("marketplace_seller_units_get", { p_product_id: productId });
  return !error && data && typeof data === "object" ? (data as UnitMap) : {};
}

/** The B2B audiences of a unified product (who may see it in B2B); readable by the owning organization's members. */
export async function loadProductAudiences(supabase: Client, productId: string): Promise<string[]> {
  const { data } = await supabase.from("marketplace_product_audiences").select("audience").eq("product_id", productId).order("audience");
  return (data ?? []).map((r) => r.audience);
}
