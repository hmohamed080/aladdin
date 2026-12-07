"use client";

import type { Locale } from "@/lib/i18n/locales";
import { applyThemePreference, type ThemePreference } from "@/lib/theme/config";
import { useThemeState } from "@/lib/theme/use-theme";
import { setTheme } from "@/server/actions/preferences";
import styles from "./landing-brand-theme.module.css";

const LABEL: Record<Locale, string> = { ar: "الوضع الداكن", en: "Dark mode" };

/**
 * Day / night switch of the landing. Light is the default: only an explicit "dark" choice turns it on (no System here).
 * A plain pill: cream by day, navy by night, with the knob as the sun or the moon. Drawn left to right in both languages.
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
        <span className={styles.knob} />
      </span>
    </button>
  );
}
