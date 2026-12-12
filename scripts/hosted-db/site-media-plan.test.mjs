import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { PLANS, FORWARD_FIX, RESTORE_VERIFIED_SNAPSHOTS, PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS, ENGINEER_PENDING, checkRecovery, checkAcceptance, checkAcceptancePost, pendingDrift } from "./acceptance-gate.mjs";

const here = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(here(p), "utf8");
const A = () => PLANS["site-media"], P = () => PLANS["prod-site-content-media"];
const FIX = "forward-fix/site-media-remove.sql";
const migration = (v) => readFileSync(here(`../../supabase/migrations/${readdirSync(here("../../supabase/migrations/")).find((f) => f.startsWith(v))}`), "utf8");
const shas = () => ({ "site-media": createHash("sha256").update(readFileSync(here(FIX))).digest("hex") });
const has = (p, re) => assert.ok(p.some((x) => re.test(x)), JSON.stringify(p));
// the objects the migration creates, read from its SQL
const created = () => {
  const sql = migration("20261206120001").replace(/--.*$/gm, "");
  const fns = [...sql.matchAll(/create or replace function ([a-z_]+\.[a-z_]+)\(/g)].map((m) => m[1]);
  return { fns: [...new Set(fns)].sort(), table: [...sql.matchAll(/create table ([a-z_]+\.[a-z_]+)/g)].map((m) => m[1]) };
};
// a function body between "create or replace function <name>(" and the next "$$;"
const body = (sql, name) => { const i = sql.indexOf(`create or replace function ${name}(`); assert.ok(i >= 0, name); return sql.slice(i, sql.indexOf("$$;", sql.indexOf("$$", i + 40) + 2) + 3); };

test("site-media: Acceptance 281 -> 282, in order, after engineer-account, with both contracts present", () => {
  const p = A();
  assert.equal(p.applied, 281);
  assert.equal(p.latest, "20261206090001");
  assert.deepEqual(p.pending, ["20261206120001"]);
  assert.equal(p.preContract, "20261206090001");
  assert.equal(p.postContract, "20261206120001");
  assert.equal(p.outOfOrder, undefined);
  assert.equal(p.target, undefined);
  for (const v of [p.preContract, p.postContract]) assert.ok(existsSync(here(`../../supabase/permissions/${v}.json`)), v);
  // engineer-account is untouched and must run first: its own gate refuses once this migration is applied
  assert.equal(PLANS["engineer-account"].applied, 273);
  assert.equal(PLANS["engineer-account"].latest, "20261206090001");
});

test("prod-site-content-media: Production 280 -> 282, ONE plain push of 090001 and 120001, after the eight Engineer migrations", () => {
  const p = P();
  assert.equal(p.target, "production");
  assert.equal(p.applied, 280);
  assert.equal(p.latest, ENGINEER_PENDING.at(-1));
  assert.deepEqual(p.pending, ["20261206090001", "20261206120001"]);
  assert.equal(p.preContract, "20261205150008");
  assert.equal(p.postContract, "20261206120001");
  assert.equal(p.outOfOrder, undefined);
  for (const v of [p.preContract, p.postContract]) assert.ok(existsSync(here(`../../supabase/permissions/${v}.json`)), v);
  // 272 (prod-admin-users-location) + the eight Engineer migrations
  assert.equal(p.applied, PLANS["prod-admin-users-location"].applied + 1 + ENGINEER_PENDING.length);
});

test("both plans are recoverable only with a fresh pinned snapshot; none is pinned yet, so the gate refuses today", () => {
  for (const [name, reg] of [["site-media", RESTORE_VERIFIED_SNAPSHOTS], ["prod-site-content-media", PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS]]) {
    assert.equal(PLANS[name].freshBackup, true, name);
    assert.deepEqual(PLANS[name].fixes, ["site-media"], name);
    has(checkRecovery({ plan: name, label: "", forwardFixSha256: shas() }), /needs --backup-label/);
    const newest = Math.max(...Object.values(reg).map((s) => s.migrations));
    assert.ok(newest < PLANS[name].applied, `${name}: a pinned snapshot at ${newest} would already satisfy ${PLANS[name].applied}; re-check the plan`);
    const label = Object.keys(reg).find((k) => reg[k].migrations === newest);
    has(checkRecovery({ plan: name, label, forwardFixSha256: shas() }), /needs one taken at \d+ or later/);
  }
  has(checkRecovery({ plan: "site-media", label: "aladdin-production-20261205T030940Z", forwardFixSha256: shas() }), /not a pinned restore-verified/);
});

test("the forward-fix is pinned by its current sha256 and a changed file is refused", () => {
  assert.equal(shas()["site-media"], FORWARD_FIX["site-media"].sha256);
  assert.equal(FORWARD_FIX["site-media"].file, FIX);
  has(checkRecovery({ plan: "site-media", label: "x", forwardFixSha256: { "site-media": "0".repeat(64) } }), /differs from the pinned/);
});

test("the forward-fix: one transaction, every guard RAISEs before the first change, restores the exact 090001 check body, never deletes a row", () => {
  const sql = read(FIX);
  const code = sql.replace(/--.*$/gm, "");
  assert.match(code, /^\s*begin;/);
  assert.match(code, /commit;\s*$/);
  const firstChange = code.search(/create or replace function|drop (function|table)/i);
  const guard = code.slice(0, firstChange);
  for (const re of [/schema_migrations where version > '20261206120001'/, /holds % row/, /name an uploaded picture/, /other function\(s\) use an object of this plan/]) assert.match(guard, re);
  assert.equal(guard.match(/raise exception/g).length, 4);
  assert.doesNotMatch(code, /\b(delete\s+from|truncate|update\s+public|insert\s+into)\b/i);
  // the body it puts back is character for character the one in 20261206090001
  assert.equal(body(sql, "app.site_content_check"), body(migration("20261206090001"), "app.site_content_check"));
  assert.match(body(sql, "app.site_content_check"), /language plpgsql immutable/);
  // it drops exactly what the migration created
  const { fns, table } = created();
  const dropped = [...code.matchAll(/drop function if exists ([a-z_.]+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(dropped, fns.filter((f) => f !== "app.site_content_check"));
  assert.deepEqual([...code.matchAll(/drop table if exists ([a-z_.]+);/g)].map((m) => m[1]), table);
  // the table goes before the trigger function that its trigger uses
  assert.ok(code.indexOf("drop table if exists public.site_media") < code.indexOf("drop function if exists app.site_media_guard()"));
});

test("the changed lists are the measured ones and cover everything the migration creates", () => {
  const { fns, table } = created();
  for (const [name, p] of [["site-media", A()], ["prod-site-content-media", P()]]) {
    assert.ok(p.changed.length > 0, `${name}: changed was never measured`);
    assert.equal(new Set(p.changed).size, p.changed.length, name);
    assert.deepEqual([...p.changed].sort(), p.changed, `${name}: sorted like the proof prints it`);
    for (const k of [...fns, ...table]) assert.ok(p.changed.includes(k), `${name}: ${k}`);
    assert.ok(p.changed.some((k) => k.startsWith("public.site_media.")), name);
  }
  // Production also gets everything 20261206090001 adds (the site content tables and functions)
  for (const k of A().changed) assert.ok(P().changed.includes(k), `prod list lacks ${k}`);
  for (const k of ["public.site_pages", "public.site_page_versions", "public.site_page_events"]) {
    assert.ok(P().changed.includes(k), k);
    assert.ok(!A().changed.includes(k), `${k} is not changed by 20261206120001`);
  }
  assert.ok(P().changed.length > A().changed.length);
});

test("the plans match this checkout: nothing newer is unplanned, nothing planned is missing", () => {
  const localVersions = readdirSync(here("../../supabase/migrations/")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
  for (const name of ["site-media", "prod-site-content-media"]) assert.deepEqual(pendingDrift({ plan: name, localVersions: localVersions.filter((v) => v <= PLANS[name].postContract) }), { unplanned: [], missing: [] }, name);
});

const filler = (n) => Array.from({ length: n }, (_, i) => ({ local: `2026010100${String(i).padStart(4, "0")}`, remote: `2026010100${String(i).padStart(4, "0")}` }));
test("site-media: refused while the Engineer migrations are not applied (273) and passes at 281; the Engineer plan is refused after it", () => {
  const p = A(), dry = { dryRun: true, migrations: ["20261206120001_site_media.sql"] };
  const state = (n, pend = p.pending) => ({ migrations: [...filler(n - 1), { local: "20261206090001", remote: "20261206090001" }, ...pend.map((v) => ({ local: v, remote: "" }))] });
  assert.deepEqual(checkAcceptance({ plan: "site-media", list: state(281), dry, localVersions: p.pending }), []);
  has(checkAcceptance({ plan: "site-media", list: state(273), dry, localVersions: p.pending }), /has 273 applied migrations, expected 281/);
  assert.deepEqual(checkAcceptancePost({ plan: "site-media", list: { migrations: [...filler(280), { local: "20261206090001", remote: "20261206090001" }, { local: "20261206120001", remote: "20261206120001" }] } }), []);
  // after this migration the latest is 20261206120001, which the unchanged engineer-account gate refuses
  const e = PLANS["engineer-account"], remote = [{ local: "20261206120001", remote: "20261206120001" }];
  const list = { migrations: [...filler(e.applied - 1), ...remote, ...e.pending.map((v) => ({ local: v, remote: "" }))] };
  has(checkAcceptance({ plan: "engineer-account", list, dry: { dryRun: true, migrations: e.pending.map((v) => `${v}_x.sql`) }, localVersions: e.pending }), /latest applied is 20261206120001/);
});

test("prod-site-content-media: the plain dry run must list exactly the two migrations, so Production must already hold the Engineer ones", () => {
  const p = P(), pend = p.pending.map((v) => ({ local: v, remote: "" }));
  const base = [...filler(p.applied - 1), { local: p.latest, remote: p.latest }];
  const ok = checkAcceptance({ plan: "prod-site-content-media", target: "production", list: { migrations: [...base, ...pend] }, dry: { dryRun: true, migrations: p.pending.map((v) => `${v}_x.sql`) }, localVersions: p.pending });
  assert.deepEqual(ok, []);
  // Production still at 272 with the Engineer migrations pending: ten would be pushed
  const eight = ENGINEER_PENDING.map((v) => ({ local: v, remote: "" }));
  const early = { migrations: [...filler(271), { local: "20261205090001", remote: "20261205090001" }, ...eight, ...pend] };
  const dry = { dryRun: true, migrations: [...ENGINEER_PENDING, ...p.pending].map((v) => `${v}_x.sql`) };
  const refused = checkAcceptance({ plan: "prod-site-content-media", target: "production", list: early, dry, localVersions: [...ENGINEER_PENDING, ...p.pending] });
  has(refused, /expected 280/);
  has(refused, /dry run would push/);
  has(checkAcceptance({ plan: "prod-site-content-media", list: { migrations: [...base, ...pend] }, dry: { dryRun: true, migrations: p.pending.map((v) => `${v}_x.sql`) }, localVersions: p.pending }), /targets production/);
});

test("scripts: the Acceptance scripts know site-media only, the Production scripts know prod-site-content-media only", () => {
  for (const f of ["acceptance-preflight.sh", "acceptance-apply.sh"]) {
    assert.ok(read(`./${f}`).includes("|engineer-account|site-media|registration-gate|"), f);
    assert.ok(!read(`./${f}`).includes("prod-site-content-media"), f);
  }
  for (const f of ["production-preflight.sh", "production-apply.sh"]) {
    assert.ok(read(`./${f}`).includes("|prod-admin-users-location|prod-site-content-media)$"), f);
    assert.ok(!/\|site-media[|)]/.test(read(`./${f}`)), f);
  }
});

test("the proof: the workflow runs the script on a database at the Production state, and the script fails when the measured list differs from the pinned one", () => {
  const wf = read("../../.github/workflows/site-media-apply-proof.yml");
  assert.match(wf, /db reset --version 20261205090001 --no-seed/);
  assert.match(wf, /node scripts\/hosted-db\/site-media-scratch-proof\.mjs/);
  assert.doesNotMatch(wf, /secrets\.|SUPABASE_ACCESS_TOKEN|SUPABASE_DB_PASSWORD/);
  const proof = read("./site-media-scratch-proof.mjs");
  assert.match(proof, /const APPLIED = 272, LATEST = "20261205090001"/);
  assert.match(proof, /PLANS\["site-media"\]\.changed/);
  assert.match(proof, /PLANS\["prod-site-content-media"\]\.changed/);
  assert.doesNotMatch(proof, /--linked|SUPABASE_DB_PASSWORD|process\.env\.[A-Z_]*(KEY|TOKEN|SECRET)/);
});
