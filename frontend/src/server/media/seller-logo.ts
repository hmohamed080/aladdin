import "server-only";

import { storedObjectCeiling } from "@/server/media/limits";
import { readBoundedBody } from "@/server/storage/validation";
import { mediaProvider, privilegedStorageClient } from "@/server/storage/media";

/**
 * The business logo of a PUBLIC seller. The organization image is a members-only object; the shop shows it only
 * through this reference, which `marketplace_public_seller_logo_ref` (service role only) returns while the seller is
 * an enabled public seller and the image is the current, ready one. The browser gets bytes from
 * `/market/sellers/<slug>/logo`, never a bucket, key or signed URL.
 */
type LogoRef = { object_key: string; content_type: string; provider: string };

async function logoRef(slug: string): Promise<LogoRef | null> {
  try {
    const { data, error } = await privilegedStorageClient().rpc("marketplace_public_seller_logo_ref", { p_slug: slug });
    const ref = Array.isArray(data) ? (data[0] as Partial<LogoRef> | undefined) : undefined;
    if (error || !ref?.object_key || !ref.content_type) return null;
    return { object_key: ref.object_key, content_type: ref.content_type, provider: ref.provider ?? "supabase" };
  } catch {
    return null;
  }
}

/** The route the page may point an <img> at, or null while the seller has no public logo. */
export async function publicSellerLogoSrc(slug: string | null | undefined): Promise<string | null> {
  if (!slug) return null;
  return (await logoRef(slug)) ? `/market/sellers/${slug}/logo` : null;
}

export async function loadPublicSellerLogo(slug: string): Promise<{ bytes: ArrayBuffer; mimeType: string } | null> {
  const ref = await logoRef(slug);
  if (!ref) return null;
  try {
    const provider = await mediaProvider(privilegedStorageClient(), "organization", ref.provider === "r2" ? "r2" : "supabase", ref.object_key);
    const url = await provider.getReadAccess(ref.object_key, 30);
    const bytes = await readBoundedBody(await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30_000) }), storedObjectCeiling("image"));
    return { bytes: bytes.slice().buffer, mimeType: ref.content_type };
  } catch {
    return null;
  }
}
