"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isPublicAnalyticsPath } from "@/lib/analytics/gtm";
import { setAnalyticsConsent } from "@/lib/analytics/consent";
import { Button } from "@/components/ui/controls";
import { useAnalyticsConsent } from "./use-analytics-consent";

export type AnalyticsConsentLabels = { regionLabel: string; message: string; accept: string; reject: string; policy: string };

/**
 * Asks once, on public pages, whether Google Analytics may run. It lives in the root layout (which has no i18n
 * provider), so the already translated labels arrive as props. It stays hidden until after mount so a returning
 * visitor never sees it flash, and when the loader is not on the page (analytics not configured).
 */
export function AnalyticsConsentBanner({ labels }: { labels: AnalyticsConsentLabels }) {
  const pathname = usePathname();
  const { available, choice } = useAnalyticsConsent();

  if (!available || choice !== null || !isPublicAnalyticsPath(pathname)) return null;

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
        <Button variant="outline" onClick={() => setAnalyticsConsent("denied")}>
          {labels.reject}
        </Button>
        <Button variant="outline" onClick={() => setAnalyticsConsent("granted")}>
          {labels.accept}
        </Button>
      </div>
    </section>
  );
}
