import { getMessages } from "@/lib/i18n/translate";
import { PageHeader } from "@/components/ui/workspace-layout";
import { StorefrontIcon } from "@/components/ui/icons";
import { requireApprovedSeller } from "@/features/marketplace/seller/seller-gate";
import Link from "next/link";
import { cn } from "@/lib/ui/cn";
import { GalleryBrowser } from "@/features/marketplace/seller/gallery-browser";
import { VideoManager } from "@/features/video/video-manager";
import { listMarketplaceGalleryVideos } from "@/server/queries/videos";
import { videoEnabled } from "@/server/video/playback";

export const dynamic = "force-dynamic";

/** /showroom/marketplace/gallery — every image, PDF and (when video is on) video the showroom uploaded; the gallery owns them and products only use them. */
export default async function MarketplaceGalleryPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { org, locale } = await requireApprovedSeller();
  const asked = (await searchParams).kind;
  const hasVideo = videoEnabled();
  const kind = asked === "pdf" ? "pdf" : asked === "video" && hasVideo ? "video" : "image";
  const videos = kind === "video" ? await listMarketplaceGalleryVideos(org.organizationId) : [];
  const t = getMessages(locale).marketplaceSeller.gallery;
  return (
    <div className="flex flex-col gap-lg">
      <PageHeader locale={locale} Icon={StorefrontIcon} title={t.title} subtitle={t.subtitle} />
      <nav className="flex gap-sm" aria-label={t.title}>
        {(hasVideo ? (["image", "pdf", "video"] as const) : (["image", "pdf"] as const)).map((k) => (
          <Link
            key={k}
            href={k === "image" ? "?" : `?kind=${k}`}
            aria-current={kind === k ? "page" : undefined}
            className={cn("rounded-pill border px-3 py-1.5 text-label", kind === k ? "bg-accent-solid text-on-accent" : "text-fg")}
          >
            {k === "pdf" ? t.tabPdf : k === "video" ? t.tabVideo : t.tabImages}
          </Link>
        ))}
      </nav>
      {kind === "video"
        ? <VideoManager scope="marketplace" organizationId={org.organizationId} videos={videos} canPublish={false} />
        : <GalleryBrowser key={kind} organizationId={org.organizationId} kind={kind} />}
    </div>
  );
}
