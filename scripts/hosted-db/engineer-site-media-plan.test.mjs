import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { PLANS, FORWARD_FIX, RESTORE_VERIFIED_SNAPSHOTS, ENGINEER_PENDING, SITE_MEDIA_PENDING, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";
import { judgeFacts } from "./engineer-account-smoke.mjs";

const here = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(here(p), "utf8");
const P = () => PLANS["engineer-site-media"];
const shas = () => Object.fromEntries(Object.entries(FORWARD_FIX).map(([k, v]) => [k, createHash("sha256").update(readFileSync(here(v.file))).digest("hex")]));
const local = () => readdirSync(here("../../supabase/migrations/")).map((f) => f.slice(0, 14));
// Acceptance as the preflight of 2026-12-06 read it: 273 applied, latest 20261206090001, nine pending
const state = (applied = true) => {
  const filler = Array.from({ length: 271 }, (_, i) => ({ local: `2026010100${String(i).padStart(4, "0")}`, remote: `2026010100${String(i).padStart(4, "0")}` }));
  const base = ["20261129130001", "20261206090001"].map((v) => ({ local: v, remote: v }));
  return { migrations: [...filler, ...base, ...P().pending.map((v) => ({ local: v, remote: applied ? v : "" }))] };
};
const dry = () => ({ dryRun: true, migrations: P().pending.map((v) => `${v}_x.sql`) });

test("engineer-site-media: 273 -> 282, the eight Engineer migrations out of order plus site-media in order, in one push", () => {
  const p = P();
  assert.equal(p.applied, 273);
  assert.equal(p.latest, "20261206090001");
  assert.equal(p.outOfOrder, true);
  assert.deepEqual(p.inOrderTail, SITE_MEDIA_PENDING);
  assert.deepEqual(p.pending, [...ENGINEER_PENDING, ...SITE_MEDIA_PENDING]);
  assert.equal(p.pending.length, 9);
  assert.equal(p.postContract, "20261206120001");
  // pre: Acceptance as it is now (site_content applied, Engineer not): the reviewed file of engineer-account; post: the cumulative contract of site-media
  assert.equal(p.preContract, PLANS["engineer-account"].preContract);
  assert.ok(existsSync(here(`../../${p.preContract}`)), p.preContract);
  assert.ok(existsSync(here(`../../supabase/permissions/${p.postContract}.json`)), p.postContract);
  const J = (f) => JSON.parse(readFileSync(here(f), "utf8")).functions.map((x) => x.signature);
  const pre = new Set(J(`../../${p.preContract}`)), post = new Set(J(`../../supabase/permissions/${p.postContract}.json`));
  assert.ok(!pre.has("public.engineer_collections_read()") && post.has("public.engineer_collections_read()"));
  assert.ok(!pre.has("public.admin_site_media_list()") && post.has("public.admin_site_media_list()"));
  assert.ok([...pre].every((x) => post.has(x)), "post must contain every function of pre");
  assert.equal(p.freshBackup, true);
  assert.ok(p.fixes.includes("site-media") && p.fixes.includes("engineer-registration-gate"));
});

test("the gate passes the state the real preflight read (273, nine pending, dry run of nine) and refuses engineer-account there", () => {
  const args = { plan: "engineer-site-media", list: state(false), dry: dry(), localVersions: P().pending };
  assert.deepEqual(checkAcceptance(args), []);
  // the refusal of 2026-12-06: engineer-account alone cannot pass while 20261206120001 is pending
  const old = checkAcceptance({ plan: "engineer-account", list: state(false), dry: dry(), localVersions: P().pending });
  assert.ok(old.some((x) => /pending is/.test(x)), JSON.stringify(old));
  assert.ok(old.some((x) => /newer than the latest applied/.test(x)), JSON.stringify(old));
});

test("the gate refuses a changed tail, a missing migration and a different history", () => {
  const args = { plan: "engineer-site-media", list: state(false), dry: dry(), localVersions: P().pending };
  const noTail = { migrations: state(false).migrations.filter((r) => r.local !== "20261206120001") };
  assert.ok(checkAcceptance({ ...args, list: noTail, dry: { dryRun: true, migrations: ENGINEER_PENDING.map((v) => `${v}_x.sql`) } }).length > 0);
  // an extra newer pending migration is not in the declared tail
  const extra = { migrations: [...state(false).migrations, { local: "20261207090001", remote: "" }] };
  assert.ok(checkAcceptance({ ...args, list: extra }).some((x) => /expected exactly/.test(x)));
  // after site-media only (281 + ...) the plan no longer applies
  const short = { migrations: state(false).migrations.slice(1) };
  assert.ok(checkAcceptance({ ...args, list: short }).some((x) => /applied migrations, expected 273/.test(x)));
});

test("after the push: 282 applied, latest is the in-order tail, nothing pending", () => {
  assert.deepEqual(checkAcceptancePost({ plan: "engineer-site-media", list: state(true) }), []);
  // the latest would be 20261206090001 if site-media had not been applied
  const noTail = { migrations: state(true).migrations.filter((r) => r.local !== "20261206120001") };
  assert.ok(checkAcceptancePost({ plan: "engineer-site-media", list: noTail }).length > 0);
});

test("no migration newer than the plan is unplanned in this checkout", () => {
  const drift = pendingDrift({ plan: "engineer-site-media", localVersions: local().filter((v) => v <= PLANS["engineer-site-media"].pending.at(-1)) });
  assert.deepEqual(drift.unplanned ?? [], []);
});

test("recovery: the pinned 273-migration snapshot satisfies the gate; no label or a stale one is refused", () => {
  assert.deepEqual(checkRecovery({ plan: "engineer-site-media", label: "aladdin-acceptance-20261206T015522Z", forwardFixSha256: shas() }), []);
  assert.ok(checkRecovery({ plan: "engineer-site-media", label: "", forwardFixSha256: shas() }).some((x) => /needs --backup-label/.test(x)));
  const stale = Object.keys(RESTORE_VERIFIED_SNAPSHOTS).find((k) => RESTORE_VERIFIED_SNAPSHOTS[k].migrations < 273);
  if (stale) assert.ok(checkRecovery({ plan: "engineer-site-media", label: stale, forwardFixSha256: shas() }).some((x) => /needs one taken at 273 or later/.test(x)));
});

test("the changed list is the union of the two measured lists", () => {
  const A = PLANS["engineer-account"].changed, B = PLANS["engineer-site-media"].changed;
  for (const x of A) assert.ok(B.includes(x), x);
  assert.ok(B.includes("public.site_media") && B.includes("app.site_content_check"));
  assert.equal(new Set(B).size, B.length);
});

test("scripts: preflight and apply accept the plan, and the Engineer smoke judges it with the tail as the latest migration", () => {
  assert.match(read("./acceptance-preflight.sh"), /\|engineer-site-media[|)]/);
  const apply = read("./acceptance-apply.sh");
  assert.match(apply, /\|engineer-site-media[|)]/);
  assert.match(apply, /engineer-\(account\|site-media\)/);
  assert.match(apply, /facts pre "\$OUT\/ea-pre\.json" "\$PLAN"/);
  assert.match(apply, /facts post "\$OUT\/ea-post\.json" "\$PLAN"/);
  const post = { applied_migrations: 282, latest_migration: "20261206120001", engineer_closed: 0, new_tables: 5, gender_column: 1, route_view: 1, completion_wrapper: 1 };
  assert.equal(judgeFacts("post", post, "engineer-site-media").ok, true);
  assert.equal(judgeFacts("post", { ...post, latest_migration: "20261206090001" }, "engineer-site-media").ok, false);
  assert.equal(judgeFacts("pre", { ...post, applied_migrations: 273, latest_migration: "20261206090001", engineer_closed: 1, new_tables: 0, gender_column: 0, route_view: 0, completion_wrapper: 0 }, "engineer-site-media").ok, true);
});

test("the history guard accepts the combined state: only the eight older versions are allowed out of order, the tail is a normal pending one", async () => {
  const { classify, allowOutOfOrder, evaluate } = await import("../migration-history-guard.mjs");
  const { execFileSync } = await import("node:child_process");
  const out = execFileSync("node", [new URL("./acceptance-gate.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"), "describe", "engineer-site-media"], { encoding: "utf8" });
  const csv = (k) => out.split("\n").find((l) => l.startsWith(`${k}=`)).slice(k.length + 1).split(",").filter(Boolean);
  assert.deepEqual(csv("OUT_OF_ORDER_CSV"), ENGINEER_PENDING);
  assert.equal(csv("PENDING_CSV").length, 9);
  const result = classify(state(false).migrations);
  // what the scripts did before: all nine allowed -> not an exact match -> the exception is not applied
  assert.equal(allowOutOfOrder(result, csv("PENDING_CSV")).hasOutOfOrder, true);
  // now: exactly the eight
  const ok = allowOutOfOrder(result, csv("OUT_OF_ORDER_CSV"));
  assert.equal(ok.hasOutOfOrder, false);
  assert.deepEqual(ok.pending, P().pending);
  assert.equal(evaluate(ok, { expect: "plan" }).exitCode, 0, evaluate(ok, { expect: "plan" }).lines.join(" | "));
  // and without the exception the same state fails, so the assertion above is not vacuous
  assert.equal(evaluate(result, { expect: "plan" }).exitCode, 1);
  for (const f of ["./acceptance-preflight.sh", "./acceptance-apply.sh"]) {
    assert.match(read(f), /--allow-out-of-order "\$OUT_OF_ORDER_CSV"/);
    assert.doesNotMatch(read(f), /--allow-out-of-order "\$PENDING_CSV"/);
  }
});
