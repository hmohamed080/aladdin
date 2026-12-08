import "server-only";

import { privilegedStorageClient } from "@/server/storage/media";
import { publicVideoPlayback, type VideoPlayback } from "@/server/video/playback";

/**
 * The video the PUBLIC product page shows, or null. `marketplace_public_video` is granted to service_role ONLY and
 * answers only for an admin-approved, ready video of a published product of a public seller. The media Worker applies the
 * same rule on every request, so the URL needs no ticket and discloses nothing by itself.
 */
export async function loadPublicMarketplaceVideo(slug: string): Promise<VideoPlayback | null> {
  try {
    const { data, error } = await privilegedStorageClient().rpc("marketplace_public_video", { p_slug: slug });
    const row = Array.isArray(data)
      ? (data[0] as { video_id: string; title: string; duration_seconds: number | null; width: number | null; height: number | null; has_poster: boolean } | undefined)
      : undefined;
    if (error || !row) return null;
    return publicVideoPlayback({
      id: row.video_id,
      title: row.title,
      durationSeconds: row.duration_seconds,
      width: row.width,
      height: row.height,
      hasPoster: row.has_poster,
    });
  } catch {
    return null;
  }
}
