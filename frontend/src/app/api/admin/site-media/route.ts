import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { SITE_MEDIA_MAX_BYTES } from "@/lib/site-content/site-media";
import { uploadSiteMedia } from "@/server/site-media/upload";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "private, no-store" };
const refuse = (status: number, code: string) => NextResponse.json({ ok: false, code }, { status, headers: NO_STORE });

/**
 * Upload one picture from the media library or an image field (multipart: `file`, optional `label`). A route handler rather
 * than a Server Action only because an action body is limited to 1 MB. The same-origin check stands in for the action
 * framework's own origin check; the database checks `site_content.manage` again inside `admin_site_media_prepare`.
 */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return refuse(403, "siteContent.errors.forbidden");
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length <= 0 || length > SITE_MEDIA_MAX_BYTES + 64 * 1024) return refuse(413, "siteContent.media.errors.size");
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return refuse(401, "siteContent.errors.forbidden");
  let form: FormData;
  try { form = await request.formData(); } catch { return refuse(400, "siteContent.media.errors.invalid"); }
  const file = form.get("file");
  const label = form.get("label");
  if (!(file instanceof File)) return refuse(400, "siteContent.media.errors.invalid");
  const result = await uploadSiteMedia(supabase, file, typeof label === "string" ? label : "");
  if (!result.ok) return refuse(result.code === "siteContent.errors.forbidden" ? 403 : 422, result.code);
  return NextResponse.json(result, { headers: NO_STORE });
}
