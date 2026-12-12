"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon, PlayIcon, XIcon } from "@/components/ui/icons";
import { VideoPlayer } from "@/features/video/video-player";
import { useI18n } from "@/lib/i18n/context";
import type { VideoPlayback } from "@/server/video/playback";
import { catchEarlyFailure } from "./early-image-failure";
import { useMarketplaceImageSrc } from "./image-urls";
import type { PublicProduct } from "./public-contract";
import styles from "./pdp.module.css";

const copy = {
  ar: { list: "صور المنتج", expand: "تكبير الصورة", close: "إغلاق", prev: "الصورة السابقة", next: "الصورة التالية", none: "لا توجد صورة" },
  en: { list: "Product images", expand: "Enlarge image", close: "Close", prev: "Previous image", next: "Next image", none: "No image available" },
} as const;

/**
 * Thumbnails beside a large preview, as on Noon. The visitor changes the image themselves (thumbnail or the
 * enlarged viewer) or the arrows on the picture; nothing advances on its own. A mouse over the preview zooms it around the pointer. An image that fails to load
 * gives way to the branded placeholder. The product's one video is the last thumbnail and plays in the same frame, only
 * when the visitor presses play; it has no zoom and no enlarged viewer.
 */
export function ProductGallery({ images, index, onSelect, title, video = null, videoLabels }: {
  images: PublicProduct["images"]; index: number; onSelect: (index: number) => void; title: string;
  video?: VideoPlayback | null; videoLabels: { name: string; play: string; unavailable: string };
}) {
  const imageSrc = useMarketplaceImageSrc();
  const { locale } = useI18n();
  const t = copy[locale];
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const viewer = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const total = images.length + (video ? 1 : 0);
  const several = total > 1;
  const active = Math.max(0, Math.min(index, total - 1));
  const playing = video !== null && active === images.length;
  const current = playing ? undefined : images[active];
  const usable = current && !broken.has(current.image_id);
  const alt = current ? (locale === "ar" ? current.alt_text_ar : current.alt_text_en) || title : title;
  const step = (by: number) => onSelect((active + by + total) % total);
  // the enlarged viewer is for pictures only: it never moves onto the video
  const stepImage = (by: number) => onSelect((active + by + images.length) % images.length);
  const fail = (id: string) => setBroken((s) => new Set(s).add(id));

  // Hover zoom for a mouse only: the stage gets the pointer position as CSS variables, written straight to the element so
  // a mouse move never re-renders the gallery. Touch and pen keep the tap-to-enlarge viewer.
  const aim = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = stage.current;
    if (!box || playing || e.pointerType !== "mouse") return;
    const rect = box.getBoundingClientRect();
    box.style.setProperty("--zoom-x", `${((e.clientX - rect.left) / rect.width) * 100}%`);
    box.style.setProperty("--zoom-y", `${((e.clientY - rect.top) / rect.height) * 100}%`);
    box.dataset.zoomed = "on";
  };
  const rest = () => {
    if (stage.current) delete stage.current.dataset.zoomed;
  };

  useEffect(() => {
    if (open) viewer.current?.showModal?.();
  }, [open]);

  const placeholder = (
    <span className={styles.placeholder}>
      <Image src="/landing-brand/mark-navy.png" alt="" width={96} height={96} />
      <span>{t.none}</span>
    </span>
  );

  return (
    <div
      className={several ? styles.gallery : `${styles.gallery} ${styles.single}`}
      data-gallery={several ? "strip" : "single"}
    >
      {several ? (
        <ul className={styles.thumbs} aria-label={t.list}>
          {images.map((img, i) => (
            <li key={img.image_id}>
              <button type="button" aria-label={`${i + 1} / ${total}`} aria-pressed={i === active} onClick={() => onSelect(i)}>
                {broken.has(img.image_id) ? null : (
                  // eslint-disable-next-line @next/next/no-img-element -- no-store proxy
                  <img src={imageSrc(img.image_id, "thumb")} alt="" loading="lazy" decoding="async" onError={() => fail(img.image_id)} />
                )}
              </button>
            </li>
          ))}
          {video ? (
            <li>
              <button type="button" className={styles.videoThumb} aria-label={videoLabels.name} aria-pressed={playing} onClick={() => onSelect(images.length)}>
                {video.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element -- media Worker URL
                  <img src={video.poster} alt="" loading="lazy" decoding="async" />
                ) : null}
                <PlayIcon size={22} aria-hidden="true" />
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
      <div ref={stage} className={styles.main} onPointerEnter={aim} onPointerMove={aim} onPointerLeave={rest}>
        {images.map((img, i) =>
          broken.has(img.image_id) ? null : (
            // eslint-disable-next-line @next/next/no-img-element -- no-store proxy
            <img
              key={img.image_id}
              ref={(el) => catchEarlyFailure(el, () => fail(img.image_id))}
              className={`${styles.slide} ${i === active ? styles.slideOn : i < active ? styles.slideBefore : styles.slideAfter}`}
              src={imageSrc(img.image_id, "full")}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              alt={i === active ? alt : ""}
              aria-hidden={i === active ? undefined : true}
              onError={() => fail(img.image_id)}
            />
          ),
        )}
        {playing ? (
          <div className={styles.videoStage} data-testid="product-video">
            <VideoPlayer fill source={video} title={video.title} width={video.width} height={video.height}
              labels={{ play: videoLabels.play, unavailable: videoLabels.unavailable }} />
          </div>
        ) : usable ? (
          <>
            <button type="button" className={styles.zoom} tabIndex={-1} aria-hidden="true" onClick={() => setOpen(true)} />
            <button type="button" className={`${styles.round} ${styles.expand}`} aria-label={t.expand} title={t.expand} onClick={() => setOpen(true)}>
              <ArrowUpRightIcon size={20} aria-hidden="true" />
            </button>
          </>
        ) : (
          placeholder
        )}
        {several ? (
          <>
            <button type="button" className={`${styles.arrow} ${styles.prev}`} aria-label={t.prev} title={t.prev} onClick={() => step(-1)}>
              {locale === "ar" ? <ChevronRightIcon size={22} aria-hidden="true" /> : <ChevronLeftIcon size={22} aria-hidden="true" />}
            </button>
            <button type="button" className={`${styles.arrow} ${styles.next}`} aria-label={t.next} title={t.next} onClick={() => step(1)}>
              {locale === "ar" ? <ChevronLeftIcon size={22} aria-hidden="true" /> : <ChevronRightIcon size={22} aria-hidden="true" />}
            </button>
          </>
        ) : null}
      </div>
      {open && current ? (
        <dialog ref={viewer} className={styles.viewer} aria-label={title} onClose={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- no-store proxy */}
          <img src={imageSrc(current.image_id, "original")} alt={alt} />
          <div className={styles.viewerBar}>
            {images.length > 1 ? (
              <button type="button" className={styles.round} aria-label={t.prev} onClick={() => stepImage(-1)}>
                {locale === "ar" ? <ChevronRightIcon size={20} aria-hidden="true" /> : <ChevronLeftIcon size={20} aria-hidden="true" />}
              </button>
            ) : null}
            <button type="button" className={styles.round} aria-label={t.close} onClick={() => setOpen(false)}>
              <XIcon size={20} aria-hidden="true" />
            </button>
            {images.length > 1 ? (
              <button type="button" className={styles.round} aria-label={t.next} onClick={() => stepImage(1)}>
                {locale === "ar" ? <ChevronLeftIcon size={20} aria-hidden="true" /> : <ChevronRightIcon size={20} aria-hidden="true" />}
              </button>
            ) : null}
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
