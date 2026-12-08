import { getServerSupabase } from "@/lib/supabase/server";
import { deliverMedia, mediaNotFound } from "@/server/storage/delivery";

export const dynamic = "force-dynamic";

/**
 * `/showroom/marketplace/pdf/<fileId>` — the seller opens one of their own gallery PDFs. The database decides:
 * `marketplace_gallery_file_key` refuses a file of another showroom, and the media resolver re-checks the read.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  if (!UUID.test(fileId)) return mediaNotFound();
  const supabase = await getServerSupabase();
  const { data: key, error } = await supabase.rpc("marketplace_gallery_file_key", { p_file_id: fileId });
  if (error || typeof key !== "string" || !key.endsWith(".pdf")) return mediaNotFound();
  return deliverMedia(supabase, "marketplace", key);
}
