"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cartCopy } from "../marketplace-cart-copy";
import type { Locale } from "../marketplace-types";
import { slideRow, useRowEnds } from "./use-row-ends";
import styles from "../marketplace-cart.module.css";

/** A card holding one row of products that scrolls sideways, with a round arrow on each edge. */
export function Shelf({ id, title, items, locale, dir, more }: { id: string; title: string; items: { key: string; node: ReactNode }[]; locale: Locale; dir: "rtl" | "ltr"; more?: { href: string; label: string } }) {
  const t = cartCopy[locale];
  const { track, ends, measure } = useRowEnds(items.length);
  if (items.length === 0) return null;
  const slide = (forward: boolean) => slideRow(track.current, forward, dir);
  return (
    <section className={styles.also} aria-labelledby={id}>
      <div className={styles.alsoHead}>
        <h2 id={id} data-plain>{title}</h2>
        {more ? <Link href={more.href}>{more.label}</Link> : null}
      </div>
      <div className={styles.rail}>
        <button type="button" className={styles.railPrev} aria-label={t.prev} disabled={ends.start} onClick={() => slide(false)}><ChevronLeftIcon size={18} aria-hidden="true" /></button>
        <ul ref={track} className={styles.track} onScroll={measure}>
          {items.map((item) => <li key={item.key}>{item.node}</li>)}
        </ul>
        <button type="button" className={styles.railNext} aria-label={t.next} disabled={ends.end} onClick={() => slide(true)}><ChevronRightIcon size={18} aria-hidden="true" /></button>
      </div>
    </section>
  );
}
