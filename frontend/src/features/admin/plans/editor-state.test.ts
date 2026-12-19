import { describe, expect, it } from "vitest";
import { plansFixture as doc } from "@/lib/plans/fixture";
import { plansDocumentSchema } from "@/lib/plans/schema";
import { addFeature, addGroup, addPlan, move, removeFeature, removeGroup, removePlan, setValue } from "./editor-state";

const features = (d: typeof doc) => d.groups.flatMap((g) => g.features);
const valid = (d: typeof doc) => plansDocumentSchema.safeParse(d).success;

describe("editor state", () => {
  it("adds a hidden plan with a fresh key and keeps existing keys", () => {
    const next = addPlan(doc, "Aladdin Max");
    const added = next.plans.at(-1)!;
    expect(added).toMatchObject({ name: "Aladdin Max", status: "hidden", bullets: [] });
    expect(added.key).toMatch(/^p_[a-z0-9]{8}$/);
    expect(next.plans.slice(0, -1)).toEqual(doc.plans);
    expect(valid(next)).toBe(true);
  });

  it("drops a removed plan from every feature's values", () => {
    const next = removePlan(doc, "plus");
    expect(next.plans.map((p) => p.key)).toEqual(["free", "old"]);
    for (const feature of features(next)) expect(Object.keys(feature.values)).not.toContain("plus");
    expect(valid(next)).toBe(true);
  });

  it("gives a new feature no plan by default", () => {
    const next = addFeature(doc, "reports");
    const added = next.groups[1]!.features.at(-1)!;
    expect(added.key).toMatch(/^f_[a-z0-9]{8}$/);
    for (const plan of doc.plans) expect(added.values[plan.key]).toEqual({ included: false, limit: null });
    expect(valid(next)).toBe(true);
  });

  it("adds and removes groups and features", () => {
    const grown = addGroup(doc);
    expect(grown.groups.at(-1)!.key).toMatch(/^g_[a-z0-9]{8}$/);
    expect(valid(grown)).toBe(true);
    expect(removeGroup(grown, grown.groups.at(-1)!.key)).toEqual(doc);
    expect(features(removeFeature(doc, "product_images")).map((f) => f.key)).toEqual(["product_count", "sales_reports"]);
  });

  it("moves an item and leaves the list alone at either end", () => {
    const list = ["a", "b", "c"];
    expect(move(list, 1, -1)).toEqual(["b", "a", "c"]);
    expect(move(list, 1, 1)).toEqual(["a", "c", "b"]);
    expect(move(list, 0, -1)).toBe(list);
    expect(move(list, 2, 1)).toBe(list);
  });

  it("sets one value and nothing else", () => {
    const next = setValue(doc, "product_count", "free", { included: true, limit: 25 });
    expect(next.groups[0]!.features[0]!.values.free).toEqual({ included: true, limit: 25 });
    expect(next.groups[0]!.features[0]!.values.plus).toEqual(doc.groups[0]!.features[0]!.values.plus);
    expect(next.groups[1]).toEqual(doc.groups[1]);
  });
});
