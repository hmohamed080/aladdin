"use client";

import Image from "next/image";
import { isSiteMediaSrc } from "@/lib/site-content/image-directories";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { HeroAccordionContent } from "./landing-sections";
import styles from "./hero-accordion.module.css";

/**
 * The landing hero: five image panels, one open at a time (Change Proposal section 03), modelled on the Framer
 * "Alloy Accordion": numbered covers with vertical titles, an open panel with its message, images that lift and drift with
 * the pointer, optional autoplay with a progress circle and a pause control, click / tap / instant-or-delayed hover,
 * collapsible panels, a start panel, horizontal / vertical / automatic layout, and stacked headers on phones.
 *
 * - Keyboard: arrows, Home and End move between headers; Enter / Space open (or close, when collapsible).
 * - Autoplay pauses while the pointer or focus is inside and never runs under reduced motion.
 * - Everything, including radius and gap, comes from `content`, so the admin can edit it without code.
 */
const RING = 2 * Math.PI * 15;

export function HeroAccordion({ content, priorityImage = false }: { content: HeroAccordionContent; priorityImage?: boolean }) {
  const uid = useId();
  const panels = content.panels;
  const [active, setActive] = useState(Math.min(Math.max(content.startIndex, 0), panels.length - 1));
  const [playing, setPlaying] = useState(content.autoplay);
  const [reduced, setReduced] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(-1);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headers = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Counting pauses only while the pointer is on the open panel (so its text can be read) or focus is inside the group.
  const running = playing && !reduced && !focused && hovered !== active && panels.length > 1;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setActive((i) => (i + 1) % panels.length), content.autoplayMs);
    return () => clearTimeout(timer);
  }, [running, active, panels.length, content.autoplayMs]);

  useEffect(() => () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }, []);

  const clearHover = useCallback(() => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
  }, []);

  const toggle = (index: number) => {
    clearHover();
    setActive(content.collapsible && index === active ? -1 : index);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = panels.length - 1;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const horizontal = content.layout === "horizontal" || (content.layout === "auto" && window.matchMedia("(min-width: 701px)").matches);
    let next = -1;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === "ArrowDown" || (horizontal && event.key === (rtl ? "ArrowLeft" : "ArrowRight"))) next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowUp" || (horizontal && event.key === (rtl ? "ArrowRight" : "ArrowLeft"))) next = index === 0 ? last : index - 1;
    if (next < 0) return;
    event.preventDefault();
    setActive(next);
    headers.current[next]?.focus();
  };

  // Pointer drift: the open panel's image follows the mouse by a few pixels. Written straight to CSS variables, no re-render.
  const drift = (event: PointerEvent<HTMLLIElement>) => {
    if (!content.pointerMotion || reduced || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--px", String(((event.clientX - box.left) / box.width - 0.5).toFixed(3)));
    event.currentTarget.style.setProperty("--py", String(((event.clientY - box.top) / box.height - 0.5).toFixed(3)));
  };
  const settle = (event: PointerEvent<HTMLLIElement>) => {
    event.currentTarget.style.setProperty("--px", "0");
    event.currentTarget.style.setProperty("--py", "0");
  };

  // Hovering anywhere on a panel opens it (mouse only), after the configured delay.
  const hoverOpen = (event: PointerEvent<HTMLLIElement>, index: number, open: boolean) => {
    if (event.pointerType !== "mouse" || open) return;
    clearHover();
    if (content.hoverDelayMs <= 0) setActive(index);
    else hoverTimer.current = setTimeout(() => setActive(index), content.hoverDelayMs);
  };

  const vars = { "--ha-radius": `${content.radius}px`, "--ha-gap": `${content.gap}px` } as CSSProperties;

  return (
    <div
      className={styles.root}
      style={vars}
      data-layout={content.layout}
      role="group"
      aria-roledescription="carousel"
      aria-label={content.label}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={() => setFocused(false)}
    >
      <ul className={styles.track}>
        {panels.map((panel, index) => {
          const open = index === active;
          const buttonId = `${uid}-h${index}`;
          const regionId = `${uid}-r${index}`;
          return (
            <li key={panel.id} className={styles.panel} data-open={open || undefined} onPointerMove={drift} onPointerEnter={(event) => { setHovered(index); hoverOpen(event, index, open); }} onPointerLeave={(event) => { setHovered(-1); clearHover(); settle(event); }}>
              <Image src={panel.image.src} alt={open ? panel.image.alt : ""} fill sizes="(max-width: 700px) 100vw, 60vw" className={styles.img} priority={priorityImage && index === 0} unoptimized={isSiteMediaSrc(panel.image.src)} />
              {content.autoplay ? (
                <button type="button" className={styles.toggle} aria-pressed={!playing} aria-label={playing ? content.pause : content.play} onClick={() => setPlaying((p) => !p)} disabled={reduced}>
                  <svg viewBox="0 0 36 36" aria-hidden="true">
                    <circle className={styles.ringTrack} cx="18" cy="18" r="15" />
                    {running && open ? <circle key={active} className={styles.ring} cx="18" cy="18" r="15" strokeDasharray={RING} style={{ animationDuration: `${content.autoplayMs}ms` }} /> : null}
                    {playing ? <path d="M14 12v12M22 12v12" className={styles.glyph} /> : <path d="M15 12l9 6-9 6z" className={styles.glyphFill} />}
                  </svg>
                </button>
              ) : null}
              <div className={styles.dock}>
                <button
                  type="button"
                  id={buttonId}
                  ref={(node) => { headers.current[index] = node; }}
                  className={styles.header}
                  aria-expanded={open}
                  aria-controls={regionId}
                  onClick={() => toggle(index)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                >
                  <b aria-hidden="true">{String(index + 1).padStart(2, "0")}</b>
                  <span>{panel.title}</span>
                </button>
                <div id={regionId} role="region" aria-labelledby={buttonId} className={styles.body} inert={!open}>
                  <h2>{panel.headline}</h2>
                  <p>{panel.body}</p>
                  <a className={styles.cta} href={panel.cta.href} tabIndex={open ? 0 : -1}>{panel.cta.label}</a>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
