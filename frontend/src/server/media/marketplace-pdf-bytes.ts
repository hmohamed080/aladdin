import "server-only";

import { storedObjectCeiling } from "@/server/media/limits";
import { readBoundedBody } from "@/server/storage/validation";
import { mediaProvider, privilegedStorageClient } from "@/server/storage/media";

export type PublicMarketplacePdf = { bytes: ArrayBuffer; sha256: string | null; name: string | null };

/**
 * The PDF of a product the PUBLIC shop may serve, or null for every other case (one answer for all refusals).
 * `marketplace_public_pdf_ref` is granted to service_role ONLY and returns a reference only while the product is
 * published, its seller is enabled, its type and category are active, and the PDF is a confirmed (byte-verified)
 * gallery file. The bytes are read from R2 with the backend credential and proxied by `/market/pdf/[slug]`;
 * the browser never sees a key or a signed URL.
 */
export async function loadPublicMarketplacePdf(slug: string): Promise<PublicMarketplacePdf | null> {
  const admin = privilegedStorageClient();
  const { data, error } = await admin.rpc("marketplace_public_pdf_ref", { p_slug: slug });
  const ref = Array.isArray(data) ? (data[0] as { object_key?: string; mime_type?: string; checksum_sha256?: string | null; display_name?: string | null } | undefined) : undefined;
  if (error || !ref?.object_key || ref.mime_type !== "application/pdf") return null;
  try {
    const provider = await mediaProvider(admin, "marketplace", "r2", ref.object_key);
    const url = await provider.getReadAccess(ref.object_key, 30);
    const bytes = await readBoundedBody(await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30_000) }), storedObjectCeiling("pdf"));
    return { bytes: bytes.slice().buffer, sha256: ref.checksum_sha256 ?? null, name: ref.display_name ?? null };
  } catch {
    return null;
  }
}

/** Whether the public shop has a PDF to offer for a product (no bytes read). */
export async function publicMarketplacePdfExists(slug: string): Promise<boolean> {
  try {
    const { data, error } = await privilegedStorageClient().rpc("marketplace_public_pdf_ref", { p_slug: slug });
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}
