// Plan "prod-admin-users-location": PRODUCTION 271 -> 272 (the Admin users directory organization location, one function). No network, no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PLANS, FORWARD_FIX, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";

const here = (f) => new URL(f, import.meta.url);
const read = (f) => readFileSync(here(f), "utf8").replace(/\r\n/g, "\n");
const NAME = "prod-admin-users-location";
const P = () => PLANS[NAME];
const versions = () => readdirSync(here("../../supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
const history = (done) => [...Array.from({ length: P().applied - 1 }, (_, i) => String(20200000000000 + i)), P().latest, ...done].map((v) => ({ local: v, remote: v }));
const list = (pending = P().pending, done = []) => ({ migrations: [...history(done), ...pending.map((v) => ({ local: v, remote: null }))] });
const dry = (v) => ({ dryRun: true, migrations: v.map((x) => `${x}_x.sql`) });
const shas = () => Object.fromEntries(P().fixes.map((fx) => [fx, createHash("sha256").update(readFileSync(here(FORWARD_FIX[fx].file))).digest("hex")]));
const gate = (o) => checkAcceptance({ target: "production", plan: NAME, list: list(), dry: dry(P().pending), localVersions: versions(), ...o }).join("\n");
const directory = (sql) => /create or replace function public\.admin_users_directory[\s\S]*?\n\$function\$;/i.exec(sql)[0];
const migration = (v) => read(`../../supabase/migrations/${readdirSync(here("../../supabase/migrations")).find((f) => f.startsWith(v))}`);

test("targets Production, 271 / 20261130090001 -> 272 / 20261205090001, chained after prod-return-notes", () => {
  assert.equal(P().target, "production");
  const before = PLANS["prod-return-notes"];
  assert.deepEqual([P().applied, P().latest, P().preContract], [before.applied + before.pending.length, before.pending.at(-1), before.postContract]);
  assert.deepEqual(P().pending, ["20261205090001"]);
  assert.equal(P().postContract, P().preContract);
  assert.deepEqual(P().changed, ["public.admin_users_directory"]);
});
test("the migration is one function replacement: no table, data or grant statement outside it", () => {
  const sql = migration("20261205090001");
  const rest = sql.replace(directory(sql), "").split("\n").filter((l) => l.trim() && !l.trim().startsWith("--"));
  assert.deepEqual(rest.filter((l) => /\b(create|alter|drop|grant|revoke|insert|update|delete)\b/i.test(l)), []);
});
test("the plan names every migration between 271 and its end, and a newer one is reported", () => {
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: versions().filter((v) => v <= P().pending.at(-1)) }), { unplanned: [], missing: [] });
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: [...P().pending, "20261206090001"] }).unplanned, ["20261206090001"]);
});
test("the gate accepts the exact state and refuses Acceptance, an extra migration and a push that did nothing", () => {
  assert.equal(gate({}), "");
  assert.match(gate({ target: "acceptance" }), /targets production, but this gate was run for acceptance/);
  assert.match(gate({ list: list([...P().pending, "20261206090001"]), dry: dry([...P().pending, "20261206090001"]) }), /pending is/);
  assert.deepEqual(checkAcceptancePost({ target: "production", plan: NAME, list: { migrations: history(P().pending) } }), []);
  assert.match(checkAcceptancePost({ target: "production", plan: NAME, list: list() }).join(), /expected 272/);
});
test("recovery: a restore-verified PRODUCTION snapshot taken at 271 or later and the pinned forward-fix", () => {
  const rec = (label, s = shas()) => checkRecovery({ plan: NAME, label, forwardFixSha256: s }).join("\n");
  assert.equal(P().freshBackup, true);
  assert.match(rec(""), /needs --backup-label of a fresh restore-verified snapshot \(migrations >= 271\)/);
  assert.match(rec("aladdin-production-20261130T155446Z"), /has 269 migrations; plan prod-admin-users-location needs one taken at 271 or later/);
  assert.equal(rec("aladdin-production-20261205T030940Z"), "");
  assert.match(rec("aladdin-production-20261205T030940Z", { "admin-users-location": "0".repeat(64) }), /sha256/);
});
test("the forward-fix restores exactly the previous definition", () => {
  assert.equal(directory(read(FORWARD_FIX["admin-users-location"].file)), directory(migration("20261122090001")));
});
test("production scripts accept the plan; the Acceptance scripts do not know it", () => {
  for (const f of ["production-apply.sh", "production-preflight.sh"]) assert.ok(read(`./${f}`).includes(`|${NAME}|prod-site-content-media)$`), f);
  for (const f of ["acceptance-apply.sh", "acceptance-preflight.sh"]) assert.ok(!read(`./${f}`).includes(NAME), f);
});
