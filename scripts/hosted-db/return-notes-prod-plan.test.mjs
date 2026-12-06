// Plan "prod-return-notes": PRODUCTION 269 -> 271 (the exchange notice and return notes migrations, one push). No network, no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PLANS, FORWARD_FIX, PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS, RESTORE_VERIFIED_SNAPSHOTS, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";
import { judgeFacts as judgeExchange } from "./marketplace-exchange-notice-smoke.mjs";
import { judgeFacts as judgeReturns } from "./marketplace-return-notes-smoke.mjs";

const here = (f) => new URL(f, import.meta.url);
const read = (f) => readFileSync(here(f), "utf8");
const NAME = "prod-return-notes";
const SNAPSHOT = "aladdin-production-20261130T155446Z";
const P = () => PLANS[NAME];
const XN = () => PLANS["marketplace-exchange-notice"], RN = () => PLANS["marketplace-return-notes"];
const versions = () => readdirSync(here("../../supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
const history = (done) => [...Array.from({ length: P().applied - 1 }, (_, i) => String(20200000000000 + i)), P().latest, ...done].map((v) => ({ local: v, remote: v }));
const list = (pending = P().pending, done = []) => ({ migrations: [...history(done), ...pending.map((v) => ({ local: v, remote: null }))] });
const dry = (v) => ({ dryRun: true, migrations: v.map((x) => `${x}_x.sql`) });
const shas = () => Object.fromEntries(P().fixes.map((fx) => [fx, createHash("sha256").update(readFileSync(here(FORWARD_FIX[fx].file))).digest("hex")]));
const gate = (o) => checkAcceptance({ target: "production", plan: NAME, list: list(), dry: dry(P().pending), localVersions: versions(), ...o }).join("\n");

test("targets Production, 269 / 20261129130001 -> 271 / 20261130090001: exactly the exchange notice and return notes migrations", () => {
  assert.equal(P().target, "production");
  assert.equal(P().applied, 269); assert.equal(P().latest, "20261129130001");
  assert.deepEqual(P().pending, ["20261129170001", "20261130090001"]);
  assert.deepEqual(P().pending, [...XN().pending, ...RN().pending]);
  const before = PLANS["prod-notes-backup-console"];
  assert.deepEqual([P().applied, P().latest, P().preContract], [before.applied + before.pending.length, before.pending.at(-1), before.postContract], "chained: starts where prod-notes-backup-console ends");
  assert.equal(P().postContract, RN().postContract);
  for (const v of [P().preContract, P().postContract]) assert.ok(read(`../../supabase/permissions/${v}.json`).includes(`"${v}"`), v);
});
test("the plan names every migration between 269 and its end, and a newer one is reported", () => {
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: versions().filter((v) => v <= P().pending.at(-1)) }), { unplanned: [], missing: [] });
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: [...P().pending, "20261130100001"] }).unplanned, ["20261130100001"]);
});
test("the expected catalog change is the union of the two lists measured for Acceptance, never re-typed", () => {
  assert.deepEqual([...P().changed].sort(), [...new Set([...XN().changed, ...RN().changed])].sort());
});
test("the gate accepts the exact state and refuses Acceptance, a partial push and an extra migration", () => {
  assert.equal(gate({}), "");
  assert.match(gate({ target: "acceptance" }), /targets production, but this gate was run for acceptance/);
  assert.match(gate({ dry: dry(XN().pending) }), /dry run would push/);
  assert.match(gate({ list: list(RN().pending, XN().pending), dry: dry(RN().pending) }), /270 applied migrations, expected 269/);
  assert.match(gate({ list: list([...P().pending, "20261130100001"]), dry: dry([...P().pending, "20261130100001"]) }), /pending is/);
  for (const other of ["marketplace-exchange-notice", "marketplace-return-notes"]) assert.match(checkAcceptance({ target: "production", plan: other, list: list(), dry: dry(P().pending), localVersions: versions() }).join(), /targets acceptance/);
  assert.deepEqual(checkAcceptancePost({ target: "production", plan: NAME, list: { migrations: history(P().pending) } }), []);
  assert.match(checkAcceptancePost({ target: "production", plan: NAME, list: { migrations: [...history(XN().pending), ...RN().pending.map((v) => ({ local: v, remote: null }))] } }).join(), /expected 271/);
});
test("recovery: a restore-verified PRODUCTION snapshot taken at 269 or later is mandatory; an older pinned one is refused", () => {
  const rec = (label) => checkRecovery({ plan: NAME, label, forwardFixSha256: shas() }).join("\n");
  assert.equal(P().freshBackup, true);
  assert.match(rec(""), /needs --backup-label of a fresh restore-verified snapshot \(migrations >= 269\)/);
  assert.match(rec("aladdin-production-20261129T105528Z"), /has 267 migrations; plan prod-return-notes needs one taken at 269 or later/);
  assert.match(rec(Object.keys(RESTORE_VERIFIED_SNAPSHOTS).at(-1)), /not a pinned restore-verified PRODUCTION snapshot/);
  assert.match(rec("aladdin-production-20261130T041736Z"), /not a pinned restore-verified PRODUCTION snapshot/, "taken, never restore-tested");
  assert.deepEqual(PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS[SNAPSHOT], { backupRun: "46455578128", restoreRun: "46457408419", tables: 234, rows: 34065, migrations: 269 });
  assert.equal(rec(SNAPSHOT), "");
});
test("recovery: the return notes fix, then an exchange fix that tolerates only the return notes migration; both pinned", () => {
  assert.equal(P().recovery, "forward-fix");
  assert.deepEqual(P().fixes, ["marketplace-return-notes", "marketplace-exchange-notice-with-return-notes"]);
  for (const fx of P().fixes) assert.match(checkRecovery({ plan: NAME, label: SNAPSHOT, forwardFixSha256: { ...shas(), [fx]: "0".repeat(64) } }).join(), /sha256/);
});
test("the combined-plan exchange fix is the Acceptance one with a single guard line changed, so it cannot drift", () => {
  const code = (fx) => read(FORWARD_FIX[fx].file).split(/\r?\n/).filter((l) => !l.startsWith("--"));
  const base = code("marketplace-exchange-notice"), variant = code("marketplace-exchange-notice-with-return-notes");
  assert.equal(variant.length, base.length);
  const changed = variant.map((l, i) => [base[i], l]).filter(([a, b]) => a !== b);
  assert.deepEqual(changed, [[
    "  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129170001';",
    "  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129170001' and version <> '20261130090001';",
  ]]);
});

const history2 = (phase) => ({ applied_migrations: phase === "pre" ? 269 : 271, latest_migration: phase === "pre" ? "20261129130001" : "20261130090001" });
const exchange = (phase, o = {}) => ({ ...history2(phase), templates: phase === "pre" ? 40 : 41, new_template: +(phase === "post"), event_allowed: +(phase === "post"),
  fulfil_notifies: +(phase === "post"), notices: 0, exchanged_returns: 0, ...o });
const returns = (phase, o = {}) => ({ ...history2(phase), templates: phase === "pre" ? 40 : 41, kind_templates: phase === "pre" ? 0 : 10, edited_templates: 0,
  new_presets: phase === "pre" ? 0 : 6, actions_allowed: +(phase === "post"), patched_functions: phase === "pre" ? 0 : 6, presets: phase === "pre" ? 35 : 41, rejected_by_seller: 0, ...o });

test("both smokes judge the Production history for this plan, and keep their Acceptance meaning without it", () => {
  for (const phase of ["pre", "post"]) {
    assert.equal(judgeExchange(phase, exchange(phase), NAME).ok, true, `exchange ${phase}`);
    assert.equal(judgeReturns(phase, returns(phase), NAME).ok, true, `returns ${phase}`);
  }
  // The exchange history before the push is the Acceptance one (269); after it, only the combined plan expects 271.
  assert.equal(judgeExchange("post", exchange("post")).ok, false);
  assert.equal(judgeExchange("post", exchange("post", { applied_migrations: 270, latest_migration: "20261129170001" }), NAME).ok, false, "a push that stopped halfway");
  assert.equal(judgeReturns("post", returns("post", { patched_functions: 0 }), NAME).ok, false);
  assert.equal(judgeReturns("pre", returns("pre", { edited_templates: 1 }), NAME).ok, false, "an edited template would block the forward-fix");
  assert.equal(judgeReturns("pre", returns("pre")).ok, false, "alone, the return notes plan starts at 270 with 41 templates");
});
test("both smokes refuse a plan name they do not know", () => {
  assert.throws(() => judgeExchange("pre", exchange("pre"), "prod-catchup"), /knows the plans/);
  assert.throws(() => judgeReturns("pre", returns("pre"), "prod-catchup"), /knows the plans/);
});
test("production scripts accept the plan and run both smokes before and after the push; the Acceptance scripts do not know it", () => {
  const apply = read("./production-apply.sh"), preflight = read("./production-preflight.sh");
  for (const sh of [apply, preflight]) assert.ok(sh.includes(`|${NAME}|prod-admin-users-location|prod-site-content-media)$`));
  const push = apply.indexOf('STEP="push"');
  for (const [script, tmp] of [["marketplace-exchange-notice", "xn"], ["marketplace-return-notes", "rn"]]) {
    const pre = apply.indexOf(`${script}-smoke.mjs facts pre "$OUT/${tmp}-pre.json" --plan "$PLAN"`);
    assert.ok(pre > -1 && pre < push, `${script} pre`);
    assert.ok(apply.indexOf(`${script}-smoke.mjs facts post "$OUT/${tmp}-post.json" --plan "$PLAN"`) > push, `${script} post`);
  }
  for (const f of ["acceptance-apply.sh", "acceptance-preflight.sh"]) assert.ok(!read(`./${f}`).includes(NAME), f);
});
