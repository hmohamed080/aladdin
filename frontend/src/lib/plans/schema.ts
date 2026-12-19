import { z } from "zod";
import type { Locale } from "@/lib/i18n/locales";

/**
 * The plans document: what the Admin saves, a publish snapshots and `/plans` renders. The database checks the same
 * shape again (`app.plans_check`, migration 20261219100001) — change both together.
 */

export const MAX_LIMIT = 1_000_000;
export const PLAN_STATUSES = ["available", "coming_soon", "hidden"] as const;
export const FEATURE_TYPES = ["check", "limit"] as const;

const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
/** Arabic is required; English may be empty and falls back to Arabic. */
const l = z.object({
  ar: z.string().max(500).refine((value) => value.trim().length > 0, "required"),
  en: z.string().max(500),
});
const icon = z.string().min(1).max(40);

const value = z.object({ included: z.boolean(), limit: z.number().int().min(1).max(MAX_LIMIT).nullable() });
const feature = z.object({ key, title: l, type: z.enum(FEATURE_TYPES), values: z.record(key, value) });
const group = z.object({ key, title: l, icon, features: z.array(feature).max(40) });
const plan = z.object({
  key,
  name: z.string().max(60).refine((name) => name.trim().length > 0, "required"),
  status: z.enum(PLAN_STATUSES),
  icon,
  bullets: z.array(l).max(6),
});
const page = z.object({
  title: l,
  subtitle: l,
  tableTitle: l,
  faqTitle: l,
  faq: z.array(z.object({ q: l, a: l })).max(20),
  cta: z.object({ title: l, body: l, primary: l, secondary: l }),
});

export const plansDocumentSchema = z
  .object({ schema: z.literal(1), page, plans: z.array(plan).max(6), groups: z.array(group).max(12) })
  .superRefine((doc, ctx) => {
    const fail = (path: (string | number)[], message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
    const planKeys = new Set<string>();
    doc.plans.forEach((item, i) => {
      if (planKeys.has(item.key)) fail(["plans", i, "key"], "duplicate");
      planKeys.add(item.key);
    });
    const groupKeys = new Set<string>();
    const featureKeys = new Set<string>();
    doc.groups.forEach((item, i) => {
      if (groupKeys.has(item.key)) fail(["groups", i, "key"], "duplicate");
      groupKeys.add(item.key);
      item.features.forEach((row, j) => {
        if (featureKeys.has(row.key)) fail(["groups", i, "features", j, "key"], "duplicate");
        featureKeys.add(row.key);
        for (const planKey of Object.keys(row.values)) {
          if (!planKeys.has(planKey)) fail(["groups", i, "features", j, "values", planKey], "unknown_plan");
        }
      });
    });
  });

export type PlansDocument = z.infer<typeof plansDocumentSchema>;
export type Plan = PlansDocument["plans"][number];
export type FeatureGroup = PlansDocument["groups"][number];
export type Feature = FeatureGroup["features"][number];
export type FeatureValue = Feature["values"][string];
export type L = z.infer<typeof l>;

export function text(value: L, locale: Locale): string {
  return locale === "en" && value.en.trim() ? value.en : value.ar;
}

/** A limit as typed: empty means unlimited. Arabic digits are read as digits. */
export function parseLimit(raw: string): number | null | "invalid" {
  const latin = raw.trim().replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  if (!latin) return null;
  if (!/^\d+$/.test(latin)) return "invalid";
  const n = Number(latin);
  return n >= 1 && n <= MAX_LIMIT ? n : "invalid";
}
