"use client";

import { useSyncExternalStore } from "react";
import { ANALYTICS_CONSENT_CHANGE_EVENT, readAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics/consent";

function subscribe(onChange: () => void) {
  window.addEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, onChange);
}

const hasLoader = () => typeof window.__aladdinAnalyticsConsent === "function";

/** The live consent state, shared by the banner and the policy-page control so they never disagree. */
export function useAnalyticsConsent(): { available: boolean; choice: AnalyticsConsent | null } {
  const available = useSyncExternalStore(subscribe, hasLoader, () => false);
  const choice = useSyncExternalStore(subscribe, () => readAnalyticsConsent(), () => null);
  return { available, choice };
}
