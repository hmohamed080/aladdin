"use client";

import { useTransition } from "react";
import { GlobeIcon } from "@/components/ui/icons";
import type { Locale } from "@/lib/i18n/locales";
import { setLocale } from "@/server/actions/preferences";
import styles from "./landing-brand.module.css";

/** Navbar language switch: names the language you would get. Writes the locale cookie and reloads, so the root `lang`/`dir` follow. */
export function LandingBrandLanguage({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const [pending, start] = useTransition();
  const next: Locale = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      className={compact ? `${styles.language} ${styles.languageCompact}` : styles.language}
      lang={next}
      aria-label={next === "en" ? "Switch to English" : "التبديل إلى العربية"}
      data-testid="landing-language"
      disabled={pending}
      onClick={() => start(async () => { await setLocale(next); window.location.reload(); })}
    >
      {compact ? null : <GlobeIcon size={18} aria-hidden="true" />}
      <span>{next === "en" ? "EN" : "عربي"}</span>
    </button>
  );
}
