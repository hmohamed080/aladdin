"use client";

import { Input, Select } from "@/components/ui/controls";
import { Card } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { PLAN_STATUSES, type Plan, type PlansDocument } from "@/lib/plans/schema";
import { addPlan, move, removePlan } from "./editor-state";
import { AddButton, IconField, LField, RowControls } from "./fields";

export function PlansTab({ doc, edit }: { doc: PlansDocument; edit: (next: PlansDocument) => void }) {
  const { t } = useI18n();
  const patch = (key: string, change: Partial<Plan>) => edit({ ...doc, plans: doc.plans.map((plan) => (plan.key === key ? { ...plan, ...change } : plan)) });

  return (
    <div className="flex flex-col gap-md">
      {doc.plans.map((plan, index) => (
        <Card key={plan.key}>
          <div className="flex flex-col gap-sm">
            <div className="flex flex-wrap items-center gap-sm">
              <div className="flex w-full max-w-xs flex-col gap-xs text-label">
                <Input dir="auto" maxLength={60} aria-label={`${t("plans.name")} · ${index + 1}`} value={plan.name} aria-invalid={!plan.name.trim() || undefined} onChange={(e) => patch(plan.key, { name: e.target.value })} />
                {plan.name.trim() ? null : <span role="alert" className="text-danger">{t("plans.errors.nameRequired")}</span>}
              </div>
              <Select aria-label={`${t("plans.status")} · ${plan.name}`} value={plan.status} onChange={(e) => patch(plan.key, { status: e.target.value as Plan["status"] })}>
                {PLAN_STATUSES.map((status) => <option key={status} value={status}>{t(`plans.statuses.${status}`)}</option>)}
              </Select>
              <IconField label={`${t("plans.icon")} · ${plan.name}`} value={plan.icon} onChange={(icon) => patch(plan.key, { icon })} />
              <div className="ms-auto">
                <RowControls name={plan.name} first={index === 0} last={index === doc.plans.length - 1} onMove={(delta) => edit({ ...doc, plans: move(doc.plans, index, delta) })} onDelete={() => edit(removePlan(doc, plan.key))} />
              </div>
            </div>
            {plan.bullets.map((bullet, i) => (
              <div key={i} className="flex flex-wrap items-end gap-sm">
                <div className="min-w-0 flex-1">
                  <LField label={`${t("plans.bullet")} ${i + 1} · ${plan.name}`} value={bullet} onChange={(next) => patch(plan.key, { bullets: plan.bullets.map((b, j) => (j === i ? next : b)) })} />
                </div>
                <RowControls name={`${t("plans.bullet")} ${i + 1} · ${plan.name}`} first={i === 0} last={i === plan.bullets.length - 1} onMove={(delta) => patch(plan.key, { bullets: move(plan.bullets, i, delta) })} onDelete={() => patch(plan.key, { bullets: plan.bullets.filter((_, j) => j !== i) })} />
              </div>
            ))}
            <AddButton disabled={plan.bullets.length >= 6} onClick={() => patch(plan.key, { bullets: [...plan.bullets, { ar: "", en: "" }] })}>{t("plans.addBullet")}</AddButton>
          </div>
        </Card>
      ))}
      <AddButton disabled={doc.plans.length >= 6} onClick={() => edit(addPlan(doc, t("plans.newPlan")))}>{t("plans.addPlan")}</AddButton>
    </div>
  );
}
