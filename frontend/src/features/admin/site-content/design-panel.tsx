"use client";

import { Button, Checkbox, Select } from "@/components/ui/controls";
import { ALIGNS, DEVICES, INKS, RADII, RANGES, SHADOWS, SURFACES, type BlockStyle } from "@/features/marketplace/home/block-style";
import { useI18n } from "@/lib/i18n/context";

type Set = <K extends keyof BlockStyle>(key: K, value: BlockStyle[K]) => void;

/** The design controls of the picked block. "Original" leaves the built-in design in place. */
export function DesignPanel({ style, onChange, onReset, disabled }: { style: BlockStyle; onChange: Set; onReset: () => void; disabled: boolean }) {
  const { t } = useI18n();
  const choice = <K extends "background" | "color" | "radius" | "shadow" | "align">(key: K, options: readonly (string | number)[], name: (option: string | number) => string) => (
    <label className="flex flex-col gap-xs text-label text-fg-muted">
      {t(`siteContent.style.${key}`)}
      <Select
        value={String(style[key] ?? "")}
        disabled={disabled}
        onChange={(e) => onChange(key, (e.target.value === "" ? undefined : key === "radius" ? Number(e.target.value) : e.target.value) as BlockStyle[K])}
      >
        <option value="">{t("siteContent.style.original")}</option>
        {options.map((o) => <option key={o} value={String(o)}>{name(o)}</option>)}
      </Select>
    </label>
  );
  const number = (key: keyof typeof RANGES) => {
    const [min, max] = RANGES[key];
    const value = style[key];
    const name = t(`siteContent.style.${key}`);
    const set = (raw: string) => onChange(key, raw === "" ? undefined : Math.min(max, Math.max(min, Math.round(Number(raw)))));
    return (
      <div className="flex flex-col gap-xs text-label text-fg-muted">
        <span>{`${name} · ${value === undefined ? t("siteContent.style.original") : `${value}${key === "width" ? "%" : "px"}`}`}</span>
        <div className="flex items-center gap-sm">
          <input type="range" min={min} max={max} value={value ?? (key === "width" ? max : min)} disabled={disabled} aria-label={name} className="min-w-0 flex-1 accent-[var(--accent-solid)]" onChange={(e) => set(e.target.value)} />
          {value === undefined || disabled ? null : <Button variant="ghost" size="sm" aria-label={`${t("siteContent.style.original")}: ${name}`} onClick={() => set("")}>{t("siteContent.style.original")}</Button>}
        </div>
      </div>
    );
  };
  const hidden = style.hideOn ?? [];
  return (
    <div className="flex flex-col gap-md">
      {choice("background", SURFACES, (o) => t(`siteContent.style.tone.${o}`))}
      {choice("color", INKS, (o) => t(`siteContent.style.tone.${o}`))}
      {number("titleSize")}
      {choice("align", ALIGNS, (o) => t(`siteContent.style.alignment.${o}`))}
      {number("paddingY")}
      {number("paddingX")}
      {number("spaceBefore")}
      {number("spaceAfter")}
      {number("width")}
      {choice("radius", RADII, (o) => `${o}px`)}
      {choice("shadow", SHADOWS, (o) => t(`siteContent.style.shadows.${o}`))}
      <fieldset className="flex flex-col gap-sm">
        <legend className="mb-xs text-label text-fg-muted">{t("siteContent.style.hideOn")}</legend>
        {DEVICES.map((d) => (
          <Checkbox key={d} id={`hide-on-${d}`} name={`hide-on-${d}`} checked={hidden.includes(d)} onChange={(checked) => { if (!disabled) onChange("hideOn", DEVICES.filter((x) => (x === d ? checked : hidden.includes(x)))); }}>
            {t(`siteContent.${d}`)}
          </Checkbox>
        ))}
      </fieldset>
      {disabled || Object.keys(style).length === 0 ? null : <Button variant="outline" size="sm" onClick={onReset}>{t("siteContent.style.reset")}</Button>}
    </div>
  );
}
