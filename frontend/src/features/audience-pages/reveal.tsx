"use client";

import { useEffect, useRef, useState, type ElementType, type HTMLAttributes } from "react";
import styles from "./audience-page.module.css";

/**
 * Scroll reveal: the block slides in from the inline-end side and fades in each time 15% of it comes on screen, whether the visitor scrolls down or back up
 * (IntersectionObserver). Visitors who prefer reduced motion see it at once (the stylesheet turns the motion off).
 * `delay` (ms) staggers siblings; `soft` rises instead of sliding sideways, for blocks inside a clipped frame.
 */
export function Reveal({ as: Tag = "div", className = "", delay = 0, soft = false, style, children, ...rest }: { as?: ElementType; delay?: number; soft?: boolean } & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  // Content is visible by default (no JavaScript, failed bundle, no IntersectionObserver). The hidden state is armed only once the observer is running.
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return;
    // Arm and read the first position in one batch, so a block already on screen never flashes out.
    const r = el.getBoundingClientRect();
    setShown(r.top < window.innerHeight && r.bottom > 0);
    setArmed(true);
    // Plays every time the block comes into view, scrolling down or up: in at 15% visible, reset once fully off screen.
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.intersectionRatio >= 0.15) setShown(true);
        else if (!e.isIntersecting) setShown(false);
      }
    }, { threshold: [0, 0.15] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag {...rest} ref={ref} className={`${armed ? styles.reveal : ""} ${armed && soft ? styles.revealSoft : ""} ${armed && shown ? styles.revealIn : ""} ${className}`} style={delay ? { ...style, transitionDelay: `${delay}ms` } : style}>
      {children}
    </Tag>
  );
}
