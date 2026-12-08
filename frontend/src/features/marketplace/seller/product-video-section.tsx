"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, InlineError } from "@/components/ui/primitives";
import { Button } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import type { ManagedVideo } from "@/server/queries/videos";
import { VideoCard, VideoUploader, useProcessingRefresh } from "@/features/video/video-manager";
import { clearProductVideoAction, setProductVideoAction } from "@/server/actions/marketplace-seller";
import { errorKey } from "./errors";

/**
 * The video of a saved product (ADR-0039). The gallery owns every video; the product only USES one. The seller
 * picks a video already in the gallery (no extra storage, no second review) or uploads a new one, which joins the
 * gallery and is used here in the same step. Removing it from the product keeps it in the gallery.
 */
export function ProductVideoSection({ productId, current, gallery }: {
  productId: string;
  /** The video this product shows, or null. */
  current: ManagedVideo | null;
  /** Every video of the showroom's gallery. */
  gallery: ManagedVideo[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useProcessingRefresh(current ? [current] : []);

  // A failed or rejected video cannot be used; the one already on the product is shown above.
  const usable = gallery.filter((v) => v.id !== current?.id && v.state !== "failed" && v.review?.status !== "rejected");

  async function use(videoId: string) {
    setBusy(true);
    setError(null);
    const r = await setProductVideoAction(productId, videoId);
    setBusy(false);
    if (!r.ok) return setError(t(errorKey(r.code)));
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-lg" data-testid="product-video" aria-labelledby="product-video-title">
      <div className="flex flex-col gap-1">
        <h2 id="product-video-title" className="text-title text-fg">{t("video.title")}</h2>
        <p className="max-w-prose text-body text-fg-secondary">{t("video.subtitleMarketplace")}</p>
      </div>
      {error ? <InlineError>{error}</InlineError> : null}
      {current ? (
        <div className="flex flex-col gap-sm">
          <h3 className="text-label font-medium text-fg">{t("video.current")}</h3>
          <div className="max-w-md">
            <VideoCard video={current} canPublish={false} onChange={() => router.refresh()}
              onRemove={async () => (await clearProductVideoAction(productId)).ok} />
          </div>
        </div>
      ) : null}
      {usable.length > 0 ? (
        <div className="flex flex-col gap-sm">
          <h3 className="text-label font-medium text-fg">{t("video.pickTitle")}</h3>
          <ul className="grid gap-sm sm:grid-cols-2 xl:grid-cols-3">
            {usable.map((video) => (
              <li key={video.id}>
                <Card pad="sm" className="flex flex-col gap-sm">
                  <p className="truncate text-label font-medium text-fg">{video.title}</p>
                  <p className="text-caption text-fg-secondary">
                    {video.state === "ready" ? t(`video.review.${video.review?.status ?? "pending"}`) : t(`video.state.${video.state}`)}
                  </p>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void use(video.id)}>{t("video.use")}</Button>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      ) : current ? null : (
        <p className="text-body text-fg-muted">{t("video.pickNone")}</p>
      )}
      {current ? null : (
        <div className="flex flex-col gap-sm">
          <h3 className="text-label font-medium text-fg">{t("video.uploadNew")}</h3>
          <VideoUploader scope="marketplace" productId={productId} onDone={() => router.refresh()} />
        </div>
      )}
    </section>
  );
}
