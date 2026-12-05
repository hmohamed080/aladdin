"use client";

import type { ReactNode } from "react";
import { LandingFooter } from "@/features/landing-preview/landing-footer";
import { LandingHeader } from "@/features/landing-preview/landing-header";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { useI18n } from "@/lib/i18n/context";
import { useLiveCart } from "./live/live-cart-store";
import brand from "@/styles/brand-2026.module.css";
import styles from "./marketplace.module.css";

/**
 * Page frame of the live, database-backed Marketplace: the landing header (with the guest cart of
 * real products; checkout itself is not open yet), the page, and the landing footer.
 */
export function MarketplaceShell({ children, header, footer, className = "" }: { children: ReactNode; showTitle?: boolean; header?: ReactNode; footer?: ReactNode; className?: string }) {
  const { dir } = useI18n();
  const liveCart = useLiveCart();
  return (
    <div className={`${brand.brand} ${styles.page} ${className}`} dir={dir} data-light-surface="">
      {header ?? (
        <div className={`${styles.container} ${styles.headerBand}`}>
          <div className={styles.headerSlot}><LandingHeader anchorBase="/" showCart={isMarketplaceOrderingEnabled()} cartCount={liveCart.count} active="marketplace" /></div>
        </div>
      )}
      <main className={styles.container}>{children}</main>
      {footer ?? <LandingFooter anchorBase="/" />}
    </div>
  );
}
