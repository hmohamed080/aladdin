"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { LabeledField, Select } from "@/components/ui/controls";
import { getProductWarrantyAction, setProductWarrantyAction } from "@/server/actions/marketplace-seller";
import { warrantyText } from "@/features/marketplace/live/live-format";
import { errorKey } from "./errors";

const PRESETS = [0, 6, 12, 24, 36, 60, 120];

/**
 * The product's warranty: not stated, none, or a duration. A saved product stores the choice at once; a new product
 * keeps it (`value`/`onChange`) and the form saves it after the first save.
 */
export function ProductWarrantySection({
  productId,
  value,
  onChange,
  disabled,
}: {
  productId?: string;
  /** New product only: the months chosen so far (null = not stated). */
  value: number | null;
  onChange: (months: number | null) => void;
  disabled?: boolean;
}) {
  const { t, locale } = useI18n();
  const [saved, setSaved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!productId) return;
    let live = true;
    void getProductWarrantyAction(productId).then((r) => {
      if (live && r.ok) setSaved(r.months);
    });
    return () => {
      live = false;
    };
  }, [productId]);

  const current = productId ? saved : value;
  const options = current === null || PRESETS.includes(current) ? PRESETS : [...PRESETS, current].sort((a, b) => a - b);

  const choose = async (months: number | null) => {
    setMessage(null);
    if (!productId) return onChange(months);
    setBusy(true);
    const r = await setProductWarrantyAction(productId, months);
    setBusy(false);
    if (!r.ok) return setMessage({ ok: false, text: t(errorKey(r.code)) });
    setSaved(months);
    setMessage({ ok: true, text: t("marketplaceSeller.warranty.saved") });
  };

  return (
    <div className="flex flex-col gap-sm tablet:max-w-sm">
      <LabeledField label={t("marketplaceSeller.warranty.label")} htmlFor="mp-warranty">
        <Select
          id="mp-warranty"
          value={current === null ? "" : String(current)}
          disabled={disabled || busy}
          onChange={(e) => void choose(e.target.value === "" ? null : Number(e.target.value))}
        >
          <option value="">{t("marketplaceSeller.warranty.unset")}</option>
          {options.map((months) => (
            <option key={months} value={months}>
              {warrantyText(months, locale)}
            </option>
          ))}
        </Select>
      </LabeledField>
      {message ? (
        <p className={message.ok ? "text-label text-fg-secondary" : "text-label text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
