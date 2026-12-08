"use client";

import { EyeIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import { viewAsBasePath } from "@/lib/admin/view-as/registry";

/**
 * The eye on an eligible account: opens the audited, read-only "view as account".
 *
 * It is a plain form POST to `/admin/users/[id]/view/start` (the ONLY place a session opens; same-origin only), never a
 * link, so a cross-site page cannot start a view and a prefetch never writes the audit row. Drawn only for a craftsman the
 * admin may view (`canViewAsUser`) while the feature is switched on; otherwise the page keeps its ordinary eye.
 */
export function ViewAsEye({ userId, variant = "icon" }: { userId: string; variant?: "icon" | "button" }) {
  const { t } = useI18n();
  const label = t("admin.viewAs.eyeLabel");
  return (
    <form method="post" action={`${viewAsBasePath(userId)}/start`} className="inline-flex">
      {variant === "icon" ? (
        <Button type="submit" variant="ghost" size="sm" title={label} aria-label={label} className="h-8 w-8 min-h-0 shrink-0 px-0 py-0 text-accent">
          <EyeIcon size={16} />
        </Button>
      ) : (
        <Button type="submit" variant="outline" title={label}>
          <EyeIcon size={16} />
          {label}
        </Button>
      )}
    </form>
  );
}
