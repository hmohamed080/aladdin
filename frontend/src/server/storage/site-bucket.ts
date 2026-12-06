import "server-only";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { readStorageEnv } from "@/lib/env/storage";
import { isSiteMediaKey } from "@/lib/storage/site-media";
import { createR2Client } from "./r2-provider";
import { readBoundedBody } from "./validation";

/**
 * The site bucket (`R2_SITE_BUCKET`, no CORS, no public domain): the only objects here are admin-uploaded pictures under
 * `site/shared/<uuid>/original.<ext>`. Every call refuses a key outside that scheme, so an id from a request can never reach
 * the user-media layout, and the client comes from `createR2Client`, which runs the wrong-environment check first.
 */
function siteBucket(key: string): string {
  const bucket = readStorageEnv().R2_SITE_BUCKET;
  if (!bucket) throw new Error("site media bucket is not configured");
  if (!isSiteMediaKey(key)) throw new Error("invalid site media key");
  return bucket;
}

/** Written once: an existing object is never overwritten (an id is used by exactly one upload). */
export async function putSiteObject(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  await createR2Client().send(new PutObjectCommand({ Bucket: siteBucket(key), Key: key, Body: bytes, ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable", IfNoneMatch: "*" }));
}

export async function readSiteObject(key: string, maxBytes: number): Promise<Uint8Array> {
  const url = await getSignedUrl(createR2Client(), new GetObjectCommand({ Bucket: siteBucket(key), Key: key }), { expiresIn: 30 });
  // "manual": a redirect is never followed, so a signed URL cannot be bounced to another host.
  return readBoundedBody(await fetch(url, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(30_000) }), maxBytes);
}

/** Deleting an absent key is a no-op in R2. */
export async function deleteSiteObject(key: string): Promise<void> {
  await createR2Client().send(new DeleteObjectCommand({ Bucket: siteBucket(key), Key: key }));
}
