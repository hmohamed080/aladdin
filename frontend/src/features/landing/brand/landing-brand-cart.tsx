"use client";

import Link from "next/link";
import { ShoppingBagIcon } from "@/components/ui/icons";
import { useLiveCart } from "../../marketplace/live/live-cart-store";
import type { Locale } from "@/lib/i18n/locales";
import styles from "./landing-brand.module.css";

/** Header cart link with the live count of the browser cart (the same store "Add to cart" writes). Shown only while the Marketplace is open. */
export function LandingBrandCart({ locale = "ar" }: { locale?: Locale } = {}) {
  const label = locale === "en" ? "Cart" : "السلة";
  const { count } = useLiveCart();
  return (
    <Link className={styles.cartLink} href="/market/cart" aria-label={count > 0 ? `${label} (${count})` : label}>
      <ShoppingBagIcon size={20} aria-hidden="true" />
      {count > 0 ? <span className={styles.cartBadge} aria-hidden="true">{count > 99 ? "99+" : count}</span> : null}
    </Link>
  );
}
