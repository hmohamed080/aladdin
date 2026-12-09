"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRightIcon, ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon, XIcon } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/context";
import { catchEarlyFailure } from "./early-image-failure";
import { useMarketplaceImageSrc } from "./image-urls";
import type { PublicProduct } from "./public-contract";
import styles from "./pdp.module.css";

const SLIDE_MS = 2800;

const copy = {
  ar: { list: "صور المنتج", pause: "إيقاف العرض التلقائي", play: "تشغيل العرض التلقائي", expand: "تكبير الصورة", close: "إغلاق", prev: "الصورة السابقة", next: "الصورة التالية", none: "لا توجد صورة" },
  en: { list: "Product images", pause: "Pause slideshow", play: "Play slideshow", expand: "Enlarge image", close: "Close", prev: "Previous image", next: "Next image", none: "No image available" },
} as const;

/**
 * Thumbnails plus a large preview that cross-fades to the next image on its own. It waits while the pointer or keyboard
 * focus is on the gallery or the viewer is open, can be paused, and never starts for a visitor who asked for reduced
 * motion. An image that fails to load gives way to the branded placeholder.
 */
export function ProductGallery({ images, index, onSelect, title }: { images: PublicProduct["images"]; index: number; onSelect: (index: number) => void; title: string }) {
  const imageSrc = useMarketplaceImageSrc();
  const { locale } = useI18n();
  const t = copy[locale];
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const viewer = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const several = images.length > 1;
  const active = Math.max(0, Math.min(index, images.length - 1));
  const current = images[active];
  const usable = current && !broken.has(current.image_id);
  const alt = current ? (locale === "ar" ? current.alt_text_ar : current.alt_text_en) || title : title;
  const step = (by: number) => onSelect((active + by + images.length) % images.length);
  const fail = (id: string) => setBroken((s) => new Set(s).add(id));

  // Hover zoom for a mouse only: the stage gets the pointer position as CSS variables, written straight to the element so
  // a mouse move never re-renders the gallery. Touch and pen keep the tap-to-enlarge viewer.
  const aim = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = stage.current;
    if (!box || e.pointerType !== "mouse") return;
    const rect = box.getBoundingClientRect();
    box.style.setProperty("--zoom-x", `${((e.clientX - rect.left) / rect.width) * 100}%`);
    box.style.setProperty("--zoom-y", `${((e.clientY - rect.top) / rect.height) * 100}%`);
    box.dataset.zoomed = "on";
  };
  const rest = () => {
    if (stage.current) delete stage.current.dataset.zoomed;
  };

  // `active` is a dependency, so a thumbnail click restarts the wait
  useEffect(() => {
    if (!several || paused || held || open) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => onSelect((active + 1) % images.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [active, held, images.length, onSelect, open, paused, several]);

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
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {several ? (
        <ul className={styles.thumbs} aria-label={t.list}>
          {images.map((img, i) => (
            <li key={img.image_id}>
              <button type="button" aria-label={`${i + 1} / ${images.length}`} aria-pressed={i === active} onClick={() => onSelect(i)}>
                {broken.has(img.image_id) ? null : (
                  // eslint-disable-next-line @next/next/no-img-element -- no-store proxy
                  <img src={imageSrc(img.image_id, "thumb")} alt="" loading="lazy" decoding="async" onError={() => fail(img.image_id)} />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={stage} className={styles.main} onPointerEnter={aim} onPointerMove={aim} onPointerLeave={rest}>
        {images.map((img, i) =>
          broken.has(img.image_id) ? null : (
            // eslint-disable-next-line @next/next/no-img-element -- no-store proxy
            <img
              key={img.image_id}
              ref={(el) => catchEarlyFailure(el, () => fail(img.image_id))}
              className={i === active ? `${styles.slide} ${styles.slideOn}` : styles.slide}
              src={imageSrc(img.image_id, "full")}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              alt={i === active ? alt : ""}
              aria-hidden={i === active ? undefined : true}
              onError={() => fail(img.image_id)}
            />
          ),
        )}
        {usable ? (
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
          <button type="button" className={`${styles.round} ${styles.pause}`} aria-label={paused ? t.play : t.pause} title={paused ? t.play : t.pause} onClick={() => setPaused((v) => !v)}>
            {paused ? <PlayIcon size={18} aria-hidden="true" /> : <PauseIcon size={18} aria-hidden="true" />}
          </button>
        ) : null}
      </div>
      {open && current ? (
        <dialog ref={viewer} className={styles.viewer} aria-label={title} onClose={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- no-store proxy */}
          <img src={imageSrc(current.image_id, "full")} alt={alt} />
          <div className={styles.viewerBar}>
            {several ? (
              <button type="button" className={styles.round} aria-label={t.prev} onClick={() => step(-1)}>
                {locale === "ar" ? <ChevronRightIcon size={20} aria-hidden="true" /> : <ChevronLeftIcon size={20} aria-hidden="true" />}
              </button>
            ) : null}
            <button type="button" className={styles.round} aria-label={t.close} onClick={() => setOpen(false)}>
              <XIcon size={20} aria-hidden="true" />
            </button>
            {several ? (
              <button type="button" className={styles.round} aria-label={t.next} onClick={() => step(1)}>
                {locale === "ar" ? <ChevronLeftIcon size={20} aria-hidden="true" /> : <ChevronRightIcon size={20} aria-hidden="true" />}
              </button>
            ) : null}
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
