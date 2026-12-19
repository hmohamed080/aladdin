import type { IconName } from "@/features/landing/brand/landing-brand-content";
import { BrandIcon } from "@/features/landing/brand/landing-brand-icons";

/** The icon names a plan or a feature group may store, drawn with the landing page's own glyphs. */
export const PLAN_ICONS: Record<string, IconName> = {
  box: "bag", layers: "layers", gem: "diamond", users: "users", chart: "chart",
  tools: "wrench", wallet: "tag", shield: "shield", star: "star", building: "building",
};

export function PlanIcon({ name, size = 28 }: { name: string; size?: number }) {
  return <BrandIcon name={PLAN_ICONS[name] ?? "bag"} size={size} />;
}
