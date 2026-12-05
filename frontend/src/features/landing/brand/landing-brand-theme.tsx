"use client";

import type { Locale } from "@/lib/i18n/locales";
import { applyThemePreference, type ThemePreference } from "@/lib/theme/config";
import { useThemeState } from "@/lib/theme/use-theme";
import { setTheme } from "@/server/actions/preferences";
import styles from "./landing-brand-theme.module.css";

const LABEL: Record<Locale, string> = { ar: "الوضع الداكن", en: "Dark mode" };

/**
 * Day / night switch of the landing. Light is the default: only an explicit "dark" choice turns it on (no System here).
 * The picture is drawn left to right in both languages.
 */
export function LandingBrandTheme({ current = "system", locale = "ar", small = false }: { current?: ThemePreference; locale?: Locale; small?: boolean }) {
  const { preference } = useThemeState(current, "light");
  const dark = preference === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={LABEL[locale]}
      title={LABEL[locale]}
      data-testid="landing-theme"
      dir="ltr"
      className={small ? `${styles.switch} ${styles.small}` : styles.switch}
      onClick={() => {
        const next = dark ? "light" : "dark";
        applyThemePreference(next);
        // A failed write only means the choice is not remembered; it is already applied.
        void setTheme(next).catch(() => {});
      }}
    >
      <span className={styles.track}>
        <svg className={styles.day} viewBox="0 0 64 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle className={styles.sun} cx="17" cy="10" r="5.5" />
          <path className={styles.cloud} d="M25 16a3 3 0 0 1 3-3 4 4 0 0 1 7.5 0 3 3 0 0 1 .5 6h-8a3 3 0 0 1-3-3z" />
          <path className={styles.far} d="M0 25l10-7 9 6 11-8 12 9 10-5 12 7v3H0z" />
          <path className={styles.near} d="M0 28l13-5 11 4 14-6 14 7 12-3v5H0z" />
        </svg>
        <svg className={styles.night} viewBox="0 0 64 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path className={styles.moon} d="M49 4a8.5 8.5 0 1 1-8 13.5 7.5 7.5 0 0 0 8-13.5z" />
          <g className={styles.stars}>
            <circle cx="30" cy="7" r="0.8" />
            <circle cx="37" cy="4" r="0.6" />
            <circle cx="35" cy="13" r="0.5" />
            <circle cx="42" cy="9" r="0.7" />
            <circle cx="58" cy="6" r="0.6" />
            <circle cx="55" cy="19" r="0.7" />
            <circle cx="27" cy="14" r="0.5" />
          </g>
          <path className={styles.far} d="M0 25l10-7 9 6 11-8 12 9 10-5 12 7v3H0z" />
          <path className={styles.near} d="M0 28l13-5 11 4 14-6 14 7 12-3v5H0z" />
        </svg>
        <span className={styles.knob} />
      </span>
    </button>
  );
}
