import { describe, expect, it } from "vitest";
import { AVAILABILITIES } from "@/lib/onboarding/persona-fields";
import { ar } from "./messages/ar";
import { en } from "./messages/en";

// The profile page renders `onboarding.professional.availabilities.<value>` for every readiness value,
// including "immediate" (added with the Engineer account). A missing key shows the raw key to the user.
describe("professional availability labels", () => {
  for (const [name, catalog] of [["ar", ar], ["en", en]] as const) {
    it(`${name} has a label for every readiness value`, () => {
      const labels = catalog.onboarding.professional.availabilities as Record<string, string>;
      for (const value of AVAILABILITIES) expect(labels[value], value).toBeTruthy();
    });
  }
});
