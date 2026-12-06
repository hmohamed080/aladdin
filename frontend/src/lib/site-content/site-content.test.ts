import { describe, expect, it } from "vitest";
import { AUDIENCE_CARDS, AUDIENCE_PAGES, HERO_ACCORDION } from "@/features/landing/brand/landing-sections";
import { AUDIENCE_SLUGS } from "@/lib/taxonomy/audiences";
import { pickSection } from "./resolve";
import { blockStyleSchema, validatePage } from "./schema";
import { availableActions, canSchedule, transition } from "./workflow";

describe("site content schemas", () => {
  it("accept the shipped landing defaults, so a published copy of them is valid", () => {
    expect(validatePage("landing", [
      { id: "hero", data: { type: "hero_accordion", ...HERO_ACCORDION } },
      { id: "cards", data: { type: "audience_cards", cards: AUDIENCE_CARDS.map(({ slug, title, body }) => ({ slug, title, body })) } },
    ])).toEqual([]);
  });

  it.each(AUDIENCE_SLUGS)("accept the shipped %s page", (slug) => {
    expect(validatePage("audience", [{ id: slug, data: { type: "audience_page", ...AUDIENCE_PAGES[slug] } }])).toEqual([]);
  });

  it("require one landing card per audience, never a repeated one", () => {
    const cards = AUDIENCE_CARDS.map(({ slug, title, body }) => ({ slug, title, body }));
    const repeated = cards.map((c, i) => (i === 4 ? { ...cards[3]!, title: c.title } : c));
    expect(validatePage("landing", [{ id: "cards", data: { type: "audience_cards", cards: repeated } }]).length).toBeGreaterThan(0);
  });

  it("require alternative text on every hero image", () => {
    const panels = HERO_ACCORDION.panels.map((p, i) => (i === 0 ? { ...p, image: { ...p.image, alt: "" } } : p));
    const issues = validatePage("landing", [{ id: "hero", data: { type: "hero_accordion", ...HERO_ACCORDION, panels } }]);
    expect(issues.some((i) => i.message.includes("alt"))).toBe(true);
  });

  it("refuse scripts and protocol-relative links", () => {
    const panels = HERO_ACCORDION.panels.map((p, i) => (i === 0 ? { ...p, cta: { label: "x", href: "javascript:alert(1)" } } : p));
    expect(validatePage("landing", [{ id: "hero", data: { type: "hero_accordion", ...HERO_ACCORDION, panels } }]).length).toBeGreaterThan(0);
    const bad = HERO_ACCORDION.panels.map((p, i) => (i === 0 ? { ...p, cta: { label: "x", href: "//evil.example" } } : p));
    expect(validatePage("landing", [{ id: "hero", data: { type: "hero_accordion", ...HERO_ACCORDION, panels: bad } }]).length).toBeGreaterThan(0);
  });

  it("keep a page to the blocks its kind allows and reject an unknown block", () => {
    expect(validatePage("landing", [{ id: "a", data: { type: "deals_bar" } }])[0]?.message).toMatch(/not allowed/);
    expect(validatePage("landing", [{ id: "a", data: { type: "script" } }])[0]?.message).toBe("Unknown section type");
  });

  it("validate a campaign window and reject an end before its start", () => {
    const bar = { type: "deals_bar", text: { ar: "عرض", en: "Offer" }, href: "/market" };
    expect(validatePage("marketplace_home", [{ id: "b", data: { ...bar, startsAt: "2030-01-01T00:00:00Z", endsAt: "2030-02-01T00:00:00Z" } }])).toEqual([]);
    expect(validatePage("marketplace_home", [{ id: "b", data: { ...bar, startsAt: "2030-02-01T00:00:00Z", endsAt: "2030-01-01T00:00:00Z" } }]).length).toBe(1);
  });

  it("pickSection returns null for a missing or unparsable section", () => {
    expect(pickSection([], "hero_accordion", () => 1)).toBeNull();
    expect(pickSection([{ id: "x", data: { type: "hero_accordion" } }], "hero_accordion", () => null)).toBeNull();
  });
});

describe("block style numbers", () => {
  it("accept only steps of the design system, never free pixel values", () => {
    expect(blockStyleSchema.safeParse({ paddingY: 24, titleSize: 32, spaceBefore: 0, width: 80 }).success).toBe(true);
    expect(blockStyleSchema.safeParse({ paddingY: 1 }).success).toBe(false);
    expect(blockStyleSchema.safeParse({ titleSize: 17 }).success).toBe(false);
    expect(blockStyleSchema.safeParse({ spaceAfter: 100 }).success).toBe(false);
  });
});

describe("publishing workflow", () => {
  const base = { actorId: "b", authorId: "a" };
  it("moves draft → review → approved → published", () => {
    expect(transition({ ...base, status: "draft", action: "submit", roles: ["editor"] })).toEqual({ ok: true, next: "in_review" });
    expect(transition({ ...base, status: "in_review", action: "approve", roles: ["approver"] })).toEqual({ ok: true, next: "approved" });
    expect(transition({ ...base, status: "approved", action: "publish", roles: ["publisher"] })).toEqual({ ok: true, next: "published" });
  });
  it("never lets an author approve their own version", () => {
    expect(transition({ status: "in_review", action: "approve", roles: ["approver"], actorId: "a", authorId: "a" })).toEqual({ ok: false, reason: "self_approval" });
  });
  it("cannot publish a draft or without the publisher role", () => {
    expect(transition({ ...base, status: "draft", action: "publish", roles: ["publisher"] })).toEqual({ ok: false, reason: "invalid_state" });
    expect(transition({ ...base, status: "approved", action: "publish", roles: ["editor"] })).toEqual({ ok: false, reason: "forbidden" });
  });
  it("rolls back only an archived version, and lists what the UI may offer", () => {
    expect(transition({ ...base, status: "archived", action: "rollback", roles: ["publisher"] })).toEqual({ ok: true, next: "published" });
    expect(availableActions("draft", ["editor"], "b", "a")).toEqual(["submit"]);
  });
  it("schedules only an approved version for a future time", () => {
    const now = new Date("2030-01-01T00:00:00Z");
    expect(canSchedule("approved", "2030-01-02T00:00:00Z", now)).toBe(true);
    expect(canSchedule("draft", "2030-01-02T00:00:00Z", now)).toBe(false);
    expect(canSchedule("approved", "2029-01-02T00:00:00Z", now)).toBe(false);
  });
});
