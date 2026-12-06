"use client";

import { useState } from "react";
import { Button, Input, Select } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import { SHORTCUT_ICONS } from "@/lib/site-content/schema";
import { MediaLibrary } from "./media-library";
import { newListItem } from "./sections";

export type Category = { key: string; name: string };

type Props = { name: string; value: unknown; onChange: (next: unknown) => void; categories: Category[]; disabled: boolean };

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const isLocalized = (v: unknown): v is { ar: string; en: string } => isRecord(v) && typeof v.ar === "string" && typeof v.en === "string" && Object.keys(v).length === 2;

/** `2026-12-05T10:00:00.000Z` as the value of a `datetime-local` field, in the browser's own time zone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** The button under an image path that opens the media library; picking a picture fills the path in. */
function ImageChoice({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-sm">
      <Button variant="outline" size="sm" className="self-start" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t(open ? "siteContent.media.close" : "siteContent.media.pick")}
      </Button>
      {open ? (
        <MediaLibrary current={value} onPick={(src) => { onChange(src); setOpen(false); }} />
      ) : null}
    </div>
  );
}

/** One value of a section, edited by its shape: both languages side by side, lists item by item. */
export function ContentField({ name, value, onChange, categories, disabled }: Props) {
  const { t } = useI18n();
  const label = /^\d+$/.test(name) ? `${Number(name) + 1}` : t(`siteContent.field.${name}`);

  if (isLocalized(value)) {
    return (
      <fieldset className="flex flex-col gap-sm">
        <legend className="mb-xs text-label text-fg-muted">{label}</legend>
        <Input dir="rtl" lang="ar" aria-label={`${label} (عربي)`} value={value.ar} disabled={disabled} onChange={(e) => onChange({ ...value, ar: e.target.value })} />
        <Input dir="ltr" lang="en" aria-label={`${label} (English)`} value={value.en} disabled={disabled} onChange={(e) => onChange({ ...value, en: e.target.value })} />
      </fieldset>
    );
  }
  if (Array.isArray(value)) {
    const next = value.length ? value[value.length - 1] : newListItem(name);
    // the audience cards are one per audience: editing them, never adding or removing
    const fixed = disabled || name === "cards";
    return (
      <fieldset className="flex flex-col gap-sm">
        <legend className="mb-xs text-label text-fg-muted">{label}</legend>
        {value.map((item, i) => (
          <div key={i} className="flex flex-col gap-sm rounded-sm border border-strong p-md">
            <ContentField name={isRecord(item) ? String(i) : name} value={item} categories={categories} disabled={disabled} onChange={(next) => onChange(value.map((v, j) => (j === i ? next : v)))} />
            {fixed ? null : (
              <button type="button" className="self-start text-label text-danger" onClick={() => onChange(value.filter((_, j) => j !== i))}>{t("siteContent.removeItem")}</button>
            )}
          </div>
        ))}
        {fixed || next === undefined ? null : (
          <button type="button" className="self-start text-label text-fg underline" onClick={() => onChange([...value, structuredClone(next)])}>{t("siteContent.addItem")}</button>
        )}
      </fieldset>
    );
  }
  if (isRecord(value)) {
    return (
      <fieldset className="flex flex-col gap-md">
        <legend className="mb-xs text-label text-fg-muted">{label}</legend>
        {Object.entries(value).map(([k, v]) => (
          <ContentField key={k} name={k} value={v} categories={categories} disabled={disabled} onChange={(next) => onChange({ ...value, [k]: next })} />
        ))}
      </fieldset>
    );
  }
  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-sm text-body text-fg">
        <input type="checkbox" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        {label}
      </label>
    );
  }
  const text = String(value ?? "");
  const options =
    name === "categoryKey" ? [{ key: "demo", name: t("siteContent.sampleCards") }, ...categories]
      : name === "layout" ? ["auto", "horizontal", "vertical"].map((key) => ({ key, name: t(`siteContent.layouts.${key}`) }))
        : name === "icon" ? ["stock", "home"].map((key) => ({ key, name: key }))
          : name === "id" && (SHORTCUT_ICONS as readonly string[]).includes(text) ? SHORTCUT_ICONS.map((key) => ({ key, name: key }))
          : null;
  const date = name === "startsAt" || name === "endsAt";
  const ltr = name === "href" || name === "src" || name === "images" || name === "id";
  const picture = name === "src" || name === "images";
  const field = (
    <label className="flex flex-col gap-xs text-label text-fg-muted">
      {label}
      {options ? (
        <Select value={text} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          {options.some((o) => o.key === text) ? null : <option value={text}>{text}</option>}
          {options.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
        </Select>
      ) : date ? (
        <Input type="datetime-local" dir="ltr" suppressHydrationWarning value={toLocalInput(text)} disabled={disabled} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : "")} />
      ) : typeof value === "number" ? (
        <Input type="number" dir="ltr" value={text} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
      ) : (
        <Input dir={ltr ? "ltr" : "auto"} value={text} disabled={disabled || name === "slug"} onChange={(e) => onChange(e.target.value)} />
      )}
      {(name === "src" || name === "images") && text.startsWith("/") ? (
        // eslint-disable-next-line @next/next/no-img-element -- a thumbnail of the typed path
        <img src={text} alt="" className="h-16 w-24 rounded-sm object-cover" />
      ) : null}
    </label>
  );
  return picture && !disabled ? (
    <div className="flex flex-col gap-sm">
      {field}
      <ImageChoice value={text} onChange={onChange} />
    </div>
  ) : field;
}
