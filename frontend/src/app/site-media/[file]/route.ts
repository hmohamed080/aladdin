import { createClient } from "@supabase/supabase-js";
import { readPublicEnv } from "@/lib/env";
import { SITE_MEDIA_PATH } from "@/lib/site-content/image-directories";
import { readSiteObject } from "@/server/storage/site-bucket";
import { SITE_MEDIA_MAX_BYTES } from "@/lib/site-content/site-media";

const HEADERS = { "x-content-type-options": "nosniff", "content-security-policy": "sandbox", "referrer-policy": "no-referrer" } as const;
const notFound = () => new Response(null, { status: 404, headers: { ...HEADERS, "cache-control": "public, max-age=60" } });

/**
 * `/site-media/<uuid>.<png|jpg|webp>`: a picture an Admin uploaded, for visitors. No session is read (a plain anonymous
 * database client), so the answer is the same for everyone and a CDN may keep it. The id is a random uuid; the key, bucket
 * and type come from the database, never from the URL, and a picture marked deleted answers 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const match = SITE_MEDIA_PATH.exec(`/site-media/${(await params).file}`);
  if (!match) return notFound();
  try {
    const env = readPublicEnv();
    const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.rpc("site_media_public", { p_id: match[1] });
    const found = data as { storage_key?: string; content_type?: string } | null;
    if (error || !found?.storage_key || !found.content_type || !found.storage_key.endsWith(`.${match[2]}`)) return notFound();
    const bytes = await readSiteObject(found.storage_key, SITE_MEDIA_MAX_BYTES + 1024 * 1024);
    return new Response(bytes as BodyInit, { headers: { ...HEADERS, "content-type": found.content_type, "content-length": String(bytes.byteLength),
      "cache-control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response(null, { status: 404, headers: { ...HEADERS, "cache-control": "no-store" } });
  }
}
