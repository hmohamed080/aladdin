"use client";

import { Input, Select } from "@/components/ui/controls";
import { Card } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { FEATURE_TYPES, parseLimit, type Feature, type FeatureGroup, type PlansDocument } from "@/lib/plans/schema";
import { addFeature, addGroup, move, removeFeature, removeGroup, setValue } from "./editor-state";
import { AddButton, IconField, LField, RowControls } from "./fields";

/** What was typed into a limit field and is not a number yet, by `feature|plan`. */
export type BadLimits = Record<string, string>;

export function FeaturesTab({ doc, edit, bad, setBad }: { doc: PlansDocument; edit: (next: PlansDocument) => void; bad: BadLimits; setBad: (next: BadLimits) => void }) {
  const { t, locale } = useI18n();
  const patchGroup = (key: string, change: Partial<FeatureGroup>) => edit({ ...doc, groups: doc.groups.map((g) => (g.key === key ? { ...g, ...change } : g)) });
  const patchFeature = (group: FeatureGroup, key: string, change: Partial<Feature>) =>
    patchGroup(group.key, { features: group.features.map((f) => (f.key === key ? { ...f, ...change } : f)) });

  const typeLimit = (featureKey: string, planKey: string, raw: string) => {
    const id = `${featureKey}|${planKey}`;
    const rest = Object.fromEntries(Object.entries(bad).filter(([key]) => key !== id));
    const parsed = parseLimit(raw);
    if (parsed === "invalid") return setBad({ ...rest, [id]: raw });
    setBad(rest);
    edit(setValue(doc, featureKey, planKey, { included: true, limit: parsed }));
  };

  return (
    <div className="flex flex-col gap-md">
      {doc.groups.map((group, groupIndex) => {
        const groupName = group.title[locale] || group.title.ar;
        return (
          <Card key={group.key}>
            <div className="flex flex-col gap-md">
              <div className="flex flex-wrap items-center gap-sm">
                <IconField label={`${t("plans.icon")} · ${groupName}`} value={group.icon} onChange={(icon) => patchGroup(group.key, { icon })} />
                <div className="ms-auto">
                  <RowControls name={groupName} first={groupIndex === 0} last={groupIndex === doc.groups.length - 1} onMove={(delta) => edit({ ...doc, groups: move(doc.groups, groupIndex, delta) })} onDelete={() => edit(removeGroup(doc, group.key))} />
                </div>
              </div>
              <LField label={`${t("plans.group")} ${groupIndex + 1}`} value={group.title} onChange={(title) => patchGroup(group.key, { title })} />
              {group.features.map((feature, index) => {
                const name = feature.title[locale] || feature.title.ar;
                return (
                  <div key={feature.key} className="flex flex-col gap-sm rounded-sm border p-sm">
                    <LField label={`${t("plans.feature")} ${groupIndex + 1}.${index + 1}`} value={feature.title} onChange={(title) => patchFeature(group, feature.key, { title })} />
                    <div className="flex flex-wrap items-center gap-md">
                      <Select aria-label={`${t("plans.type")} · ${name}`} value={feature.type} onChange={(e) => patchFeature(group, feature.key, { type: e.target.value as Feature["type"] })}>
                        {FEATURE_TYPES.map((type) => <option key={type} value={type}>{t(`plans.types.${type}`)}</option>)}
                      </Select>
                      <div className="ms-auto">
                        <RowControls name={name} first={index === 0} last={index === group.features.length - 1} onMove={(delta) => patchGroup(group.key, { features: move(group.features, index, delta) })} onDelete={() => edit(removeFeature(doc, feature.key))} />
                      </div>
                    </div>
                    <div className="grid gap-sm tablet:grid-cols-3">
                      {doc.plans.map((plan) => {
                        const value = feature.values[plan.key] ?? { included: false, limit: null };
                        const typed = bad[`${feature.key}|${plan.key}`];
                        const label = `${feature.title.ar} · ${plan.name}`;
                        return (
                          <div key={plan.key} className="flex flex-col gap-xs rounded-sm bg-surface-2 p-sm text-label">
                            <label className="flex items-center gap-2 text-fg">
                              <input type="checkbox" className="h-4 w-4 accent-[var(--accent-solid)]" aria-label={`${t("plans.included")} · ${label}`} checked={value.included} onChange={(e) => edit(setValue(doc, feature.key, plan.key, { ...value, included: e.target.checked }))} />
                              {plan.name}
                            </label>
                            {feature.type === "limit" && value.included ? (
                              <>
                                <Input dir="ltr" inputMode="numeric" aria-label={`${t("plans.limit")} · ${label}`} placeholder={t("plans.limitHint")} value={typed ?? value.limit ?? ""} aria-invalid={typed !== undefined || undefined} onChange={(e) => typeLimit(feature.key, plan.key, e.target.value)} />
                                {typed !== undefined ? <span role="alert" className="text-danger">{t("plans.errors.limit")}</span> : null}
                              </>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <AddButton disabled={group.features.length >= 40} onClick={() => edit(addFeature(doc, group.key))}>{t("plans.addFeature")}</AddButton>
            </div>
          </Card>
        );
      })}
      <AddButton disabled={doc.groups.length >= 12} onClick={() => edit(addGroup(doc))}>{t("plans.addGroup")}</AddButton>
    </div>
  );
}
