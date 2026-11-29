import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { judgeFacts, parseFacts } from "./backup-console-smoke.mjs";
import { PLANS, FORWARD_FIX, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";

const here = (f) => new URL(f, import.meta.url);
const read = (f) => readFileSync(here(f), "utf8");
const NAME = "backup-console";
const NEW = ["public.admin_backup_runs", "public.admin_backup_save_schedule", "public.admin_backup_set_production"];
const P = () => PLANS[NAME];
const versions = () => readdirSync(here("../../supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
const migration = () => read(`../../supabase/migrations/${readdirSync(here("../../supabase/migrations")).find((f) => f.startsWith(P().pending[0]))}`);
const applied = () => [...Array.from({ length: P().applied - 1 }, (_, i) => String(20200000000000 + i)), P().latest].map((v) => ({ local: v, remote: v }));
const sha = () => ({ [NAME]: createHash("sha256").update(readFileSync(here(FORWARD_FIX[NAME].file))).digest("hex") });
const pre = (o = {}) => ({ applied_migrations: 268, latest_migration: "20261129090001", environment: "acceptance", settings_rows: 1, helpers: 5,
  previous_functions: 3, new_functions: 0, reader_grant: 0, writer_grants: 0, runs_total: 21, runs_skipped: 1, ...o });
const post = (o = {}) => pre({ applied_migrations: 269, latest_migration: "20261129130001", new_functions: 3, reader_grant: 1, writer_grants: 2, ...o });

test("the plan is exactly the 1 migration after 268, and it follows marketplace-notes", () => {
  assert.equal(P().applied, PLANS["marketplace-notes"].applied + PLANS["marketplace-notes"].pending.length);
  assert.equal(P().latest, PLANS["marketplace-notes"].pending.at(-1));
  assert.deepEqual(P().pending, ["20261129130001"]);
  assert.deepEqual(versions().filter((v) => v > P().latest && v <= P().pending.at(-1)).sort(), P().pending);
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: versions() }).missing, []);
  assert.equal(P().preContract, PLANS["marketplace-notes"].postContract);
  assert.equal(P().postContract, "20261129130001");
  for (const v of [P().preContract, P().postContract]) assert.ok(read(`../../supabase/permissions/${v}.json`).includes(`"${v}"`));
});
test("the expected catalog change is exactly the functions the migration creates", () => {
  assert.deepEqual(P().changed, NEW);
  assert.deepEqual([...migration().matchAll(/^create function (public\.\w+)\(/gm)].map((m) => m[1]).sort(), NEW);
});
test("the gate accepts the applied state and refuses an unapplied one and Production", () => {
  const list = { migrations: [...applied(), ...P().pending.map((v) => ({ local: v, remote: null }))] };
  const dry = { dryRun: true, migrations: P().pending.map((v) => `${v}_x.sql`) };
  assert.deepEqual(checkAcceptance({ plan: NAME, list, dry, localVersions: versions() }), []);
  assert.deepEqual(checkAcceptancePost({ plan: NAME, list: { migrations: [...applied(), ...P().pending.map((v) => ({ local: v, remote: v }))] } }), []);
  assert.match(checkAcceptancePost({ plan: NAME, list }).join(), /not applied/);
  assert.match(checkAcceptance({ target: "production", plan: NAME, list, dry, localVersions: versions() }).join(), /targets acceptance/);
});
test("recovery: the forward-fix is pinned and no fresh backup is required", () => {
  assert.deepEqual(checkRecovery({ plan: NAME, label: "", forwardFixSha256: sha() }), []);
  assert.match(checkRecovery({ plan: NAME, label: "", forwardFixSha256: {} }).join(), /sha256/);
});
test("the migration is expand-only and writes no row while it is applied, which is why no backup is required", () => {
  const outside = migration().replace(/--.*$/gm, "").replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, "").replace(/'(?:[^']|'')*'/g, "''");
  assert.doesNotMatch(outside, /^\s*(insert|update|delete|truncate|create table|alter|drop|create or replace)\b/im);
});
test("forward-fix: one transaction, every guard before the first change, drops only the three added functions", () => {
  const code = read(`./${FORWARD_FIX[NAME].file}`).replace(/--.*$/gm, "");
  assert.match(code, /^begin;/m); assert.match(code, /commit;\s*$/);
  assert.ok(code.lastIndexOf("raise exception") > -1 && code.lastIndexOf("raise exception") < code.indexOf("drop function"), "all guards precede the first change");
  assert.deepEqual([...code.matchAll(/^drop function .*$/gim)].map((m) => m[0].trim()), [
    "drop function if exists public.admin_backup_runs(integer, text, text, boolean);",
    "drop function if exists public.admin_backup_save_schedule(uuid, text, boolean, integer, jsonb);",
    "drop function if exists public.admin_backup_set_production(uuid, boolean);",
  ]);
  assert.doesNotMatch(code.replace(/\$guard\$[\s\S]*?\$guard\$/g, ""), /^\s*(insert|update|delete|truncate|alter|create)\b/im);
});
test("smoke: pre and post pass on the expected facts and fail on a wrong history, grant or missing part", () => {
  assert.equal(judgeFacts("pre", pre()).ok, true);
  assert.equal(judgeFacts("post", post()).ok, true);
  assert.equal(judgeFacts("pre", pre({ applied_migrations: 269 })).ok, false);
  assert.equal(judgeFacts("pre", pre({ new_functions: 1 })).ok, false);
  assert.equal(judgeFacts("pre", pre({ environment: null })).ok, false);
  assert.equal(judgeFacts("pre", pre({ environment: "production" })).ok, false);
  assert.equal(judgeFacts("pre", pre({ helpers: 4 })).ok, false);
  assert.equal(judgeFacts("post", post({ previous_functions: 2 })).ok, false);
  assert.equal(judgeFacts("post", post({ writer_grants: 1 })).ok, false);
  assert.equal(judgeFacts("post", post({ reader_grant: 0 })).ok, false);
  assert.deepEqual(parseFacts(JSON.stringify({ rows: [{ facts: pre() }] })), pre());
  assert.throws(() => parseFacts("{}"), /not a backup-console facts row/);
});
test("smoke SQL and script only read; both acceptance scripts accept the plan and the smoke runs before and after the push", () => {
  assert.doesNotMatch(read("./backup-console-smoke.sql").replace(/--.*$/gm, "").replace(/'(?:[^']|'')*'/g, "''"), /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke)\b/i);
  assert.doesNotMatch(read("./backup-console-smoke.mjs"), /fetch\(|writeFile|appendFile|spawn|execSync|execFile/);
  const apply = read("./acceptance-apply.sh"), preflight = read("./acceptance-preflight.sh");
  assert.match(apply, /\|backup-console\|/); assert.match(preflight, /\|backup-console\|/);
  const push = apply.indexOf('STEP="push"');
  assert.ok(apply.indexOf("backup-console-smoke.mjs facts pre") > -1 && apply.indexOf("backup-console-smoke.mjs facts pre") < push);
  assert.ok(apply.indexOf("backup-console-smoke.mjs facts post") > push);
});
