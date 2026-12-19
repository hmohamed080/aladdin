import { describe, expect, it } from "vitest";
import { plansFixture as doc } from "./fixture";
import { parseLimit, plansDocumentSchema, text } from "./schema";

const ok = (value: unknown) => plansDocumentSchema.safeParse(value).success;

describe("parseLimit", () => {
  it("reads Latin and Arabic digits", () => {
    expect(parseLimit("١٠")).toBe(10);
    expect(parseLimit(" 1000 ")).toBe(1000);
  });
  it("reads an empty field as unlimited", () => {
    expect(parseLimit("")).toBeNull();
  });
  it.each(["0", "-1", "1.5", "1000001", "abc"])("refuses %s", (bad) => {
    expect(parseLimit(bad)).toBe("invalid");
  });
});

describe("text", () => {
  it("falls back to Arabic when English is empty", () => {
    expect(text({ ar: "أ", en: "" }, "en")).toBe("أ");
    expect(text({ ar: "أ", en: "A" }, "en")).toBe("A");
    expect(text({ ar: "أ", en: "A" }, "ar")).toBe("أ");
  });
});

describe("plansDocumentSchema", () => {
  it("accepts the fixture", () => {
    expect(ok(doc)).toBe(true);
  });
  it("refuses a duplicate plan key", () => {
    expect(ok({ ...doc, plans: [doc.plans[0], doc.plans[0]] })).toBe(false);
  });
  it("refuses a feature key used twice across groups", () => {
    expect(ok({ ...doc, groups: [doc.groups[0], { ...doc.groups[1]!, features: doc.groups[0]!.features }] })).toBe(false);
  });
  it("refuses a value for a plan that does not exist", () => {
    expect(ok({ ...doc, plans: [doc.plans[0]] })).toBe(false);
  });
  it("refuses a blank Arabic text and reports where", () => {
    const result = plansDocumentSchema.safeParse({ ...doc, page: { ...doc.page, title: { ar: "  ", en: "x" } } });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["page", "title", "ar"]);
  });
  it("refuses a seventh plan", () => {
    const plans = Array.from({ length: 7 }, (_, i) => ({ ...doc.plans[0]!, key: `p${i}` }));
    expect(ok({ ...doc, plans, groups: [] })).toBe(false);
  });
});
