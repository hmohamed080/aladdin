import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { PLANS, FORWARD_FIX, RESTORE_VERIFIED_SNAPSHOTS, checkRecovery } from "./acceptance-gate.mjs";
import { judgeFacts } from "./engineer-account-smoke.mjs";

const here = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(here(p), "utf8");
const P = () => PLANS["engineer-account"];
const shas = () => Object.fromEntries(P().fixes.map((f) => [f, createHash("sha256").update(readFileSync(here(FORWARD_FIX[f].file))).digest("hex")]));
const has = (p, re) => assert.ok(p.some((x) => re.test(x)), JSON.stringify(p));

test("engineer-account: 273 -> 281 with the eight Engineer migrations and their contracts", () => {
  const p = P();
  assert.equal(p.applied, 273);
  assert.equal(p.latest, "20261206090001");
  assert.deepEqual(p.pending, Array.from({ length: 8 }, (_, i) => `2026120615000${i + 1}`));
  assert.equal(p.postContract, "20261206150008");
  for (const v of [p.preContract, p.postContract]) assert.ok(existsSync(here(`../../supabase/permissions/${v}.json`)), v);
});

test("engineer-account: needs a pinned snapshot taken at 273 or later", () => {
  assert.equal(P().freshBackup, true);
  has(checkRecovery({ plan: "engineer-account", label: "", forwardFixSha256: shas() }), /needs --backup-label/);
  const old = Object.keys(RESTORE_VERIFIED_SNAPSHOTS).at(-1);
  has(checkRecovery({ plan: "engineer-account", label: old, forwardFixSha256: shas() }), /needs one taken at 273 or later/);
});

test("engineer-account: both forward-fix files are pinned by their current hash", () => {
  assert.deepEqual(P().fixes, ["engineer-registration-gate", "engineer-completion"]);
  for (const f of P().fixes) assert.equal(shas()[f], FORWARD_FIX[f].sha256, f);
});

test("engineer-account: the changed list is the measured one", () => {
  assert.equal(P().changed.length, 207);
  assert.equal(new Set(P().changed).size, 207);
  for (const k of ["app.coming_soon_account_types", "public.known_devices", "public.purchase_request_save"]) assert.ok(P().changed.includes(k), k);
});

const facts = (post) => ({
  applied_migrations: post ? 281 : 273, latest_migration: post ? "20261206150008" : "20261206090001",
  engineer_closed: post ? 0 : 1, new_tables: post ? 5 : 0, gender_column: post ? 1 : 0, route_view: post ? 1 : 0, completion_wrapper: post ? 1 : 0,
});

test("engineer-account smoke: passes the expected states and fails the other phase", () => {
  assert.equal(judgeFacts("pre", facts(false)).ok, true);
  assert.equal(judgeFacts("post", facts(true)).ok, true);
  assert.equal(judgeFacts("post", facts(false)).ok, false);
  assert.equal(judgeFacts("pre", facts(true)).ok, false);
  assert.equal(judgeFacts("post", { ...facts(true), new_tables: 4 }).ok, false);
});

test("engineer-account smoke SQL only reads", () => {
  const sql = read("./engineer-account-smoke.sql").replace(/--.*$/gm, "");
  assert.doesNotMatch(sql, /\b(insert|update|delete|alter|drop|create|truncate|grant|revoke)\b/i);
});

test("engineer-account is wired into the preflight and apply scripts", () => {
  assert.match(read("./acceptance-preflight.sh"), /\|engineer-account[|)]/);
  const apply = read("./acceptance-apply.sh");
  assert.match(apply, /\|engineer-account[|)]/);
  assert.match(apply, /engineer-account-smoke\.mjs facts pre/);
  assert.match(apply, /engineer-account-smoke\.mjs facts post/);
});
