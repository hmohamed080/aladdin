"use client";

import type { ReactNode } from "react";
import { slideRow, useRowEnds } from "../live/use-row-ends";
import styles from "./marketplace-home.module.css";

/**
 * A horizontally scrolling row of cards with previous / next buttons (the "rail" of the marketplace concept). Scroll-snap,
 * touch and trackpad scrolling work natively; the buttons move one full row, follow the reading direction and are off at
 * the first and last card.
 */
export function Rail({ children, label, prev, next, dir }: { children: ReactNode; label: string; prev: string; next: string; dir: "rtl" | "ltr" }) {
  const { track: scroller, ends, measure } = useRowEnds(children);
  const move = (forward: boolean) => slideRow(scroller.current, forward, dir);
  return (
    <div className={styles.rail}>
      <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} aria-label={prev} disabled={ends.start} onClick={() => move(false)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={dir === "rtl" ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <ul ref={scroller} className={styles.scroller} aria-label={label} onScroll={measure}>{children}</ul>
      <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} aria-label={next} disabled={ends.end} onClick={() => move(true)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={dir === "rtl" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </div>
  );
}
