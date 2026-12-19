// Plan "prod-seller-account-approval" (Production): 328 -> 333 in ONE push, seller description (PR #462) + account approval and verification revoke (PR #467). No network, no database.
// Why one plan: `supabase db push` sends every unapplied local migration, so once main carries both, Production (328) cannot take them in two plans.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PLANS, FORWARD_FIX, checkAcceptance, checkAcceptancePost, checkRecovery } from "./acceptance-gate.mjs";

const here = (f) => new URL(f, import.meta.url);
const read = (f) => readFileSync(here(f), "utf8");
const versions = readdirSync(here("../../supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
const name = "prod-seller-account-approval";
const P = PLANS[name];
const PENDING = ["20261218100001", "20261218110001", "20261218120001", "20261218130001", "20261218140001"];
// the repository as it was at this release: later migrations are not part of this push
const released = versions.filter((v) => v <= PENDING.at(-1));
const history = (done) => [...Array.from({ length: P.applied - 1 }, (_, i) => String(20200000000000 + i)), P.latest, ...done].sort().map((v) => ({ local: v, remote: v }));
const list = { migrations: [...history([]), ...P.pending.map((v) => ({ local: v, remote: null }))] };
const dry = { dryRun: true, migrations: P.pending.map((x) => `${x}_x.sql`) };

test("five migrations on top of 328 / 20261217100001, and the gate accepts exactly that on Production only", () => {
  assert.deepEqual([P.target, P.applied, P.latest, P.pending], ["production", 328, "20261217100001", PENDING]);
  assert.equal(released.filter((v) => v <= P.latest).length, P.applied);
  assert.deepEqual(released.filter((v) => v > P.latest).sort(), PENDING, "main carries exactly these five beyond 328");
  assert.deepEqual(checkAcceptance({ target: "production", plan: name, list, dry, localVersions: released }), []);
  assert.notDeepEqual(checkAcceptance({ target: "acceptance", plan: name, list, dry, localVersions: released }), []);
  assert.deepEqual(checkAcceptancePost({ target: "production", plan: name, list: { migrations: history(P.pending) } }), []);
});

test("a push that carries only one of the two releases is refused", () => {
  const only = (pending) => ({ migrations: [...history([]), ...pending.map((v) => ({ local: v, remote: null }))] });
  assert.notDeepEqual(checkAcceptance({ target: "production", plan: name, list: only(PENDING.slice(0, 1)), dry: { dryRun: true, migrations: [`${PENDING[0]}_x.sql`] }, localVersions: released }), []);
});

test("recovery is both pinned forward-fixes, account-approval FIRST", () => {
  assert.deepEqual(P.fixes, ["account-approval", "seller-description"]);
  const shas = Object.fromEntries(P.fixes.map((fx) => [fx, createHash("sha256").update(readFileSync(here(FORWARD_FIX[fx].file))).digest("hex")]));
  assert.deepEqual(checkRecovery({ plan: name, label: "", forwardFixSha256: shas }), []);
  assert.notDeepEqual(checkRecovery({ plan: name, label: "", forwardFixSha256: { ...shas, "seller-description": "0".repeat(64) } }), []);
});

test("changed is the union of the two measured lists, and the permission contracts exist", () => {
  for (const f of [...PLANS["prod-seller-description"].changed, ...PLANS["prod-account-approval"].changed]) assert.ok(P.changed.includes(f), f);
  assert.equal(new Set(P.changed).size, P.changed.length);
  for (const v of [P.preContract, P.postContract]) assert.ok(read(`../../supabase/permissions/${v}.json`).includes(`"${v}"`), v);
});

test("the Production scripts accept prod-seller-account-approval", () => {
  for (const f of ["production-apply.sh", "production-preflight.sh"]) assert.ok(read(`./${f}`).includes('[ "$PLAN" = "prod-seller-account-approval" ]'), f);
});
