"use client";

import { useI18n } from "@/lib/i18n/context";
import { setAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics/consent";
import { Button } from "@/components/ui/controls";
import { useAnalyticsConsent } from "./use-analytics-consent";

/**
 * The way back: shows the visitor's analytics choice and lets them change it at any time (Privacy Policy, Cookies).
 * Renders nothing when analytics is not configured on this deployment (the loader is not on the page).
 */
export function CookieSettingsButton() {
  const { t } = useI18n();
  const { available, choice } = useAnalyticsConsent();

  if (!available) return null;

  const next: AnalyticsConsent = choice === "granted" ? "denied" : "granted";
  const status = choice === "granted" ? t("analyticsConsent.settingsOn") : choice === "denied" ? t("analyticsConsent.settingsOff") : t("analyticsConsent.settingsUnset");

  return (
    <div className="flex flex-wrap items-center gap-sm rounded-md border border-strong p-md">
      <p className="text-body text-fg-secondary">
        {t("analyticsConsent.settingsLabel")}: <span className="font-medium text-fg">{status}</span>
      </p>
      <Button variant="outline" onClick={() => setAnalyticsConsent(next)}>
        {next === "granted" ? t("analyticsConsent.settingsTurnOn") : t("analyticsConsent.settingsTurnOff")}
      </Button>
    </div>
  );
}
