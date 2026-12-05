import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), "src", file), "utf8").replace(/\r\n/g, "\n");
const css = read("styles/tokens.css");

/** Declarations of the top-level rule that starts with exactly `selector {`. */
function declarations(selector: string): Map<string, string> {
  const start = css.indexOf(`\n${selector} {\n`);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf("\n}\n", start + 2)).replace(/\/\*[\s\S]*?\*\//g, "");
  return new Map([...body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.replace(/\s+/g, " ").trim()]));
}

// F38: the Marketplace is designed light only, so a dark-theme viewer must not get dark controls on it
describe("fixed-light surfaces in dark mode", () => {
  const light = declarations(":root");
  const dark = declarations(".dark");
  const restored = declarations("html.dark:has([data-light-surface])");

  it("restores exactly the tokens the dark theme overrides", () => {
    expect(dark.size).toBeGreaterThan(40);
    expect([...restored.keys()].sort()).toEqual([...dark.keys()].sort());
  });

  it("restores each of them to its light value", () => {
    for (const [name, value] of restored) expect([name, value]).toEqual([name, light.get(name)]);
  });

  it("marks the Marketplace pages as a light surface", () => {
    for (const file of ["features/marketplace/marketplace-shell.tsx", "features/landing/marketplace/marketplace-coming-soon.tsx"]) {
      expect(read(file)).toContain("data-light-surface");
    }
  });
});
