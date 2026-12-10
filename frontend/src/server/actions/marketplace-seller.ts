"use server";

import { revalidatePath } from "next/cache";
import { getServerSupabase } from "@/lib/supabase/server";
import { parseSellerError, type SellerActionError } from "@/features/marketplace/seller/errors";
import { removeImageLifecycle, type RemovalResult } from "@/features/marketplace/seller/image-removal";
import { isMarketplaceImageKey } from "@/lib/storage/marketplace-images";
import type { UploadGrant } from "@/lib/storage/provider-types";
import { authorizeMediaUpload, removeMedia, resolveMedia, verifyPendingMedia } from "@/server/storage/media";
import type { Json } from "@/types/database.types";
import { imageMaxBytes, uploadMaxBytes } from "@/server/media/limits";
import { marketplacePrivateImageUrls } from "@/server/media/marketplace-public-images";

/**
 * Marketplace seller writers. Thin wrappers over the trusted SECURITY DEFINER
 * RPCs (Migration 06): authentication, organization membership, catalogue
 * authority, seller approval, ownership, validation, atomicity and the stock
 * ledger all live in the database. These actions run under the caller's OWN
 * session — no service credential is involved — and only translate a refusal
 * into a stable code the form can show.
 */
export type SellerResult<T> = ({ ok: true } & T) | ({ ok: false } & SellerActionError);

const PRODUCTS_PATH = "/showroom/marketplace/products";
const GALLERY_PATH = "/showroom/marketplace/gallery";

export type SavedProduct = {
  id: string;
  created: boolean;
  status: string;
  blockers: string[];
  variants: { id: string; sku: string; status: string }[];
};

function fail(error: { message?: string } | null): SellerActionError {
  return parseSellerError(error?.message);
}

export async function saveSellerProductAction(
  payload: Record<string, unknown>,
): Promise<SellerResult<SavedProduct>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_product_save", { p_payload: payload as Json });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as SavedProduct;
  revalidatePath(PRODUCTS_PATH);
  return { ok: true, ...r };
}

export async function publishProductAction(productId: string): Promise<SellerResult<{ status: string }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_product_publish", { p_product_id: productId });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath("/market");
  return { ok: true, status: String(data) };
}

/** Takes a published product off the public Marketplace (back to "unpublished"; never archives). */
export async function unpublishProductAction(productId: string): Promise<SellerResult<{ status: string }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_product_unpublish", { p_product_id: productId, p_archive: false });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath("/market");
  return { ok: true, status: String(data) };
}

export async function ensureDefaultLocationAction(organizationId: string): Promise<SellerResult<{ locationId: string }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_default_location", { p_organization_id: organizationId });
  if (error || !data) return { ok: false, ...fail(error) };
  return { ok: true, locationId: data as string };
}

/**
 * One stock change through the ledger. `key` makes a repeated click a no-op;
 * `expectedOnHand`, when given, refuses the change if the stock moved since the
 * screen was drawn. The returned numbers are the SERVER's — the UI shows only these.
 */
export async function adjustStockAction(input: {
  variantId: string;
  locationId: string;
  delta: number;
  key: string;
  expectedOnHand?: number | null;
}): Promise<SellerResult<{ applied: boolean; onHand: number; reserved: number; available: number }>> {
  if (!Number.isInteger(input.delta) || input.delta === 0) return { ok: false, code: "delta_invalid" };
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_stock_adjust", {
    p_variant_id: input.variantId,
    p_location_id: input.locationId,
    p_delta: input.delta,
    p_idempotency_key: input.key,
    p_expected_on_hand: input.expectedOnHand ?? undefined,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as { applied: boolean; on_hand: number; reserved: number; available: number };
  revalidatePath(PRODUCTS_PATH);
  return { ok: true, applied: r.applied, onHand: r.on_hand, reserved: r.reserved, available: r.available };
}

/**
 * Upload ticket: the database issues the pending row and key, then the central media
 * layer (`authorizeMediaUpload`) re-authorizes the caller, reserves the key on R2 and
 * returns the upload grant. Bytes never pass through a Supabase Storage bucket.
 */
export async function requestImageUploadAction(
  productId: string,
  contentType: string,
  expectedBytes: number,
  variantId?: string | null,
): Promise<SellerResult<{ imageId: string; objectKey: string; grant: UploadGrant }>> {
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0 || expectedBytes > (await imageMaxBytes("marketplace"))) {
    return { ok: false, code: "file_too_large" };
  }
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_image_request_upload", {
    p_product_id: productId,
    p_content_type: contentType,
    p_variant_id: variantId ?? undefined,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as { image_id: string; object_key: string };
  if (!isMarketplaceImageKey(r.object_key)) return { ok: false, code: "unexpected" };
  try {
    return { ok: true, imageId: r.image_id, objectKey: r.object_key,
      grant: await authorizeMediaUpload(supabase, "marketplace", r.object_key, expectedBytes) };
  } catch {
    await runImageRemoval(supabase, r.image_id);
    return { ok: false, code: "upload_failed" };
  }
}

/**
 * Replacement upload ticket: like `requestImageUploadAction`, but the new pending image points at the approved image it
 * will replace. The old image stays live until a moderator approves the new one; then the old one is deleted from R2.
 */
export async function requestImageReplacementAction(
  imageId: string,
  contentType: string,
  expectedBytes: number,
): Promise<SellerResult<{ imageId: string; objectKey: string; grant: UploadGrant }>> {
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0 || expectedBytes > (await imageMaxBytes("marketplace"))) {
    return { ok: false, code: "file_too_large" };
  }
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_image_replace_request_upload", {
    p_image_id: imageId,
    p_content_type: contentType,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as { image_id: string; object_key: string };
  if (!isMarketplaceImageKey(r.object_key)) return { ok: false, code: "unexpected" };
  try {
    return { ok: true, imageId: r.image_id, objectKey: r.object_key,
      grant: await authorizeMediaUpload(supabase, "marketplace", r.object_key, expectedBytes) };
  } catch {
    await runImageRemoval(supabase, r.image_id);
    return { ok: false, code: "upload_failed" };
  }
}

type Supabase = Awaited<ReturnType<typeof getServerSupabase>>;

/** Phase 1 -> 2 -> 3 of the image removal (Migration 07), on the central media system. */
async function runImageRemoval(supabase: Supabase, imageId: string): Promise<RemovalResult> {
  return removeImageLifecycle(
    {
      async mark(id) {
        const { data, error } = await supabase.rpc("marketplace_seller_image_remove", { p_image_id: id });
        if (error) return { error: parseSellerError(error.message).code };
        return { key: String(data) };
      },
      async deleteObject(key) {
        try {
          // A key that was issued but never reserved has no bytes anywhere: nothing to delete.
          if (!(await resolveMedia(supabase, "marketplace", key, "delete")).reserved) return {};
          // Deletes the original and its variants and records cleaned_at, which finalize checks.
          await removeMedia(supabase, "marketplace", key);
          return {};
        } catch (error) {
          return { error: error instanceof Error ? error.message : "delete failed" };
        }
      },
      async finalize(id) {
        const { error } = await supabase.rpc("marketplace_seller_image_remove_finalize", { p_image_id: id });
        return error ? { error: parseSellerError(error.message).code } : { ok: true as const };
      },
    },
    imageId,
  );
}

/**
 * Confirmed only after the central verifier (`verifyPendingMedia`) read the stored bytes,
 * checked the signature against the declared type, fully decoded them with the runtime image
 * engine and recorded the size + sha256 receipt; the database refuses the confirm without that
 * receipt. Bytes that fail are withdrawn through the removal lifecycle and refused. Content
 * stays `pending` until a moderator approves it.
 */
export async function confirmImageUploadAction(imageId: string): Promise<SellerResult<{ isPrimary: boolean }>> {
  const supabase = await getServerSupabase();

  const { data: row } = await supabase
    .from("marketplace_product_images")
    .select("object_key, upload_state")
    .eq("id", imageId)
    .maybeSingle();
  if (row && row.upload_state === "awaiting_upload") {
    if (!isMarketplaceImageKey(row.object_key)) return { ok: false, code: "unexpected" };
    try {
      await verifyPendingMedia(supabase, "marketplace", row.object_key);
    } catch {
      await runImageRemoval(supabase, imageId);
      revalidatePath(PRODUCTS_PATH);
      return { ok: false, code: "image_content_invalid" };
    }
  }

  const { data, error } = await supabase.rpc("marketplace_seller_image_confirm_upload", { p_image_id: imageId });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  return { ok: true, isPrimary: Boolean((data as { is_primary?: boolean }).is_primary) };
}

export async function updateImagesAction(
  productId: string,
  images: { id: string; sort_order: number; is_primary: boolean; variant_id: string | null }[],
): Promise<SellerResult<object>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_seller_images_update", {
    p_product_id: productId,
    p_images: images as unknown as Json,
  });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  return { ok: true };
}

/**
 * Removes an image: mark -> delete the bytes -> finalize (see `image-removal.ts`).
 * Success is reported only once the database has confirmed the object is gone; a
 * failure leaves the image withdrawn (invisible to everyone) and retryable.
 */
export async function removeImageAction(imageId: string): Promise<SellerResult<{ alreadyRemoved: boolean }>> {
  const supabase = await getServerSupabase();
  const r = await runImageRemoval(supabase, imageId);
  revalidatePath(PRODUCTS_PATH);
  if (!r.ok) return { ok: false, code: r.code };
  return { ok: true, alreadyRemoved: r.alreadyRemoved };
}

/** Retries every removal of a product that was marked but not finished. */
export async function finishPendingImageRemovalsAction(productId: string): Promise<SellerResult<{ finished: number; failed: number }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_images_pending_removal", { p_product_id: productId });
  if (error) return { ok: false, ...fail(error) };
  let finished = 0;
  let failed = 0;
  for (const item of (data ?? []) as { image_id: string }[]) {
    const r = await runImageRemoval(supabase, item.image_id);
    if (r.ok) finished += 1;
    else failed += 1;
  }
  revalidatePath(PRODUCTS_PATH);
  return failed > 0 ? { ok: false, code: "delete_incomplete" } : { ok: true, finished, failed };
}

/* ---------- gallery: every stored file of the showroom once, with the products that show it (ADR-0034) ---------- */

export type GalleryUse = { imageId: string; productId: string; nameAr: string; nameEn: string };
export type GalleryItem = {
  /** The gallery file's id: the id to attach, to name and to delete. */
  id: string;
  /** The name shown under the file: the one the seller gave it, else the file name recorded at upload. */
  name: string | null;
  status: "pending" | "verified";
  /** Every product that shows this file. */
  uses: GalleryUse[];
  url: string | null;
};

export async function listGalleryAction(
  organizationId: string,
  query: string,
  offset: number,
  kind: "image" | "pdf" = "image",
): Promise<SellerResult<{ total: number; items: GalleryItem[] }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_gallery_list", {
    p_organization_id: organizationId,
    p_query: query.trim().slice(0, 100) || undefined,
    p_limit: 48,
    p_offset: Math.max(0, Math.floor(offset)),
    p_kind: kind,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as {
    total: number;
    items: {
      id: string;
      object_key: string;
      display_name: string | null;
      status: GalleryItem["status"];
      uses: { image_id: string; product_id: string; name_ar: string; name_en: string }[];
    }[];
  };
  // a PDF has no thumbnail: it opens through the PDF route instead
  const cards = kind === "pdf" ? new Map<string, string>() : await marketplacePrivateImageUrls(supabase, r.items.map((i) => i.object_key), "card");
  return {
    ok: true,
    total: r.total,
    items: r.items.map((i) => ({
      id: i.id,
      name: i.display_name,
      status: i.status,
      uses: i.uses.map((u) => ({ imageId: u.image_id, productId: u.product_id, nameAr: u.name_ar, nameEn: u.name_en })),
      url: cards.get(i.object_key) ?? null,
    })),
  };
}

/** Names (or, with a blank name, un-names) a gallery file; every product showing it gets the name. */
export async function setGalleryFileNameAction(fileId: string, name: string): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_gallery_file_set_name", { p_file_id: fileId, p_name: name });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(GALLERY_PATH);
  return { ok: true };
}

/** Names the file behind a product image (right after a product upload). */
export async function setImageNameAction(imageId: string, name: string): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_seller_image_set_name", { p_image_id: imageId, p_name: name });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(GALLERY_PATH);
  return { ok: true };
}

/** Shows a gallery file in a product: a new image row, the SAME stored file (no copy, no extra storage). */
export async function attachGalleryImageAction(productId: string, fileId: string): Promise<SellerResult<{ imageId: string }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_image_attach", { p_product_id: productId, p_source_file_id: fileId });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath(GALLERY_PATH);
  return { ok: true, imageId: String((data as { image_id: string }).image_id) };
}

/** mark -> delete the bytes -> finalize, for a gallery file (the same shape as a product image removal). */
async function runGalleryFileRemoval(supabase: Supabase, fileId: string): Promise<RemovalResult> {
  return removeImageLifecycle(
    {
      async mark(id) {
        const { data, error } = await supabase.rpc("marketplace_gallery_file_remove", { p_file_id: id });
        if (error) return { error: parseSellerError(error.message).code };
        return { key: String(data) };
      },
      async deleteObject(key) {
        try {
          if (!(await resolveMedia(supabase, "marketplace", key, "delete")).reserved) return {};
          await removeMedia(supabase, "marketplace", key);
          return {};
        } catch (error) {
          return { error: error instanceof Error ? error.message : "delete failed" };
        }
      },
      async finalize(id) {
        const { error } = await supabase.rpc("marketplace_gallery_file_remove_finalize", { p_file_id: id });
        return error ? { error: parseSellerError(error.message).code } : { ok: true as const };
      },
    },
    fileId,
  );
}

/**
 * Upload ticket for a file that goes STRAIGHT to the gallery (no product): the database issues the key, then the
 * central media layer reserves it and returns the grant. The file stays in the gallery until it is deleted there.
 */
export async function requestGalleryUploadAction(
  organizationId: string,
  contentType: string,
  expectedBytes: number,
): Promise<SellerResult<{ fileId: string; objectKey: string; grant: UploadGrant }>> {
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0 || expectedBytes > (await uploadMaxBytes("marketplace", contentType))) {
    return { ok: false, code: "file_too_large" };
  }
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_gallery_file_request_upload", {
    p_organization_id: organizationId,
    p_content_type: contentType,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as { file_id: string; object_key: string };
  if (!isMarketplaceImageKey(r.object_key)) return { ok: false, code: "unexpected" };
  try {
    return { ok: true, fileId: r.file_id, objectKey: r.object_key,
      grant: await authorizeMediaUpload(supabase, "marketplace", r.object_key, expectedBytes) };
  } catch {
    await runGalleryFileRemoval(supabase, r.file_id);
    return { ok: false, code: "upload_failed" };
  }
}

/** Confirms a gallery upload after the central verifier read and decoded the stored bytes; bad bytes are withdrawn. */
export async function confirmGalleryUploadAction(fileId: string, name: string): Promise<SellerResult<{ fileId: string }>> {
  const supabase = await getServerSupabase();
  const { data: key, error: keyError } = await supabase.rpc("marketplace_gallery_file_key", { p_file_id: fileId });
  if (keyError || !key) return { ok: false, ...fail(keyError) };
  if (!isMarketplaceImageKey(key)) return { ok: false, code: "unexpected" };
  try {
    await verifyPendingMedia(supabase, "marketplace", key);
  } catch {
    await runGalleryFileRemoval(supabase, fileId);
    revalidatePath(GALLERY_PATH);
    return { ok: false, code: "image_content_invalid" };
  }
  const { error } = await supabase.rpc("marketplace_gallery_file_confirm_upload", { p_file_id: fileId });
  if (error) return { ok: false, ...fail(error) };
  await supabase.rpc("marketplace_gallery_file_set_name", { p_file_id: fileId, p_name: name });
  revalidatePath(GALLERY_PATH);
  return { ok: true, fileId };
}

/* ---------- the warranty a showroom states (ADR-0041) ---------- */

export async function getProductWarrantyAction(productId: string): Promise<SellerResult<{ months: number | null }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_warranty_get", { p_product_id: productId });
  if (error) return { ok: false, ...fail(error) };
  return { ok: true, months: data ?? null };
}

/** `null` removes the statement; 0 states "no warranty". */
export async function setProductWarrantyAction(productId: string, months: number | null): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  // the generated type has no nullable arguments; the function takes null to remove the statement
  const { error } = await supabase.rpc("marketplace_seller_warranty_set", { p_product_id: productId, p_months: months as number });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  return { ok: true };
}

/** The unit chosen for each measurement field (ADR-0040); an empty map removes the choice. */
export async function setProductAudiencesAction(productId: string, audiences: string[]): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_seller_product_audiences_set", { p_product_id: productId, p_audiences: audiences });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  return { ok: true };
}

export async function setProductUnitsAction(productId: string, units: Record<string, string>): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_seller_units_set", { p_product_id: productId, p_units: units });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  return { ok: true };
}

/* ---------- the optional PDF of a product (ADR-0035) ---------- */

export type ProductPdf = { fileId: string; name: string | null };

export async function getProductPdfAction(productId: string): Promise<SellerResult<{ pdf: ProductPdf | null }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_pdf_get", { p_product_id: productId });
  if (error) return { ok: false, ...fail(error) };
  const r = data as { file_id: string; display_name: string | null } | null;
  return { ok: true, pdf: r ? { fileId: r.file_id, name: r.display_name } : null };
}

/** Makes a gallery PDF the product's PDF (replacing the one it had). */
export async function setProductPdfAction(productId: string, fileId: string): Promise<SellerResult<{ pdf: ProductPdf }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_pdf_set", { p_product_id: productId, p_file_id: fileId });
  if (error || !data) return { ok: false, ...fail(error) };
  const r = data as { file_id: string; display_name: string | null };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath(GALLERY_PATH);
  return { ok: true, pdf: { fileId: r.file_id, name: r.display_name } };
}

/** Takes the PDF off the product; the file stays in the gallery. */
export async function clearProductPdfAction(productId: string): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_seller_pdf_clear", { p_product_id: productId });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath(GALLERY_PATH);
  return { ok: true };
}

/* ---------- the optional video of a product (ADR-0039): the gallery owns it, the product uses it ---------- */

/** Makes a gallery video the product's video (replacing the one it had). */
export async function setProductVideoAction(productId: string, videoId: string): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_product_video_set", { p_product_id: productId, p_video_id: videoId });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath(GALLERY_PATH);
  return { ok: true };
}

/** Takes the video off the product; it stays in the gallery. */
export async function clearProductVideoAction(productId: string): Promise<SellerResult<Record<never, never>>> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_product_video_clear", { p_product_id: productId });
  if (error) return { ok: false, ...fail(error) };
  revalidatePath(PRODUCTS_PATH);
  revalidatePath(GALLERY_PATH);
  return { ok: true };
}

/**
 * Deletes gallery files EVERYWHERE: every product that shows one of them loses it, then the stored bytes are deleted
 * (freeing the storage). This is the only way a file leaves the gallery.
 */
export async function deleteGalleryFilesAction(fileIds: string[]): Promise<SellerResult<{ removed: number }>> {
  const supabase = await getServerSupabase();
  let removed = 0;
  let failed = 0;
  for (const id of fileIds) {
    const r = await runGalleryFileRemoval(supabase, id);
    if (r.ok) removed += 1;
    else failed += 1;
  }
  revalidatePath(PRODUCTS_PATH);
  revalidatePath(GALLERY_PATH);
  return failed > 0 ? { ok: false, code: "delete_incomplete" } : { ok: true, removed };
}

/* ---------- delivery areas, delivery prices and pickup (Migration 12) ---------- */

const AREAS_PATH = "/showroom/marketplace/areas";
const DELIVERY_PATH = "/showroom/marketplace/delivery";

/** A place a showroom delivers to: a governorate (`area_key` null) or one area inside it. */
export type DeliveryPlace = { governorate_key: string; area_key: string | null };
/** A place with its price; `fee_egp` null = covered but not priced yet. */
export type DeliveryRate = DeliveryPlace & { fee_egp: number | null };

/**
 * Sets WHERE the showroom delivers (replaces the set of places; the price of a place that stays is kept,
 * a new place starts unpriced, a place left out is removed). An empty list = delivers nowhere.
 */
export async function saveSellerAreasAction(
  organizationId: string,
  places: DeliveryPlace[],
): Promise<SellerResult<{ saved: number }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_delivery_areas_save", {
    p_organization_id: organizationId,
    p_areas: places as unknown as Json,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(AREAS_PATH);
  revalidatePath(DELIVERY_PATH);
  return { ok: true, saved: Number((data as { saved?: number }).saved ?? places.length) };
}

/**
 * Sets where ONE product type is delivered (an exception inside the showroom's places). A non-empty list narrows the
 * type to those places; null clears the exception, so the type inherits the showroom places again.
 */
export async function saveSellerTypeAreasAction(
  organizationId: string,
  typeKey: string,
  places: DeliveryPlace[] | null,
): Promise<SellerResult<{ saved: number }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_delivery_type_areas_save", {
    p_organization_id: organizationId,
    p_type_key: typeKey,
    p_places: (places && places.length > 0 ? places : null) as unknown as Json,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(AREAS_PATH);
  revalidatePath("/market");
  return { ok: true, saved: Number((data as { saved?: number }).saved ?? 0) };
}

/** Sets WHAT the showroom charges for places it already covers (null clears a price). */
export async function saveSellerPricesAction(
  organizationId: string,
  prices: DeliveryRate[],
): Promise<SellerResult<{ saved: number }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_delivery_prices_save", {
    p_organization_id: organizationId,
    p_prices: prices as unknown as Json,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(AREAS_PATH);
  revalidatePath(DELIVERY_PATH);
  return { ok: true, saved: Number((data as { saved?: number }).saved ?? prices.length) };
}

/** Turns "pick up from the showroom" on or off for buyers' carts. */
export async function setSellerPickupAction(
  organizationId: string,
  enabled: boolean,
): Promise<SellerResult<{ pickupAvailable: boolean }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_pickup_set", {
    p_organization_id: organizationId,
    p_enabled: enabled,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(DELIVERY_PATH);
  return { ok: true, pickupAvailable: Boolean((data as { pickup_available?: boolean }).pickup_available) };
}

/* ---------- delivery terms, free shipping and readiness (PR 8) ---------- */

/**
 * Saves the showroom-wide delivery settings and the terms of every covered place in one transaction:
 * preparation days, free-shipping minimum, pickup instructions, and per place the fee,
 * delivery duration, next-day option and free-shipping minimum. Returns what is still missing for publishing.
 */
export async function saveSellerDeliveryTermsAction(
  organizationId: string,
  settings: Record<string, unknown>,
  places: Record<string, unknown>[],
): Promise<SellerResult<{ missing: string[] }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_delivery_terms_save", {
    p_organization_id: organizationId,
    p_settings: settings as unknown as Json,
    p_areas: places as unknown as Json,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(AREAS_PATH);
  revalidatePath(DELIVERY_PATH);
  return { ok: true, missing: ((data as { missing?: string[] }).missing ?? []) as string[] };
}

export type FreeShippingProduct = { id: string; name_ar: string; name_en: string; status: string; free_shipping: boolean };

/** The showroom's products with their free-shipping flag (flagged first), optionally filtered by name. */
export async function listFreeShippingProductsAction(
  organizationId: string,
  search: string,
): Promise<SellerResult<{ items: FreeShippingProduct[]; flaggedCount: number }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_free_shipping_products_get", {
    p_organization_id: organizationId,
    p_search: search.trim() === "" ? undefined : search.trim(),
    p_limit: 50,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  const d = data as { items?: FreeShippingProduct[]; flagged_count?: number };
  return { ok: true, items: d.items ?? [], flaggedCount: Number(d.flagged_count ?? 0) };
}

/** Flags a product as always shipping free, or clears the flag. */
export async function setProductFreeShippingAction(
  organizationId: string,
  productId: string,
  enabled: boolean,
): Promise<SellerResult<{ freeShipping: boolean }>> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_seller_product_free_shipping_set", {
    p_organization_id: organizationId,
    p_product_id: productId,
    p_enabled: enabled,
  });
  if (error || !data) return { ok: false, ...fail(error) };
  revalidatePath(DELIVERY_PATH);
  return { ok: true, freeShipping: Boolean((data as { free_shipping?: boolean }).free_shipping) };
}

/**
 * The showroom owner asks for Marketplace approval (first time, or again after a rejection). Authority (org.manage on the
 * organization) and eligibility are decided by the database; this only reports the outcome as a stable code.
 */
export async function requestSellerApprovalAction(organizationId: string): Promise<{ ok: true } | { ok: false; code: string }> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_seller_request_approval", { p_organization_id: organizationId });
  if (error) return { ok: false, code: error.code === "42501" ? "not_permitted" : error.code === "23514" ? "transition_refused" : "unexpected" };
  revalidatePath("/showroom/marketplace");
  revalidatePath(PRODUCTS_PATH);
  return { ok: true };
}
