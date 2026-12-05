import { describe, expect, it } from "vitest";
import { parseRecent, pushRecent } from "./recently-viewed";

describe("recently viewed list", () => {
  it("ignores malformed storage and unsafe slugs", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("{bad")).toEqual([]);
    expect(parseRecent(JSON.stringify([{ slug: "../x", name: "x" }, { slug: "oak", name: "Oak" }]))).toEqual([{ slug: "oak", name: "Oak" }]);
  });
  it("moves a re-viewed product to the front and keeps at most eight", () => {
    let list = parseRecent(null);
    for (let i = 0; i < 10; i++) list = pushRecent(list, { slug: `p-${i}`, name: `P${i}` });
    expect(list).toHaveLength(8);
    expect(pushRecent(list, { slug: "p-5", name: "P5" })[0]?.slug).toBe("p-5");
  });
});
