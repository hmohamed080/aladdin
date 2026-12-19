"use client";

import { Button } from "@/components/ui/controls";
import { bukra, hurme } from "@/features/landing/brand/landing-brand-fonts";
import brand from "@/features/landing/brand/landing-brand.module.css";
import { PlansPage } from "@/features/plans/plans-page";
import { useI18n } from "@/lib/i18n/context";
import type { PlansDocument } from "@/lib/plans/schema";

/** The public page drawn from what is on screen, saved or not. Its links do nothing, so edits are not lost. */
export function PreviewDialog({ doc, onClose }: { doc: PlansDocument; onClose: () => void }) {
  const { t, locale, dir } = useI18n();
  return (
    <div role="dialog" aria-modal="true" aria-label={t("plans.preview")} className="fixed inset-0 flex flex-col bg-canvas" style={{ zIndex: 500 }} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="flex justify-end border-b bg-surface p-sm">
        <Button type="button" size="sm" variant="outline" autoFocus onClick={onClose}>{t("plans.close")}</Button>
      </div>
      <div lang={locale} dir={dir} className={`min-h-0 flex-1 overflow-y-auto pb-8 ${brand.page} ${brand.themed} ${hurme.variable} ${bukra.variable}`} onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a")) e.preventDefault(); }}>
        <PlansPage doc={doc} locale={locale} signedIn={false} />
      </div>
    </div>
  );
}
