/**
 * The visitor's analytics choice. Stored in a first-party cookie by the inline
 * loader (`gtm.ts`); components read it here and change it through the loader's
 * `window.__aladdinAnalyticsConsent` hook so tracking starts or stops at once.
 */
export const ANALYTICS_CONSENT_COOKIE = "aladdin_analytics_consent";
/** Six months. */
export const ANALYTICS_CONSENT_MAX_AGE_SECONDS = 15552000;

/** Fired on `window` after every change, so every consent control on the page can re-read the cookie. */
export const ANALYTICS_CONSENT_CHANGE_EVENT = "aladdin:analytics-consent";

export type AnalyticsConsent = "granted" | "denied";

declare global {
  interface Window {
    __aladdinAnalyticsConsent?: (value: AnalyticsConsent) => void;
  }
}

/** The stored choice, or null when none was made (or the cookie holds anything else). */
export function readAnalyticsConsent(cookieHeader?: string): AnalyticsConsent | null {
  const source = cookieHeader ?? (typeof document === "undefined" ? "" : document.cookie);
  for (const pair of source.split("; ")) {
    const [name, ...rest] = pair.split("=");
    if (name !== ANALYTICS_CONSENT_COOKIE) continue;
    const value = rest.join("=");
    return value === "granted" || value === "denied" ? value : null;
  }
  return null;
}

/** Records the choice through the loader. False when no loader is on the page (analytics not configured). */
export function setAnalyticsConsent(value: AnalyticsConsent): boolean {
  if (typeof window === "undefined" || typeof window.__aladdinAnalyticsConsent !== "function") return false;
  window.__aladdinAnalyticsConsent(value);
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGE_EVENT));
  return true;
}
