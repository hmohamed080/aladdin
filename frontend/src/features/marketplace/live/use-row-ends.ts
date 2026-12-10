import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Whether a sideways row is at its first or last card, so the arrow with nowhere left to go is switched off.
 * `scrollLeft` counts down from 0 right to left, hence the abs. Call `measure` from the row's `onScroll`.
 */
export function useRowEnds(content: unknown) {
  const track = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const at = Math.abs(el.scrollLeft);
    const next = { start: at < 2, end: at + el.clientWidth >= el.scrollWidth - 2 };
    setEnds((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, content]);
  return { track, ends, measure };
}

/** One press moves one full row, following the reading direction. */
export function slideRow(el: HTMLElement | null, forward: boolean, dir: "rtl" | "ltr") {
  if (!el) return;
  const sign = (forward ? 1 : -1) * (dir === "rtl" ? -1 : 1);
  const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  el.scrollBy({ left: sign * (el.clientWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)), behavior });
}
