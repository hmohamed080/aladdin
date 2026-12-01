import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getMessages } from "./translate";

const migrationsDir = join(__dirname, "../../../../supabase/migrations");
const migrations = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).map((f) => readFileSync(join(migrationsDir, f), "utf8"));
const SEED = String.raw`\(\s*'([a-z0-9_]+(?:\.[a-z0-9_]+)+)'\s*,\s*'\1'\s*,\s*array\[`;

/** Every template key the migrations seed: ('<key>', '<event type>', array[...] ... */
function seededTemplateKeys(): string[] {
  const keys = new Set<string>();
  for (const sql of migrations) for (const m of sql.matchAll(new RegExp(SEED, "g"))) keys.add(m[1]!);
  return [...keys].sort();
}

/** Every variable a template declares: in its seed, or in a later `variables = array[...]` / `variables || array[...]`. */
function declaredVariables(): string[] {
  const declared = new RegExp(String.raw`(?:${SEED}|variables\s*(?:=|\|\|)\s*array\[)([^\]]*)\]`, "g");
  const names = new Set<string>();
  for (const sql of migrations) {
    for (const m of sql.matchAll(declared)) for (const name of m[2]!.matchAll(/'([a-z0-9_]+)'/g)) names.add(name[1]!);
  }
  return [...names].sort();
}

function label(messages: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((o, part) => (o && typeof o === "object" ? (o as Record<string, unknown>)[part] : undefined),
    (messages as { notificationTemplates: { template: unknown } }).notificationTemplates.template);
}

describe("notification template names", () => {
  const keys = seededTemplateKeys();

  it("finds the seeded templates, including the marketplace stock ones", () => {
    expect(keys.length).toBeGreaterThan(5);
    expect(keys).toContain("marketplace.stock.low");
    expect(keys).toContain("marketplace.stock.out");
  });

  it.each(["en", "ar"] as const)("every seeded template has a name in %s (no raw key on /admin/notification-templates)", (locale) => {
    const messages = getMessages(locale);
    const missing = keys.filter((k) => typeof label(messages, k) !== "string" || (label(messages, k) as string).trim() === "");
    expect(missing).toEqual([]);
  });

  const variables = declaredVariables();

  it("finds the declared variables, including ones added or replaced by a later migration", () => {
    expect(variables).toEqual(expect.arrayContaining(["buyer_name", "tracking_number", "product_name_ar", "request_kind"]));
  });

  it.each(["en", "ar"] as const)("every declared variable has a label in %s (no raw key under a template)", (locale) => {
    const labels = (getMessages(locale) as unknown as { notificationTemplates: { variable: Record<string, unknown> } }).notificationTemplates.variable;
    const missing = variables.filter((v) => typeof labels[v] !== "string" || (labels[v] as string).trim() === "");
    expect(missing).toEqual([]);
  });
});
