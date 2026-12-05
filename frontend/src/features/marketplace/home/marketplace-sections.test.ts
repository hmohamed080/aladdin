import { describe, expect, it } from "vitest";
import { DEFAULT_MARKETPLACE_HOME, isActive, remaining } from "./marketplace-sections";

describe("marketplace home schedule", () => {
  const now = new Date("2030-01-10T12:00:00Z");
  it("is active only inside its window", () => {
    expect(isActive({ startsAt: "2030-01-10T00:00:00Z", endsAt: "2030-01-11T00:00:00Z" }, now)).toBe(true);
    expect(isActive({ startsAt: "2030-01-11T00:00:00Z" }, now)).toBe(false);
    expect(isActive({ endsAt: "2030-01-10T11:59:59Z" }, now)).toBe(false);
    expect(isActive({}, now)).toBe(true);
  });
  it("never activates on an invalid date", () => {
    expect(isActive({ endsAt: "not-a-date" }, now)).toBe(false);
  });
  it("counts down to the scheduled end and stops at zero", () => {
    expect(remaining("2030-01-11T13:02:03Z", now)).toEqual({ done: false, days: 1, hours: 1, minutes: 2, seconds: 3 });
    expect(remaining("2030-01-09T00:00:00Z", now).done).toBe(true);
  });
  it("ships with no fixed campaign: every campaign surface is absent until content is published", () => {
    expect(DEFAULT_MARKETPLACE_HOME.dealsBar).toBeNull();
    const hero = DEFAULT_MARKETPLACE_HOME.campaignHero!;
    expect([hero.startsAt, hero.endsAt, hero.timed]).toEqual([undefined, undefined, undefined]);
    expect(JSON.stringify(hero)).not.toMatch(/%|EGP|ج\.م|\d/);
    expect(DEFAULT_MARKETPLACE_HOME.flash).toBeNull();
    expect(DEFAULT_MARKETPLACE_HOME.collectionBanner).toBeNull();
    expect(DEFAULT_MARKETPLACE_HOME.percentBanner).toBeNull();
    expect(DEFAULT_MARKETPLACE_HOME.newsletter).toBeNull();
  });
});
