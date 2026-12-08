import { cookies } from "next/headers";
import { getServerSupabase } from "@/lib/supabase/server";
import { getMessages } from "@/lib/i18n/translate";
import { resolveLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { AdminHeader } from "@/features/admin/parts";
import { StatePanel } from "@/components/ui/primitives";
import { VideoReviewCard, type ReviewVideo } from "@/features/admin/marketplace/video-review";
import { privateVideoPlayback, videoEnabled } from "@/server/video/playback";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

/**
 * Marketplace video review. Lists the showroom videos (gallery videos, used on products or not) with a finished video waiting for a decision. The videos
 * play under the reviewer's own session (the media Worker asks media_edge_video, which admits
 * marketplace_media.moderate). The RPCs re-check the permission; no service credential is used here.
 */
export default async function AdminMarketplaceVideosPage() {
  await requireAdminRoute("/admin/marketplace/videos");
  const supabase = await getServerSupabase();
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const m = getMessages(locale).adminMarketplace.videos;

  const queue = await supabase.rpc("admin_marketplace_video_queue", { p_limit: 50 });
  if (queue.error) {
    return (
      <div className="flex flex-col gap-lg">
        <AdminHeader locale={locale} title={m.title} subtitle={m.subtitle} />
        <StatePanel tone="danger" title={queue.error.code === "42501" ? m.errors.not_permitted : m.errors.unexpected} />
      </div>
    );
  }
  // One video is judged once, wherever it is used: the queue lists videos, grouped here by showroom.
  const rows = queue.data ?? [];
  const sections: { organizationId: string; name: string; videos: ReviewVideo[] }[] = [];
  for (const v of rows) {
    const video: ReviewVideo = {
      id: v.video_id, title: v.title, state: "ready", reviewStatus: "pending",
      width: v.width, height: v.height, reviewReason: null,
      playback: videoEnabled()
        ? await privateVideoPlayback(supabase, { id: v.video_id, title: v.title,
            durationSeconds: v.duration_seconds === null ? null : Number(v.duration_seconds),
            width: v.width, height: v.height, hasPoster: v.has_poster, position: null, createdAt: v.uploaded_at }).catch(() => null)
        : null,
    };
    const section = sections.find((s) => s.organizationId === v.organization_id);
    if (section) section.videos.push(video);
    else sections.push({ organizationId: v.organization_id, name: v.organization_name, videos: [video] });
  }

  return (
    <div className="flex flex-col gap-lg">
      <AdminHeader locale={locale} title={m.title} subtitle={m.subtitle} count={rows.length} />
      {sections.length === 0 ? <StatePanel title={m.empty} /> : null}
      {sections.map((section) => (
        <section key={section.organizationId} className="flex flex-col gap-sm" aria-label={section.name}>
          <h2 className="text-title text-fg">{section.name}</h2>
          <ul className="grid gap-lg sm:grid-cols-2 xl:grid-cols-3">
            {section.videos.map((v) => <li key={v.id}><VideoReviewCard video={v} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
