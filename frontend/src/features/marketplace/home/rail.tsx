"use client";

import { useRef, type ReactNode } from "react";
import styles from "./marketplace-home.module.css";

/**
 * A horizontally scrolling row of cards with previous / next buttons (the "rail" of the marketplace concept). Scroll-snap,
 * touch and trackpad scrolling work natively; the buttons move by most of a screenful and follow the reading direction.
 */
export function Rail({ children, label, prev, next, dir }: { children: ReactNode; label: string; prev: string; next: string; dir: "rtl" | "ltr" }) {
  const scroller = useRef<HTMLUListElement>(null);
  const move = (forward: boolean) => {
    const el = scroller.current;
    if (!el) return;
    const sign = (forward ? 1 : -1) * (dir === "rtl" ? -1 : 1);
    el.scrollBy({ left: sign * el.clientWidth * 0.85, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div className={styles.rail}>
      <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} aria-label={prev} onClick={() => move(false)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={dir === "rtl" ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <ul ref={scroller} className={styles.scroller} aria-label={label}>{children}</ul>
      <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} aria-label={next} onClick={() => move(true)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={dir === "rtl" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </div>
  );
}
