"use client";

import { EyeIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import { viewAsBasePath, type ViewAsKind } from "@/lib/admin/view-as/registry";
import { rowIconClass } from "@/features/admin/preview/row-icon-button";

/**
 * The eye on an eligible account: opens the audited, read-only "view as account" in a NEW tab (the admin tab stays as it is).
 *
 * It is a plain form POST to `/admin/users/[id]/view/start` (the ONLY place a session opens; same-origin only), never a
 * link, so a cross-site page cannot start a view and a prefetch never writes the audit row. Drawn only for a craftsman the
 * admin may view (`canViewAsUser`) while the feature is switched on; otherwise the page keeps its ordinary eye.
 */
export function ViewAsEye({ userId, kind, orgId, variant = "icon" }: { userId: string; kind: ViewAsKind; orgId?: string; variant?: "icon" | "button" }) {
  const { t } = useI18n();
  const label = t("admin.viewAs.eyeLabel");
  return (
    <form method="post" action={`${viewAsBasePath(userId)}/start`} className="inline-flex">
      <input type="hidden" name="kind" value={kind} />
      {orgId ? <input type="hidden" name="org" value={orgId} /> : null}
      {variant === "icon" ? (
        <button type="submit" title={label} aria-label={label} className={rowIconClass()}>
          <EyeIcon size={16} />
        </button>
      ) : (
        <Button type="submit" variant="outline" title={label}>
          <EyeIcon size={16} />
          {label}
        </Button>
      )}
    </form>
  );
}
