"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MenuIcon, XIcon } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/context";
import { CHOICES_BY_KEY, REGISTRATION_CHOICE_ORDER } from "@/lib/onboarding/account-types";
import { brandCopy } from "./landing-brand-content";
import { LandingBrandLanguage } from "./landing-brand-language";
import { LandingBrandTheme } from "./landing-brand-theme";
import type { ThemePreference } from "@/lib/theme/config";
import { LandingBrandCart } from "./landing-brand-cart";
import { BrandIcon } from "./landing-brand-icons";
import styles from "./landing-brand.module.css";

/**
 * Brand header: logo and anchor navigation, then for a guest sign in and the account-type dropdown (opens under its button),
 * and for a signed-in caller their account (and orders, when the cart is on).
 */
export function LandingBrandHeader({ showCart = false, signedIn = false, theme = "system" }: { showCart?: boolean; signedIn?: boolean; theme?: ThemePreference } = {}) {
  const { dir, locale, t: tr } = useI18n();
  const copy = brandCopy(locale);
  const t = copy.nav;
  const [menuOpen, setMenuOpen] = useState(false);
  const [signupOpen, setSignupOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!signupOpen) return;
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setSignupOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [signupOpen]);

  return (
    <header
      className={styles.header}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (signupOpen) { setSignupOpen(false); trigger.current?.focus(); }
        else setMenuOpen(false);
      }}
    >
      <a className={styles.brand} href="#top" aria-label="Aladdin | علاء الدين">
        <Image className={styles.markLight} src="/landing-brand/mark-navy.png" alt="" width={34} height={52} sizes="34px" priority />
        <Image className={styles.markDark} src="/landing-brand/mark-cream.png" alt="" width={34} height={52} sizes="34px" priority />
        <span>{copy.brand}</span>
      </a>
      <button type="button" className={styles.burger} aria-label={t.menu} aria-expanded={menuOpen} aria-controls="brand-nav" onClick={() => setMenuOpen(!menuOpen)}>
        {menuOpen ? <XIcon size={22} /> : <MenuIcon size={22} />}
      </button>
      <nav id="brand-nav" className={styles.nav} data-open={menuOpen} aria-label={t.label}>
        {t.items.map(([label, href], i) => (
          <a key={label} href={href} className={i === 0 ? styles.navActive : undefined} aria-current={i === 0 ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</a>
        ))}
      </nav>
      <div className={styles.actions}>
        <LandingBrandLanguage locale={locale} />
        <LandingBrandTheme current={theme} locale={locale} />
        {showCart ? <LandingBrandCart locale={locale} /> : null}
        {signedIn ? (
          <>
            {showCart ? <Link className={styles.signIn} href="/market/orders">{t.myOrders}</Link> : null}
            <a className={styles.register} href="/home">{t.account}</a>
          </>
        ) : (
          <>
            <div className={styles.registerWrap} ref={wrap}>
              <button ref={trigger} type="button" className={styles.register} aria-label={t.register} aria-haspopup="true" aria-expanded={signupOpen} aria-controls="brand-register" onClick={() => setSignupOpen(!signupOpen)}>
                <BrandIcon name="user-plus" size={18} /><span>{t.register}</span>
              </button>
              {signupOpen ? (
                <div id="brand-register" className={styles.registerMenu} dir={dir} role="group" aria-label={t.registerTitle}>
                  <p className={styles.registerTitle}>{t.registerTitle}</p>
                  <ul>
                    {REGISTRATION_CHOICE_ORDER.map((key) => {
                      const soon = CHOICES_BY_KEY[key]?.comingSoon === true;
                      const label = tr(`onboarding.accountType.types.${key}`);
                      const desc = tr(`onboarding.accountType.types.${key}Desc`);
                      return (
                        <li key={key}>
                          {soon ? (
                            <span className={`${styles.registerItem} ${styles.registerSoon}`} aria-disabled="true">
                              <span className={styles.registerLabel}>{label}<small>{t.soon}</small></span>
                              <span className={styles.registerDesc}>{desc}</span>
                            </span>
                          ) : (
                            <a className={styles.registerItem} href={`/auth/sign-up?type=${key}`} onClick={() => setSignupOpen(false)}>
                              <span className={styles.registerLabel}>{label}</span>
                              <span className={styles.registerDesc}>{desc}</span>
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>
            <a className={styles.signIn} href="/auth/sign-in">{t.signIn}</a>
          </>
        )}
      </div>
    </header>
  );
}
