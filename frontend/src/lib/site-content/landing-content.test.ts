import { describe, expect, it } from "vitest";
import { AUDIENCE_CARDS, AUDIENCE_PAGES, HERO_ACCORDION } from "@/features/landing/brand/landing-sections";
import { AUDIENCE_SLUGS } from "@/lib/taxonomy/audiences";
import { fromAudience, fromLanding, toAudience, toLanding } from "./landing-content";
import { pageContentSchema, validatePage } from "./schema";

describe("landing and audience pages as editable pages", () => {
  it("turn the shipped landing into a valid page and back into the same content", () => {
    const page = fromLanding();
    expect(pageContentSchema.safeParse(page).success).toBe(true);
    expect(validatePage("landing", page.sections)).toEqual([]);
    const back = toLanding(page);
    expect(back.hero).toEqual(HERO_ACCORDION);
    expect(back.cards).toEqual(AUDIENCE_CARDS);
  });

  it.each(AUDIENCE_SLUGS)("turn the shipped %s page into a valid page and back into the same content", (slug) => {
    const page = fromAudience(slug);
    expect(validatePage("audience", page.sections)).toEqual([]);
    expect(toAudience(slug, page)).toEqual(AUDIENCE_PAGES[slug]);
  });

  it("keep the built-in content when a stored page is missing, invalid or for another audience", () => {
    expect(toLanding(null)).toEqual({ hero: null, cards: null });
    const broken = fromLanding();
    (broken.sections[0]!.data as { panels: unknown[] }).panels = [];
    expect(toLanding(broken).hero).toBeNull();
    expect(toLanding(broken).cards).toEqual(AUDIENCE_CARDS);
    expect(toAudience("companies", fromAudience("individuals"))).toBeNull();
    expect(toAudience("companies", { nope: true })).toBeNull();
  });

  it("show an edited text, and keep the picture and icon of a card", () => {
    const page = fromLanding();
    const cards = page.sections[1]!.data as { cards: { title: string }[] };
    cards.cards[0]!.title = "عنوان جديد";
    const out = toLanding(page).cards!;
    expect(out[0]).toEqual({ ...AUDIENCE_CARDS[0], title: "عنوان جديد" });
  });

  it("ignore a hidden section", () => {
    const page = fromLanding();
    page.sections[0]!.hidden = true;
    expect(toLanding(page).hero).toBeNull();
  });
});
