import "server-only";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { batches, listOwnProducts } from "@/server/queries/commerce";
import { loadProductTypeSchemas } from "@/server/queries/marketplace-seller-catalog";
import { listProductImages, signProductImageUrls } from "@/server/queries/product-images";
import { marketplacePrivateImageUrls } from "@/server/media/marketplace-public-images";
import { effectiveColors, type ProductColor } from "@/features/showroom-shell/products/color-items";
import { DEFAULT_OFFER_TIMEZONE } from "@/features/offers/offer-datetime";
import { DEFAULT_OFFERS_PARAMS, OFFER_FEED_PAGE_SIZE, OFFER_PHASES, parseOffersPage, parsePublicOffer, type OfferPhase, type OffersPage, type OffersPageParams, type OfferStatus, type PublicOffer } from "@/features/offers/offer-model";

type DB = SupabaseClient<Database>;

/**
 * Read queries for Product Offers. Audience reads go ONLY through the two projection RPCs
 * (`offers_feed` / `offer_detail`), which apply the single eligibility rule in the database
 * and return a price-safe shape; owner reads go through owner-scoped RLS. Nothing here
 * touches `product_prices`.
 */

/** The organization's business time zone (owner-readable); Cairo when none is set. */
export async function getOrgTimezone(supabase: DB, orgId: string): Promise<string> {
  const { data } = await supabase.from("organizations").select("timezone").eq("id", orgId).maybeSingle();
  return (data as { timezone?: string | null } | null)?.timezone || DEFAULT_OFFER_TIMEZONE;
}

// ---------------------------------------------------------------------------
// Audience side
// ---------------------------------------------------------------------------
/** `orgId` is the ACTIVE business workspace, or null for a personal account (matched on its persona). */
/** Unified-product items arrive with both languages; show the viewer's (the cookie locale), never Arabic to an English reader. */
const viewerLocale = async () => resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);

async function localizeOffers<T extends PublicOffer>(offers: readonly T[]): Promise<T[]> {
  if ((await viewerLocale()) !== "en") return [...offers];
  return offers.map((o) => ({
    ...o,
    items: o.items.map((i) => ({ ...i, name: i.nameEn || i.name, categoryLabel: i.categoryLabelEn || i.categoryLabel })),
  }));
}

export async function listOffersPage(
  supabase: DB,
  orgId: string | null,
  params: OffersPageParams = DEFAULT_OFFERS_PARAMS,
  offset = 0,
  limit = OFFER_FEED_PAGE_SIZE,
): Promise<OffersPage> {
  const { data, error } = await supabase.rpc("offers_feed_page", {
    p_org_id: orgId ?? undefined,
    p_limit: limit,
    p_offset: offset,
    p_search: params.search || undefined,
    p_category: params.category || undefined,
    p_seller_type: params.sellerType || undefined,
    p_period: params.period,
    p_sort: params.sort,
    p_saved_only: params.savedOnly,
  });
  if (error) throw error;
  const page = parseOffersPage(data);
  return { ...page, items: await localizeOffers(page.items) };
}

/** A few other offers for the detail page's "more offers" strip. */
export async function listRelatedOffers(supabase: DB, orgId: string | null, exceptId: string): Promise<PublicOffer[]> {
  const page = await listOffersPage(supabase, orgId, DEFAULT_OFFERS_PARAMS, 0, 4);
  return page.items.filter((o) => o.id !== exceptId).slice(0, 3);
}

export async function getOfferDetail(supabase: DB, orgId: string | null, offerId: string): Promise<PublicOffer | null> {
  const { data, error } = await supabase.rpc("offer_detail", { p_offer_id: offerId, p_org_id: orgId ?? undefined });
  if (error) throw error;
  const offer = data ? parsePublicOffer(data) : null;
  return offer ? ((await localizeOffers([offer]))[0] ?? null) : null;
}

/** Signed image URLs (the caller's own access) for every product photo an offer list shows. */
export async function signOfferImages(supabase: DB, viewerOrgId: string | null, offers: readonly PublicOffer[]): Promise<Record<string, string>> {
  const items = offers.flatMap((o) => o.items);
  // Legacy photos and unified-product photos live in different private stores; each is signed by its own door.
  const [signed, unified] = await Promise.all([
    signProductImageUrls(supabase, items.filter((i) => i.imageKind !== "marketplace").map((i) => i.imageKey), { orgId: viewerOrgId }),
    marketplacePrivateImageUrls(supabase, items.filter((i) => i.imageKind === "marketplace" && i.imageKey).map((i) => i.imageKey as string), "card"),
  ]);
  return { ...Object.fromEntries(signed), ...Object.fromEntries(unified) };
}

// ---------------------------------------------------------------------------
// Owner side
// ---------------------------------------------------------------------------
export type OwnOfferItem = { productId: string; name: string; code: string | null; quantity: number; imageUrl: string | null };
export type OwnOffer = {
  id: string;
  title: string;
  description: string | null;
  status: OfferStatus;
  phase: OfferPhase;
  version: number;
  totalPrice: number;
  referencePrice: number | null;
  startsAt: string;
  endsAt: string;
  updatedAt: string;
  itemCount: number;
  totalQuantity: number;
  invalidItemCount: number;
  audiences: string[];
  items: OwnOfferItem[];
};

type OfferRow = Database["public"]["Views"]["own_product_offers"]["Row"];

function toOwnOffer(row: OfferRow, audiences: string[], items: OwnOfferItem[]): OwnOffer | null {
  if (!row.id || !row.title || !row.status || !row.phase || row.version == null || row.total_price == null || !row.starts_at || !row.ends_at) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    phase: row.phase as OfferPhase,
    version: row.version,
    totalPrice: Number(row.total_price),
    referencePrice: row.reference_price == null ? null : Number(row.reference_price),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    updatedAt: row.updated_at ?? row.created_at ?? row.starts_at,
    itemCount: row.item_count ?? items.length,
    totalQuantity: row.total_quantity ?? items.reduce((n, i) => n + i.quantity, 0),
    invalidItemCount: row.invalid_item_count ?? 0,
    audiences,
    items,
  };
}

async function loadOfferParts(supabase: DB, offerIds: string[]) {
  const itemsByOffer = new Map<string, Array<{ product_id: string | null; marketplace_product_id: string | null; quantity: number; position: number }>>();
  const audiencesByOffer = new Map<string, string[]>();
  for (const batch of batches(offerIds)) {
    const [items, audiences] = await Promise.all([
      supabase.from("product_offer_items").select("offer_id, product_id, marketplace_product_id, quantity, position").in("offer_id", batch).order("position", { ascending: true }),
      supabase.from("product_offer_audiences").select("offer_id, audience").in("offer_id", batch),
    ]);
    if (items.error) throw items.error;
    if (audiences.error) throw audiences.error;
    for (const r of items.data ?? []) itemsByOffer.set(r.offer_id, [...(itemsByOffer.get(r.offer_id) ?? []), r]);
    for (const r of audiences.data ?? []) audiencesByOffer.set(r.offer_id, [...(audiencesByOffer.get(r.offer_id) ?? []), r.audience]);
  }
  const allItems = [...itemsByOffer.values()].flat();
  const productIds = [...new Set(allItems.flatMap((i) => (i.product_id ? [i.product_id] : [])))];
  const unifiedIds = [...new Set(allItems.flatMap((i) => (i.marketplace_product_id ? [i.marketplace_product_id] : [])))];
  const products = new Map<string, { id: string; name: string; sku: string | null; image_ref: string | null }>();
  for (const batch of batches(productIds)) {
    const { data, error } = await supabase.from("products").select("id, name, sku, image_ref").in("id", batch);
    if (error) throw error;
    for (const p of data ?? []) products.set(p.id, p);
  }
  // Unified products (ADR-0042): name and code from the product, photo from the private catalog store.
  const en = (await viewerLocale()) === "en";
  const unifiedRows = new Map<string, { id: string; name: string; sku: string | null; cover: string | null }>();
  for (const batch of batches(unifiedIds)) {
    const [{ data }, { data: imgs }] = await Promise.all([
      supabase.from("marketplace_products").select("id, name_ar, name_en, external_ref").in("id", batch),
      supabase.from("marketplace_product_images").select("product_id, object_key, is_primary, sort_order, variant_id").in("product_id", batch).eq("upload_state", "confirmed").eq("status", "verified"),
    ]);
    const cover = new Map<string, string>();
    for (const im of [...(imgs ?? [])].sort((a, b) => Number(Boolean(a.variant_id)) - Number(Boolean(b.variant_id)) || Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)) {
      if (!cover.has(im.product_id)) cover.set(im.product_id, im.object_key);
    }
    for (const p of data ?? []) unifiedRows.set(p.id, { id: p.id, name: (en ? p.name_en : p.name_ar) || p.name_ar || p.name_en, sku: p.external_ref, cover: cover.get(p.id) ?? null });
  }
  const unifiedUrls = await marketplacePrivateImageUrls(supabase, [...unifiedRows.values()].flatMap((r) => (r.cover ? [r.cover] : [])), "thumb");
  const images = await listProductImages(supabase, productIds);
  const signed = await signProductImageUrls(supabase, [...images.values()].map((list) => list[0]?.objectKey));
  const imageFor = (productId: string) => {
    const key = images.get(productId)?.[0]?.objectKey;
    return (key ? signed.get(key) : undefined) ?? products.get(productId)?.image_ref ?? null;
  };
  /** One item resolved to what the owner's screens show, whichever kind of product it names. */
  const describe = (i: { product_id: string | null; marketplace_product_id: string | null }) => {
    if (i.marketplace_product_id) {
      const u = unifiedRows.get(i.marketplace_product_id);
      return { productId: i.marketplace_product_id, name: u?.name ?? "", code: u?.sku ?? null, imageUrl: (u?.cover ? unifiedUrls.get(u.cover) : undefined) ?? null };
    }
    const id = i.product_id ?? "";
    return { productId: id, name: products.get(id)?.name ?? "", code: products.get(id)?.sku ?? null, imageUrl: imageFor(id) };
  };
  return { itemsByOffer, audiencesByOffer, describe };
}

export type OwnOfferFilters = {
  phase?: OfferPhase;
  /** Audience codes of one builder group: an offer matches when it targets ANY of them. */
  audienceCodes?: readonly string[];
  search?: string;
  period?: "current" | "upcoming" | "past";
  sort?: "updated" | "ending" | "starting";
};

/** `%`, `_` and the characters PostgREST reads as filter syntax cannot widen the match. */
const likeTerm = (raw: string) => raw.trim().toLowerCase().replace(/[\\%_,()*"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);

/**
 * One bounded page of the active organization's offers (a real range read) with the full matching
 * total. Filtering, ordering and paging all happen in the query: phase, audience group, text
 * (offer title + product names/codes), period and sort. The order is TOTAL (the sort key, then id), so
 * batches neither repeat nor skip a row.
 */
export async function listOwnOffersPage(
  supabase: DB,
  orgId: string,
  f: OwnOfferFilters,
  offset: number,
  limit: number,
): Promise<{ offers: OwnOffer[]; total: number }> {
  const nowIso = new Date().toISOString();
  let q = supabase.from("own_product_offers").select("*", { count: "exact" }).eq("organization_id", orgId);
  if (f.phase) q = q.eq("phase", f.phase);
  if (f.audienceCodes && f.audienceCodes.length > 0) q = q.overlaps("audiences", [...f.audienceCodes]);
  const term = f.search ? likeTerm(f.search) : "";
  if (term) q = q.ilike("search_text", `%${term}%`);
  if (f.period === "current") q = q.lte("starts_at", nowIso).gt("ends_at", nowIso);
  if (f.period === "upcoming") q = q.gt("starts_at", nowIso);
  if (f.period === "past") q = q.lte("ends_at", nowIso);
  const sort = f.sort ?? "updated";
  q = sort === "ending" ? q.order("ends_at", { ascending: true }) : sort === "starting" ? q.order("starts_at", { ascending: true }) : q.order("updated_at", { ascending: false });
  const { data, error, count } = await q.order("id", { ascending: true }).range(offset, offset + limit - 1);
  if (error) throw error;
  const rows = data ?? [];
  const ids = rows.map((r) => r.id).filter((id): id is string => Boolean(id));
  const { itemsByOffer, audiencesByOffer, describe } = await loadOfferParts(supabase, ids);
  const offers = rows
    .map((row) => {
      const items: OwnOfferItem[] = (itemsByOffer.get(row.id ?? "") ?? []).map((i) => ({ ...describe(i), quantity: i.quantity }));
      return toOwnOffer(row, audiencesByOffer.get(row.id ?? "") ?? [], items);
    })
    .filter((o): o is OwnOffer => o !== null);
  return { offers, total: count ?? 0 };
}

/** Offers per lifecycle phase over the WHOLE history (the summary cards and chips), independent of any filter or page. */
export async function ownOfferPhaseCounts(supabase: DB, orgId: string): Promise<Record<OfferPhase, number>> {
  const { data, error } = await supabase.from("own_product_offers").select("phase").eq("organization_id", orgId);
  if (error) throw error;
  const out = Object.fromEntries(OFFER_PHASES.map((p) => [p, 0])) as Record<OfferPhase, number>;
  for (const r of data ?? []) if (r.phase && r.phase in out) out[r.phase as OfferPhase] += 1;
  return out;
}

/** One of the organization's offers for editing, or null (another tenant's offer simply is not there). */
export async function getOwnOffer(supabase: DB, orgId: string, offerId: string): Promise<OwnOffer | null> {
  const { data, error } = await supabase.from("own_product_offers").select("*").eq("id", offerId).eq("organization_id", orgId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { itemsByOffer, audiencesByOffer, describe } = await loadOfferParts(supabase, [offerId]);
  const items = (itemsByOffer.get(offerId) ?? []).map((i) => ({ ...describe(i), quantity: i.quantity }));
  return toOwnOffer(data, audiencesByOffer.get(offerId) ?? [], items);
}

// ---------------------------------------------------------------------------
// The builder's product picker (own products only)
// ---------------------------------------------------------------------------
export type PickerProduct = {
  id: string;
  name: string;
  code: string | null;
  categoryCode: string | null;
  unit: string;
  /** `published` products can go into a published offer; a draft product can only be in a draft offer. */
  published: boolean;
  colors: ProductColor[];
  sizeLabel: string | null;
  weightKg: number | null;
  imageUrl: string | null;
};

/** Marketplace selling unit -> the product unit the offer screens know (mirrors `app.marketplace_product_rfq_unit`). */
const UNIFIED_UNIT: Record<string, string> = { roll: "roll", board: "sheet", linear_meter: "linear_meter", square_meter: "square_meter", pack: "pack" };

/** The unified products (ADR-0042) of the organization that are not archived, newest first. Never any price. */
async function listUnifiedPickerProducts(supabase: DB, orgId: string): Promise<PickerProduct[]> {
  type Item = { id: string; name_ar: string; name_en: string; status: string; visible_to_b2b: boolean; code: string | null; cover_key: string | null };
  const items: Item[] = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const { data } = await supabase.rpc("marketplace_seller_catalog_page", {
      p_organization_id: orgId, p_tab: "all", p_sort: "name", p_limit: 100, p_offset: offset,
    });
    const page = (data ?? null) as { total?: number; items?: Item[] } | null;
    items.push(...(page?.items ?? []));
    if (items.length >= Number(page?.total ?? 0) || (page?.items ?? []).length === 0) break;
  }
  const live = items.filter((i) => i.status !== "archived");
  const en = (await viewerLocale()) === "en";
  const urls = await marketplacePrivateImageUrls(supabase, live.flatMap((i) => (i.cover_key ? [i.cover_key] : [])), "thumb");
  // The unit a buyer counts this product in: its first active variant's selling unit (the same mapping the RFQ uses).
  const units = new Map<string, string>();
  for (const batch of batches(live.map((i) => i.id))) {
    const { data } = await supabase.from("marketplace_product_variants").select("product_id, selling_unit, created_at").in("product_id", batch).eq("status", "active").order("created_at", { ascending: true });
    for (const v of data ?? []) if (!units.has(v.product_id)) units.set(v.product_id, UNIFIED_UNIT[v.selling_unit] ?? "piece");
  }
  return live.map((i) => ({
    id: i.id,
    name: (en ? i.name_en : i.name_ar) || i.name_ar || i.name_en,
    code: i.code,
    categoryCode: null,
    unit: units.get(i.id) ?? "piece",
    published: i.visible_to_b2b,
    colors: [],
    sizeLabel: null,
    weightKg: null,
    imageUrl: (i.cover_key ? urls.get(i.cover_key) : undefined) ?? null,
  }));
}

/** The organization's own, non-archived products: unified products first, then any legacy ones it still has. Never any price. */
export async function listPickerProducts(supabase: DB, orgId: string): Promise<PickerProduct[]> {
  const [unified, legacy] = await Promise.all([listUnifiedPickerProducts(supabase, orgId), listLegacyPickerProducts(supabase, orgId)]);
  return [...unified, ...legacy];
}

async function listLegacyPickerProducts(supabase: DB, orgId: string): Promise<PickerProduct[]> {
  const rows = await listOwnProducts(supabase, orgId, { archived: "exclude", sort: "name" });
  const images = await listProductImages(supabase, rows.map((r) => r.id));
  const signed = await signProductImageUrls(supabase, [...images.values()].map((list) => list[0]?.objectKey));
  return rows.map((r) => {
    const key = images.get(r.id)?.[0]?.objectKey;
    return {
      id: r.id,
      name: r.name,
      code: r.sku,
      categoryCode: r.category_code,
      unit: r.unit,
      published: r.status === "published",
      colors: effectiveColors(r),
      sizeLabel: r.size_label,
      weightKg: r.weight_kg,
      imageUrl: (key ? signed.get(key) : undefined) ?? r.image_ref ?? null,
    };
  });
}

// ---------------------------------------------------------------------------
// My Products integration
// ---------------------------------------------------------------------------
export type ProductOfferState = "active" | "included";

/**
 * Real offer state per product: "active" when one of its offers is live now, "included" when it
 * sits in a draft / scheduled / paused offer. Expired and archived offers say nothing about a
 * product today. There is no discount and no price here.
 */
export async function listProductOfferStates(supabase: DB, productIds: readonly string[]): Promise<Map<string, ProductOfferState>> {
  const out = new Map<string, ProductOfferState>();
  for (const batch of batches(productIds)) {
    const { data, error } = await supabase.from("own_product_offer_links").select("product_id, phase").in("product_id", batch);
    if (error) throw error;
    for (const r of data ?? []) {
      if (!r.product_id || !r.phase) continue;
      if (r.phase === "active") out.set(r.product_id, "active");
      else if (["draft", "scheduled", "paused"].includes(r.phase) && out.get(r.product_id) !== "active") out.set(r.product_id, "included");
    }
  }
  return out;
}

/** The category filter of the offers feed: the Marketplace categories, in the viewer's language. */
export async function listOfferCategoryOptions(supabase: DB): Promise<Array<{ value: string; label: string }>> {
  const en = (await viewerLocale()) === "en";
  const schemas = await loadProductTypeSchemas(supabase);
  return [...new Map(schemas.map((s) => [s.categoryKey, en ? s.categoryNameEn : s.categoryNameAr])).entries()].map(([value, label]) => ({ value, label }));
}
