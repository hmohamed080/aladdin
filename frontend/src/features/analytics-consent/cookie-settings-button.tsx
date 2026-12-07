"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { readAnalyticsConsent, setAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics/consent";

/**
 * The way back: shows the visitor's analytics choice and lets them change it at any time (Privacy Policy, Cookies).
 * Renders nothing when analytics is not configured on this deployment (the loader is not on the page).
 */
export function CookieSettingsButton() {
  const { t } = useI18n();
  const [available, setAvailable] = useState(false);
  const [choice, setChoice] = useState<AnalyticsConsent | null>(null);

  useEffect(() => {
    setAvailable(typeof window.__aladdinAnalyticsConsent === "function");
    setChoice(readAnalyticsConsent());
  }, []);

  if (!available) return null;

  const next: AnalyticsConsent = choice === "granted" ? "denied" : "granted";
  const status = choice === "granted" ? t("analyticsConsent.settingsOn") : choice === "denied" ? t("analyticsConsent.settingsOff") : t("analyticsConsent.settingsUnset");

  return (
    <div className="flex flex-wrap items-center gap-sm rounded-md border border-strong p-md">
      <p className="text-body text-fg-secondary">
        {t("analyticsConsent.settingsLabel")}: <span className="font-medium text-fg">{status}</span>
      </p>
      <button
        type="button"
        className="inline-flex min-h-10 items-center justify-center rounded-md border border-strong bg-surface px-md text-label font-medium text-fg hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        onClick={() => {
          setAnalyticsConsent(next);
          setChoice(next);
        }}
      >
        {next === "granted" ? t("analyticsConsent.settingsTurnOn") : t("analyticsConsent.settingsTurnOff")}
      </button>
    </div>
  );
}
