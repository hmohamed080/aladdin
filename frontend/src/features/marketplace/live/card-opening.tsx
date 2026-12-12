"use client";

import { useLinkStatus } from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import type { Locale } from "../marketplace-types";
import { liveCopy } from "./live-copy";
import styles from "./card-opening.module.css";

/** Sits inside a link of the card and says when that link's page is on its way. */
function PendingProbe({ onChange }: { onChange: (pending: boolean) => void }) {
  const { pending } = useLinkStatus();
  useEffect(() => onChange(pending), [pending, onChange]);
  return null;
}

/**
 * A product card that opens from anywhere on it, with a spinner over it until the product page arrives.
 * Put `onClick` and `className` on the card (it must be positioned), `overlay` inside it, `link` on its main link
 * to the product, and `probe` inside every link to the product.
 */
export function useCardOpening(locale: Locale) {
  const link = useRef<HTMLAnchorElement>(null);
  const [pending, setPending] = useState(false);
  const report = useCallback((value: boolean) => setPending(value), []);
  const onClick = (event: MouseEvent) => {
    // links and buttons do their own job; a click that ends a text selection is not a visit
    if ((event.target as Element).closest("a, button, input, select, label") || window.getSelection()?.toString()) return;
    if (event.ctrlKey || event.metaKey) window.open(link.current?.href, "_blank", "noopener");
    else link.current?.click();
  };
  return {
    link,
    onClick,
    className: styles.openable,
    probe: <PendingProbe onChange={report} />,
    overlay: pending ? (
      <span className={styles.opening} role="status" aria-label={liveCopy[locale].opening}>
        <span className={styles.spinner} aria-hidden="true" />
      </span>
    ) : null,
  };
}
