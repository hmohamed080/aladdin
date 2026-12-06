// Plan "prod-notes-backup-console": PRODUCTION 267 -> 269 (the marketplace-notes and backup-console migrations, one push). No network, no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PLANS, FORWARD_FIX, PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS, RESTORE_VERIFIED_SNAPSHOTS, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";
import { judgeFacts as judgeNotes } from "./marketplace-notes-smoke.mjs";
import { judgeFacts as judgeConsole } from "./backup-console-smoke.mjs";

const here = (f) => new URL(f, import.meta.url);
const read = (f) => readFileSync(here(f), "utf8");
const NAME = "prod-notes-backup-console";
const SNAPSHOT = "aladdin-production-20261129T105528Z";
const P = () => PLANS[NAME];
const NOTES = () => PLANS["marketplace-notes"], CON = () => PLANS["backup-console"];
const versions = () => readdirSync(here("../../supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
const history = (done) => [...Array.from({ length: P().applied - 1 }, (_, i) => String(20200000000000 + i)), P().latest, ...done].map((v) => ({ local: v, remote: v }));
const list = (pending = P().pending, done = []) => ({ migrations: [...history(done), ...pending.map((v) => ({ local: v, remote: null }))] });
const dry = (v) => ({ dryRun: true, migrations: v.map((x) => `${x}_x.sql`) });
const shas = () => Object.fromEntries(P().fixes.map((fx) => [fx, createHash("sha256").update(readFileSync(here(FORWARD_FIX[fx].file))).digest("hex")]));
const gate = (o) => checkAcceptance({ target: "production", plan: NAME, list: list(), dry: dry(P().pending), localVersions: versions(), ...o }).join("\n");

test("targets Production, 267 / 20261128150001 -> 269 / 20261129130001: exactly the notes and the backup console migrations", () => {
  assert.equal(P().target, "production");
  assert.equal(P().applied, 267); assert.equal(P().latest, "20261128150001");
  assert.deepEqual(P().pending, ["20261129090001", "20261129130001"]);
  assert.deepEqual(P().pending, [...NOTES().pending, ...CON().pending]);
  const before = PLANS["prod-marketplace-orders"];
  assert.deepEqual([P().applied, P().latest, P().preContract], [before.applied + before.pending.length, before.pending.at(-1), before.postContract], "chained: starts where prod-marketplace-orders ends");
  assert.equal(P().postContract, "20261129130001");
  for (const v of [P().preContract, P().postContract]) assert.ok(read(`../../supabase/permissions/${v}.json`).includes(`"${v}"`), v);
});
test("the plan names every migration between 267 and its end, and a newer one is reported", () => {
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: versions().filter((v) => v <= P().pending.at(-1)) }), { unplanned: [], missing: [] });
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: [...P().pending, "20261129160001"] }).unplanned, ["20261129160001"]);
});
test("the expected catalog change is the union of the two lists measured for Acceptance, never re-typed", () => {
  assert.deepEqual([...P().changed].sort(), [...new Set([...NOTES().changed, ...CON().changed])].sort());
});
test("the gate accepts the exact state and refuses Acceptance, a partial push and an extra migration", () => {
  assert.equal(gate({}), "");
  assert.match(gate({ target: "acceptance" }), /targets production, but this gate was run for acceptance/);
  assert.match(gate({ dry: dry(NOTES().pending) }), /dry run would push/);
  assert.match(gate({ list: list(CON().pending, NOTES().pending), dry: dry(CON().pending) }), /268 applied migrations, expected 267/);
  assert.match(gate({ list: list([...P().pending, "20261129160001"]), dry: dry([...P().pending, "20261129160001"]) }), /pending is/);
  for (const other of ["marketplace-notes", "backup-console"]) assert.match(checkAcceptance({ target: "production", plan: other, list: list(), dry: dry(P().pending), localVersions: versions() }).join(), /targets acceptance/);
  assert.deepEqual(checkAcceptancePost({ target: "production", plan: NAME, list: { migrations: history(P().pending) } }), []);
  assert.match(checkAcceptancePost({ target: "production", plan: NAME, list: { migrations: [...history(NOTES().pending), ...CON().pending.map((v) => ({ local: v, remote: null }))] } }).join(), /expected 269/);
});
test("recovery: a restore-verified PRODUCTION snapshot taken at 267 or later is mandatory; the pinned one is accepted", () => {
  const rec = (label) => checkRecovery({ plan: NAME, label, forwardFixSha256: shas() }).join("\n");
  assert.equal(P().freshBackup, true);
  assert.match(rec(""), /needs --backup-label of a fresh restore-verified snapshot \(migrations >= 267\)/);
  assert.match(rec("aladdin-production-20261129T075658Z"), /has 246 migrations; plan prod-notes-backup-console needs one taken at 267 or later/);
  assert.match(rec(Object.keys(RESTORE_VERIFIED_SNAPSHOTS).at(-1)), /not a pinned restore-verified PRODUCTION snapshot/);
  assert.match(rec("aladdin-production-20261130T041736Z"), /not a pinned restore-verified PRODUCTION snapshot/, "taken, never restore-tested");
  assert.deepEqual(PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS[SNAPSHOT], { backupRun: "46254615776", restoreRun: "46255281480", tables: 234, rows: 33738, migrations: 267 });
  assert.equal(rec(SNAPSHOT), "");
});
test("recovery: the console fix, then a notes fix that tolerates only the console migration; both pinned", () => {
  assert.equal(P().recovery, "forward-fix");
  assert.deepEqual(P().fixes, ["backup-console", "marketplace-notes-with-backup-console"]);
  for (const fx of P().fixes) assert.match(checkRecovery({ plan: NAME, label: SNAPSHOT, forwardFixSha256: { ...shas(), [fx]: "0".repeat(64) } }).join(), /sha256/);
});
test("the combined-plan notes fix is the Acceptance one with a single guard line changed, so it cannot drift", () => {
  const code = (fx) => read(FORWARD_FIX[fx].file).split(/\r?\n/).filter((l) => !l.startsWith("--"));
  const base = code("marketplace-notes"), variant = code("marketplace-notes-with-backup-console");
  assert.equal(variant.length, base.length);
  const changed = variant.map((l, i) => [base[i], l]).filter(([a, b]) => a !== b);
  assert.deepEqual(changed, [[
    "  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129090001';",
    "  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129090001' and version <> '20261129130001';",
  ]]);
});

const notes = (phase, o = {}) => ({ applied_migrations: phase === "pre" ? 267 : 269, latest_migration: phase === "pre" ? "20261128150001" : "20261129130001",
  templates: phase === "pre" ? 39 : 40, new_template: +(phase === "post"), event_allowed: +(phase === "post"), decision_helper: +(phase === "post"),
  complaint_guards: phase === "pre" ? 0 : 2, cancel_notifies: +(phase === "post"), tracking_labels: +(phase === "post"), final_returns_closed: 0, final_returns_in_queue: 0, ...o });
const consoleFacts = (phase, o = {}) => ({ applied_migrations: phase === "pre" ? 267 : 269, latest_migration: phase === "pre" ? "20261128150001" : "20261129130001",
  environment: "production", settings_rows: 1, helpers: 5, previous_functions: 3, new_functions: phase === "pre" ? 0 : 3, reader_grant: +(phase === "post"),
  writer_grants: phase === "pre" ? 0 : 2, runs_total: 30, runs_skipped: 10, ...o });

test("both smokes judge the Production history for this plan, and keep their Acceptance meaning without it", () => {
  for (const phase of ["pre", "post"]) {
    assert.equal(judgeNotes(phase, notes(phase), NAME).ok, true, `notes ${phase}`);
    assert.equal(judgeConsole(phase, consoleFacts(phase), NAME).ok, true, `console ${phase}`);
  }
  // Before the push the notes history is the same as on Acceptance (267); after it, only the combined plan expects 269.
  assert.equal(judgeNotes("post", notes("post")).ok, false);
  assert.equal(judgeNotes("post", notes("post", { applied_migrations: 268, latest_migration: "20261129090001" }), NAME).ok, false, "a push that stopped halfway");
  assert.equal(judgeConsole("post", consoleFacts("post", { new_functions: 0 }), NAME).ok, false);
});
test("the backup console smoke refuses a database bound to the wrong backup environment, in both directions", () => {
  assert.equal(judgeConsole("pre", consoleFacts("pre", { environment: "acceptance" }), NAME).ok, false);
  assert.equal(judgeConsole("pre", consoleFacts("pre", { applied_migrations: 268, latest_migration: "20261129090001" })).ok, false);
});
test("both smokes refuse a plan name they do not know", () => {
  assert.throws(() => judgeNotes("pre", notes("pre"), "prod-catchup"), /knows the plans/);
  assert.throws(() => judgeConsole("pre", consoleFacts("pre"), "prod-catchup"), /knows the plans/);
});
test("production scripts accept the plan and run both smokes before and after the push; the Acceptance scripts do not know it", () => {
  const apply = read("./production-apply.sh"), preflight = read("./production-preflight.sh");
  for (const sh of [apply, preflight]) assert.ok(sh.includes(`|${NAME}|prod-return-notes|prod-admin-users-location|prod-site-content-media)$`));
  const push = apply.indexOf('STEP="push"');
  for (const [script, tmp] of [["marketplace-notes", "mn"], ["backup-console", "bc"]]) {
    const pre = apply.indexOf(`${script}-smoke.mjs facts pre "$OUT/${tmp}-pre.json" --plan "$PLAN"`);
    assert.ok(pre > -1 && pre < push, `${script} pre`);
    assert.ok(apply.indexOf(`${script}-smoke.mjs facts post "$OUT/${tmp}-post.json" --plan "$PLAN"`) > push, `${script} post`);
  }
  for (const f of ["acceptance-apply.sh", "acceptance-preflight.sh"]) assert.ok(!read(`./${f}`).includes(NAME), f);
});
