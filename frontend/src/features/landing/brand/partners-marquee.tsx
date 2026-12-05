"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PartnerBrand } from "./landing-brand-content";
import styles from "./landing-brand.module.css";

const DEFAULT_SPEED_PX_PER_SEC = 48;
const MAX_REPEAT_COUNT = 32;

export type MarqueeMetrics = {
  groupWidth: number;
  repeatCount: number;
  durationSeconds: number;
};

/**
 * Pure calculation for seamless marquee repetition and constant-speed duration.
 * Repeats the partner group enough times that `(repeatCount - 1) * groupWidth >= viewportWidth`,
 * preventing gaps on viewports from 360px up to 2560px+ when translating by one group width.
 */
export function computeMarqueeMetrics(
  viewportWidth: number,
  groupWidth: number,
  speedPxPerSec = DEFAULT_SPEED_PX_PER_SEC,
): MarqueeMetrics {
  if (!Number.isFinite(groupWidth) || groupWidth <= 0) {
    return { groupWidth: 0, repeatCount: 6, durationSeconds: 28 };
  }
  const safeViewport = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1440;
  const safeSpeed = Number.isFinite(speedPxPerSec) && speedPxPerSec > 0 ? speedPxPerSec : DEFAULT_SPEED_PX_PER_SEC;
  const repeatCount = Math.min(MAX_REPEAT_COUNT, Math.max(2, Math.ceil(safeViewport / groupWidth) + 2));
  const durationSeconds = Math.max(6, Number((groupWidth / safeSpeed).toFixed(2)));
  return { groupWidth, repeatCount, durationSeconds };
}

function initialRepeatCount(partnerCount: number): number {
  const estimatedGroupWidth = Math.max(partnerCount, 1) * 140;
  return Math.min(MAX_REPEAT_COUNT, Math.max(4, Math.ceil(2560 / estimatedGroupWidth) + 2));
}

export function PartnersMarquee({
  partners,
  label,
  dir: explicitDir,
  speedPxPerSec = DEFAULT_SPEED_PX_PER_SEC,
}: {
  partners: readonly PartnerBrand[];
  label: string;
  dir?: "rtl" | "ltr";
  speedPxPerSec?: number;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLUListElement>(null);
  const [brokenLogos, setBrokenLogos] = useState<Record<string, true>>({});
  const [detectedDir, setDetectedDir] = useState<"rtl" | "ltr">(explicitDir ?? "rtl");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [metrics, setMetrics] = useState<MarqueeMetrics>(() => ({
    groupWidth: 0,
    repeatCount: initialRepeatCount(partners.length),
    durationSeconds: 28,
  }));

  const activeDir = explicitDir ?? detectedDir;

  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    const group = groupRef.current;
    if (!viewport || !group) return;
    if (!explicitDir && typeof window !== "undefined") {
      const computed = window.getComputedStyle(viewport).direction;
      if (computed === "ltr" || computed === "rtl") setDetectedDir(computed);
    }
    const viewportWidth = viewport.getBoundingClientRect().width;
    const groupWidth = group.getBoundingClientRect().width;
    if (groupWidth <= 0) return;
    const next = computeMarqueeMetrics(viewportWidth, groupWidth, speedPxPerSec);
    setMetrics((prev) =>
      Math.abs(prev.groupWidth - next.groupWidth) < 0.5 && prev.repeatCount === next.repeatCount
        ? prev
        : next,
    );
  }, [explicitDir, speedPxPerSec]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", sync);
      return () => media.removeEventListener("change", sync);
    }
    return undefined;
  }, []);

  useEffect(() => {
    measure();
    const viewport = viewportRef.current;
    const group = groupRef.current;
    if (!viewport || !group) return;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver === "function") {
      observer = new ResizeObserver(measure);
      observer.observe(viewport);
      observer.observe(group);
    }
    window.addEventListener("resize", measure, { passive: true });
    let cancelled = false;
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (fonts?.ready) {
      void fonts.ready.then(() => {
        if (!cancelled) measure();
      });
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, partners, reducedMotion]);

  const markBroken = (id: string) => {
    setBrokenLogos((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const trackStyle = useMemo<CSSProperties | undefined>(() => {
    if (reducedMotion || metrics.groupWidth <= 0) return undefined;
    const shift = activeDir === "rtl" ? metrics.groupWidth : -metrics.groupWidth;
    return {
      "--marquee-shift": `${shift}px`,
      "--marquee-duration": `${metrics.durationSeconds}s`,
    } as CSSProperties;
  }, [activeDir, metrics.durationSeconds, metrics.groupWidth, reducedMotion]);

  if (partners.length === 0) return null;

  const copies = reducedMotion ? 1 : metrics.repeatCount;
  const animated = !reducedMotion && metrics.groupWidth > 0;

  return (
    <div
      ref={viewportRef}
      className={`${styles.marquee} ${reducedMotion ? styles.marqueeStatic : ""}`}
      role="region"
      aria-label={label}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-animated={animated ? "true" : "false"}
      style={trackStyle}
    >
      <div className={`${styles.track} ${animated ? styles.trackAnimated : ""}`}>
        {Array.from({ length: copies }, (_, copyIdx) => (
          <ul
            key={copyIdx}
            ref={copyIdx === 0 ? groupRef : undefined}
            className={`${styles.marqueeGroup} ${reducedMotion ? styles.marqueeGroupStatic : ""}`}
            aria-hidden={copyIdx > 0 ? "true" : undefined}
          >
            {partners.map((partner) => {
              const showLogo = Boolean(partner.logoSrc) && !brokenLogos[partner.id];
              const inner = showLogo ? (
                // eslint-disable-next-line @next/next/no-img-element -- dynamic partner logos with immediate text fallback on error
                <img
                  src={partner.logoSrc}
                  alt={copyIdx === 0 ? (partner.logoAlt ?? partner.name) : ""}
                  className={styles.partnerLogo}
                  loading="lazy"
                  decoding="async"
                  onError={() => markBroken(partner.id)}
                />
              ) : (
                <span className={styles.partnerName}>{partner.name}</span>
              );

              return (
                <li key={`${copyIdx}-${partner.id}`} className={styles.partnerItem}>
                  {partner.href ? (
                    <a
                      href={partner.href}
                      className={styles.partnerLink}
                      tabIndex={copyIdx > 0 ? -1 : undefined}
                    >
                      {inner}
                    </a>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}
