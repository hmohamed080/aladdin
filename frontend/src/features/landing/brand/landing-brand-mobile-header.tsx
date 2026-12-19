"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LandingBrandCart } from "./landing-brand-cart";
import type { Locale } from "@/lib/i18n/locales";
import { brandCopy } from "./landing-brand-content";
import { LandingBrandLanguage } from "./landing-brand-language";
import { onHome } from "./landing-brand-links";
import { LandingBrandTheme } from "./landing-brand-theme";
import styles from "./landing-brand.module.css";
import type { ThemePreference } from "@/lib/theme/config";

const link = { padding: "13px 4px", fontSize: "16px", color: "var(--lb-hero-fg)", borderBottom: "1px solid color-mix(in srgb, var(--lb-hero-fg) 10%, transparent)" } as const;

/** The open menu lies over the page: pushing the page down would move the anchor a menu link has just scrolled to. */
const menu = { position: "absolute", top: "100%", insetInline: "-1px", maxHeight: "calc(100dvh - 76px)", overflowY: "auto", padding: "0 22px 20px", display: "flex", flexDirection: "column", background: "var(--lb-hero)", border: "1px solid var(--lb-hero-line)", borderTop: 0, borderRadius: "0 0 28px 28px" } as const;

/** The nav anchors point at desktop sections; the mobile layout has its own ids. Anything else (a real route like `/market`) is kept. */
const MOBILE_ANCHORS: Record<string, string> = { "#roles": "#m-roles", "#why": "#m-why", "#footer": "#m-footer" };

/** Mobile header from the approved mockup: logo at the inline start, burger at the end, links and the account buttons in the opened menu (sign up and sign in are for a guest only). */
export function LandingBrandMobileHeader({ showCart = false, signedIn = false, locale = "ar", theme = "system", homeHref = "" }: { showCart?: boolean; signedIn?: boolean; locale?: Locale; theme?: ThemePreference; homeHref?: string } = {}) {
  const [open, setOpen] = useState(false);
  const copy = brandCopy(locale);
  const t = copy.nav;
  const items: [string, string][] = t.items.map(([label, href]) => [label, onHome(MOBILE_ANCHORS[href] ?? href, homeHref)]);
  return (
    <>
      <header style={{ minHeight: "58px", padding: "0 6px 0 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px", flexDirection: "row-reverse" }}>
        <button type="button" onClick={() => setOpen(!open)} aria-label={t.menu} aria-expanded={open} aria-controls="m-nav" style={{ width: "40px", height: "48px", border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-hero-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"}></path></svg>
        </button>
        <LandingBrandTheme current={theme} locale={locale} small />
        <LandingBrandLanguage locale={locale} compact />
        {showCart ? <LandingBrandCart locale={locale} /> : null}
        <a href={onHome("#top", homeHref)} style={{ display: "flex", alignItems: "center", gap: "6px", flex: "none", marginInlineEnd: "auto", whiteSpace: "nowrap", color: "inherit", textDecoration: "none" }}>
          <Image className={styles.markLight} src="/landing-brand/mark-navy.png" width={340} height={525} sizes="34px" priority alt="" style={{ height: "34px", width: "auto", flex: "none", display: "block" }} />
          <Image className={styles.markDark} src="/landing-brand/mark-cream.png" width={340} height={525} sizes="34px" priority alt="" style={{ height: "34px", width: "auto", flex: "none", display: "block" }} />
          <span className={styles.mBrandText} style={{ fontWeight: 800, fontSize: "18px", color: "var(--lb-hero-fg)" }}>{copy.brand}</span>
        </a>
      </header>
      {open ? (
        <nav id="m-nav" aria-label={t.label} style={menu}>
          {items.map(([label, href]) => (
            <a key={label} href={href} onClick={() => setOpen(false)} style={{ ...link, textDecoration: "none" }}>{label}</a>
          ))}
          <div style={{ display: "flex", gap: "10px", paddingTop: "14px" }}>
            {signedIn ? (
              <>
                <a href="/home" style={{ flex: 1, textAlign: "center", background: "var(--lb-strong-bg)", color: "var(--lb-strong-fg)", fontWeight: 800, fontSize: "15px", padding: "13px", borderRadius: "999px", textDecoration: "none" }}>{t.account}</a>
                {showCart ? <Link href="/market/orders" style={{ flex: 1, textAlign: "center", border: "1px solid var(--lb-hero-btn-line)", color: "var(--lb-hero-accent)", fontWeight: 700, fontSize: "15px", padding: "12px", borderRadius: "999px", textDecoration: "none" }}>{t.myOrders}</Link> : null}
              </>
            ) : (
              <>
                <a href="/auth/sign-up" style={{ flex: 1, textAlign: "center", background: "var(--lb-strong-bg)", color: "var(--lb-strong-fg)", fontWeight: 800, fontSize: "15px", padding: "13px", borderRadius: "999px", textDecoration: "none" }}>{t.register}</a>
                <a href="/auth/sign-in" style={{ flex: 1, textAlign: "center", border: "1px solid var(--lb-hero-btn-line)", color: "var(--lb-hero-accent)", fontWeight: 700, fontSize: "15px", padding: "12px", borderRadius: "999px", textDecoration: "none" }}>{t.signIn}</a>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </>
  );
}
