"use client";

import { useEffect, useId, useState } from "react";
import { Textarea } from "@/components/ui/controls";
import type { ReasonPreset } from "@/features/marketplace/orders/order-types";
import { reasonPresetsAction } from "@/server/actions/marketplace-order-pages";
import { RETURN_COPY } from "./copy";

export type DecisionMessage = { ar: string; en: string };

/**
 * The optional message an admin decision carries to the buyer and the showroom (F30): pick a ready one (admin-managed presets,
 * the one preset system) and edit it, or write your own. Nothing is sent from here; the parent sends it with the decision.
 */
export function AdminDecisionMessage({
  decision,
  value,
  onChange,
  locale,
}: {
  decision: "approve" | "reject";
  value: DecisionMessage;
  onChange: (v: DecisionMessage) => void;
  locale: "ar" | "en";
}) {
  const t = (k: keyof typeof RETURN_COPY) => RETURN_COPY[k][locale];
  const [presets, setPresets] = useState<ReasonPreset[]>([]);
  const [choice, setChoice] = useState("");
  const [failed, setFailed] = useState(false);
  const group = useId();

  useEffect(() => {
    let live = true;
    reasonPresetsAction(decision === "approve" ? "return_admin_approve" : "return_admin_reject").then((r) => {
      if (!live) return;
      if (r.ok) setPresets(r.presets);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [decision]);

  const pick = (id: string) => {
    setChoice(id);
    const p = presets.find((x) => x.id === id);
    onChange(p ? { ar: p.text_ar, en: p.text_en } : { ar: "", en: "" });
  };

  return (
    <fieldset className="grid gap-sm">
      <legend className="text-label text-fg-secondary">{t("decisionMessage")}</legend>
      {presets.length > 0 ? (
        <div className="grid gap-xs">
          {presets.map((p) => (
            <label key={p.id} className="flex items-center gap-sm text-body">
              <input type="radio" name={group} value={p.id} checked={choice === p.id} onChange={() => pick(p.id)} />
              {locale === "ar" ? p.label_ar : p.label_en}
            </label>
          ))}
          <label className="flex items-center gap-sm text-body">
            <input type="radio" name={group} value="" checked={choice === ""} onChange={() => pick("")} />
            {t("decisionOwn")}
          </label>
        </div>
      ) : null}
      {failed ? <p className="text-label text-warning">{t("decisionPresetsFailed")}</p> : null}
      <label className="grid gap-1 text-label">
        {t("decisionArabic")}
        <Textarea dir="rtl" rows={2} maxLength={300} value={value.ar} onChange={(e) => onChange({ ...value, ar: e.target.value })} />
      </label>
      <label className="grid gap-1 text-label">
        {t("decisionEnglish")}
        <Textarea dir="ltr" rows={2} maxLength={300} value={value.en} onChange={(e) => onChange({ ...value, en: e.target.value })} />
      </label>
      <p className="text-caption text-fg-muted">{t("decisionHint")}</p>
    </fieldset>
  );
}
