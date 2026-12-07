"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isPublicAnalyticsPath } from "@/lib/analytics/gtm";
import { readAnalyticsConsent, setAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics/consent";

export type AnalyticsConsentLabels = { regionLabel: string; message: string; accept: string; reject: string; policy: string };

/** One class string for both buttons: accepting and rejecting carry exactly the same visual weight. */
const CHOICE_BUTTON =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-strong bg-surface px-md text-label font-medium text-fg hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/**
 * Asks once, on public pages, whether Google Analytics may run. It lives in the root layout (which has no i18n
 * provider), so the already translated labels arrive as props. It stays hidden until after mount so a returning
 * visitor never sees it flash, and when the loader is not on the page (analytics not configured).
 */
export function AnalyticsConsentBanner({ labels }: { labels: AnalyticsConsentLabels }) {
  const pathname = usePathname();
  const [answered, setAnswered] = useState(true);

  useEffect(() => {
    setAnswered(readAnalyticsConsent() !== null || typeof window.__aladdinAnalyticsConsent !== "function");
  }, []);

  if (answered || !isPublicAnalyticsPath(pathname)) return null;

  const choose = (value: AnalyticsConsent) => {
    setAnalyticsConsent(value);
    setAnswered(true);
  };

  return (
    <section
      aria-label={labels.regionLabel}
      className="fixed inset-x-0 bottom-0 z-toast flex flex-col gap-sm border-t border-strong bg-surface p-md text-fg shadow-lg tablet:flex-row tablet:items-center tablet:justify-between"
    >
      <p className="text-body text-fg-secondary">
        {labels.message}{" "}
        <Link href="/legal/privacy" className="font-medium text-accent hover:underline">
          {labels.policy}
        </Link>
      </p>
      <div className="flex shrink-0 gap-sm">
        <button type="button" className={CHOICE_BUTTON} onClick={() => choose("denied")}>
          {labels.reject}
        </button>
        <button type="button" className={CHOICE_BUTTON} onClick={() => choose("granted")}>
          {labels.accept}
        </button>
      </div>
    </section>
  );
}
