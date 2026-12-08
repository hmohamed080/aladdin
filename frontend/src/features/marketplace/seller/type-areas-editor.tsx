"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { Button, Checkbox } from "@/components/ui/controls";
import { CITIES_BY_GOVERNORATE, GOVERNORATE_OPTIONS } from "@/lib/installer/location-data";
import { saveSellerTypeAreasAction, type DeliveryPlace } from "@/server/actions/marketplace-seller";
import { errorKey } from "./errors";
import type { StoredRate } from "./delivery-model";

export type TypeOption = { key: string; nameAr: string; nameEn: string };
export type StoredTypeAreas = { product_type_key: string; places: DeliveryPlace[] };

const placeKey = (p: DeliveryPlace) => `${p.governorate_key}/${p.area_key ?? ""}`;

/**
 * Delivery areas per product type (ADR-0040): by default a type is delivered to every place the showroom covers; here a
 * type can be narrowed to some of them ("wallpaper to Cairo and Giza, tiles to Cairo only"). The price, duration and
 * next-day option stay per place. Saving a type with no place chosen goes back to the showroom places.
 */
export function TypeAreasEditor({ organizationId, rates, types, initial }: {
  organizationId: string;
  /** the places the showroom covers (the only ones a type can be narrowed to) */
  rates: StoredRate[];
  types: TypeOption[];
  initial: StoredTypeAreas[];
}) {
  const { t, locale } = useI18n();
  const ar = locale === "ar";
  const places: DeliveryPlace[] = rates.map((r) => ({ governorate_key: r.governorate_key, area_key: r.area_key }));
  const label = (p: DeliveryPlace) => {
    const g = GOVERNORATE_OPTIONS.find((o) => o.value === p.governorate_key);
    const gName = g ? (ar ? g.ar : g.en) : p.governorate_key;
    if (!p.area_key) return gName;
    const c = (CITIES_BY_GOVERNORATE[p.governorate_key] ?? []).find((o) => o.value === p.area_key);
    return `${c ? (ar ? c.ar : c.en) : p.area_key} · ${gName}`;
  };

  return (
    <section className="rounded-md border bg-surface p-md shadow-card" aria-labelledby="areas-types" data-testid="type-areas">
      <h2 id="areas-types" className="text-title text-fg">{t("marketplaceSeller.areas.typesTitle")}</h2>
      <p className="mt-1 text-label text-fg-secondary">{t("marketplaceSeller.areas.typesHint")}</p>
      {places.length === 0 ? (
        <p className="mt-md rounded-sm border border-dashed p-md text-body text-fg-secondary">{t("marketplaceSeller.areas.typeNoPlaces")}</p>
      ) : (
        <ul className="mt-md flex flex-col gap-sm">
          {types.map((type) => (
            <li key={type.key}>
              <TypeRow
                organizationId={organizationId}
                type={type}
                title={ar ? type.nameAr : type.nameEn}
                places={places}
                label={label}
                initial={initial.find((x) => x.product_type_key === type.key)?.places ?? null}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TypeRow({ organizationId, type, title, places, label, initial }: {
  organizationId: string;
  type: TypeOption;
  title: string;
  places: DeliveryPlace[];
  label: (p: DeliveryPlace) => string;
  initial: DeliveryPlace[] | null;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [narrow, setNarrow] = useState(initial !== null);
  const [chosen, setChosen] = useState<Set<string>>(new Set((initial ?? []).map(placeKey)));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, start] = useTransition();

  const save = () => {
    setMessage(null);
    const list = narrow ? places.filter((p) => chosen.has(placeKey(p))) : null;
    // Validate the places still on offer, not the stored selection: an obsolete choice must not save as "no restriction".
    if (list && list.length === 0) return setMessage({ ok: false, text: t("marketplaceSeller.areas.typeNeedOne") });
    start(async () => {
      const r = await saveSellerTypeAreasAction(organizationId, type.key, list);
      if (!r.ok) return setMessage({ ok: false, text: t(errorKey(r.code)).replace("{detail}", r.detail ?? "") });
      setMessage({ ok: true, text: t("marketplaceSeller.areas.typeSaved") });
      router.refresh();
    });
  };

  return (
    <div className="rounded-sm border p-sm">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h3 className="text-label font-medium text-fg">{title}</h3>
        <Checkbox id={`type-narrow-${type.key}`} name={`type-narrow-${type.key}`} checked={narrow}
          onChange={(on) => { setMessage(null); setNarrow(on); }}>
          {t("marketplaceSeller.areas.typeOnly")}
        </Checkbox>
      </div>
      {narrow ? (
        <ul className="mt-sm grid gap-x-md gap-y-sm tablet:grid-cols-2 desktop:grid-cols-3">
          {places.map((p) => (
            <li key={placeKey(p)}>
              <Checkbox id={`type-${type.key}-${placeKey(p)}`} name={`type-${type.key}`} checked={chosen.has(placeKey(p))}
                onChange={(on) => {
                  setMessage(null);
                  setChosen((s) => { const n = new Set(s); if (on) n.add(placeKey(p)); else n.delete(placeKey(p)); return n; });
                }}>
                {label(p)}
              </Checkbox>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-label text-fg-secondary">{t("marketplaceSeller.areas.typeInherit")}</p>
      )}
      <div className="mt-sm flex flex-wrap items-center gap-sm">
        <Button variant="outline" size="sm" onClick={save} disabled={saving} aria-busy={saving}>{t("marketplaceSeller.areas.typeSave")}</Button>
        {message ? (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-label text-success" : "text-label text-danger"}>{message.text}</p>
        ) : null}
      </div>
    </div>
  );
}
