import type { Feature, FeatureGroup, FeatureValue, Plan, PlansDocument } from "@/lib/plans/schema";

/** Pure edits of the plans document. A key is made once, when the item is added, and never changes. */

const newKey = (prefix: "p" | "g" | "f") =>
  `${prefix}_${Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join("")}`;

const mapFeatures = (doc: PlansDocument, edit: (feature: Feature) => Feature): PlansDocument => ({
  ...doc,
  groups: doc.groups.map((group) => ({ ...group, features: group.features.map(edit) })),
});

/** Hidden until the Admin has filled it in and chosen to show it. */
export function addPlan(doc: PlansDocument, name: string): PlansDocument {
  const plan: Plan = { key: newKey("p"), name, status: "hidden", icon: "box", bullets: [] };
  return { ...doc, plans: [...doc.plans, plan] };
}

export function removePlan(doc: PlansDocument, key: string): PlansDocument {
  const next = mapFeatures(doc, (feature) => ({ ...feature, values: Object.fromEntries(Object.entries(feature.values).filter(([planKey]) => planKey !== key)) }));
  return { ...next, plans: next.plans.filter((plan) => plan.key !== key) };
}

export function addGroup(doc: PlansDocument): PlansDocument {
  const group: FeatureGroup = { key: newKey("g"), title: { ar: "قسم جديد", en: "New section" }, icon: "box", features: [] };
  return { ...doc, groups: [...doc.groups, group] };
}

export const removeGroup = (doc: PlansDocument, key: string): PlansDocument => ({ ...doc, groups: doc.groups.filter((group) => group.key !== key) });

export function addFeature(doc: PlansDocument, groupKey: string): PlansDocument {
  const values = Object.fromEntries(doc.plans.map((plan) => [plan.key, { included: false, limit: null }]));
  const feature: Feature = { key: newKey("f"), title: { ar: "ميزة جديدة", en: "New feature" }, type: "check", values };
  return { ...doc, groups: doc.groups.map((group) => (group.key === groupKey ? { ...group, features: [...group.features, feature] } : group)) };
}

export const removeFeature = (doc: PlansDocument, key: string): PlansDocument => ({
  ...doc,
  groups: doc.groups.map((group) => ({ ...group, features: group.features.filter((feature) => feature.key !== key) })),
});

/** The list with item `index` one place earlier or later; the same list when it is already at that end. */
export function move<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return next;
}

export const setValue = (doc: PlansDocument, featureKey: string, planKey: string, value: FeatureValue): PlansDocument =>
  mapFeatures(doc, (feature) => (feature.key === featureKey ? { ...feature, values: { ...feature.values, [planKey]: value } } : feature));
