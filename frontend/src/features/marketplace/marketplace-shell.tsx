"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n/context";
import brand from "@/styles/brand-2026.module.css";
import styles from "./marketplace.module.css";

/**
 * Page frame of the live, database-backed Marketplace: the storefront header, the page, and the storefront footer.
 * Pages get the three props from `loadMarketFrame`.
 */
export function MarketplaceShell({ children, header, footer, className }: { children: ReactNode; header: ReactNode; footer: ReactNode; className: string }) {
  const { dir } = useI18n();
  return (
    <div className={`${brand.brand} ${styles.page} ${className}`} dir={dir} data-light-surface="" data-market-root="">
      {header}
      <main className={styles.container}>{children}</main>
      {footer}
    </div>
  );
}
