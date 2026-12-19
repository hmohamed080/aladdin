"use client";

import type { ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button, Input, Select } from "@/components/ui/controls";
import { PLAN_ICONS } from "@/features/plans/plan-icon";
import { useI18n } from "@/lib/i18n/context";
import type { L } from "@/lib/plans/schema";

/** A text in both languages; Arabic is required. `label` names the two inputs apart from every other pair. */
export function LField({ label, value, onChange }: { label: string; value: L; onChange: (value: L) => void }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-sm tablet:grid-cols-2">
      {(["ar", "en"] as const).map((lang) => {
        const name = `${label} · ${t(lang === "ar" ? "plans.arabic" : "plans.english")}`;
        const missing = lang === "ar" && !value.ar.trim();
        return (
          <div key={lang} className="flex flex-col gap-xs text-label text-fg-muted">
            <span aria-hidden="true">{name}</span>
            <Input aria-label={name} dir={lang === "ar" ? "rtl" : "ltr"} maxLength={500} value={value[lang]} aria-invalid={missing || undefined} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
            {missing ? <span role="alert" className="text-danger">{t("plans.errors.required")}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

export function IconField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.keys(PLAN_ICONS).map((name) => <option key={name} value={name}>{name}</option>)}
    </Select>
  );
}

/** Move up, move down and delete (after a confirmation) for one item of a list. */
export function RowControls({ name, first, last, onMove, onDelete }: { name: string; first: boolean; last: boolean; onMove: (delta: -1 | 1) => void; onDelete: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-xs">
      <Button type="button" size="sm" variant="ghost" aria-label={`${t("plans.moveUp")} ${name}`} disabled={first} onClick={() => onMove(-1)}>▲</Button>
      <Button type="button" size="sm" variant="ghost" aria-label={`${t("plans.moveDown")} ${name}`} disabled={last} onClick={() => onMove(1)}>▼</Button>
      <ConfirmDialog
        trigger={t("plans.delete")}
        title={t("plans.deleteConfirm", { name })}
        confirmLabel={t("plans.confirm")}
        formAction={async () => {
          onDelete();
          return { ok: true };
        }}
        renderTrigger={({ open }) => (
          <Button type="button" size="sm" variant="ghost" aria-label={`${t("plans.delete")} ${name}`} onClick={open}>{t("plans.delete")}</Button>
        )}
      />
    </div>
  );
}

export function AddButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return <Button type="button" variant="outline" size="sm" className="self-start" disabled={disabled} onClick={onClick}>{children}</Button>;
}
