"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button, Input } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import type { PlansResult } from "@/server/actions/plans";

/** A button that asks for the reason of a change, then runs it. A refusal is shown inside the dialog. */
export function ReasonDialog({ trigger, variant = "outline", disabled, run, onResult }: {
  trigger: string;
  variant?: "outline" | "accent" | "danger";
  disabled?: boolean;
  run: (reason: string) => Promise<PlansResult>;
  onResult: (result: PlansResult) => void;
}) {
  const { t } = useI18n();
  return (
    <ConfirmDialog
      trigger={trigger}
      title={trigger}
      confirmLabel={t("plans.confirm")}
      confirmVariant={variant === "danger" ? "danger" : "accent"}
      formAction={async (_, form) => {
        const result = await run(String(form.get("reason") ?? ""));
        onResult(result);
        return result;
      }}
      renderTrigger={({ open }) => (
        <Button type="button" size="sm" variant={variant} disabled={disabled} onClick={open}>{trigger}</Button>
      )}
    >
      <label className="flex flex-col gap-xs text-label text-fg-muted">
        {t("plans.reason")}
        <Input name="reason" dir="auto" required minLength={3} maxLength={500} />
      </label>
    </ConfirmDialog>
  );
}
