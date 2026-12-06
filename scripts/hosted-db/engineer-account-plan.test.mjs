import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { PLANS, FORWARD_FIX, RESTORE_VERIFIED_SNAPSHOTS, checkRecovery, checkAcceptance, checkAcceptancePost } from "./acceptance-gate.mjs";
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
  assert.deepEqual(p.pending, Array.from({ length: 8 }, (_, i) => `2026120515000${i + 1}`));
  // post: the cumulative contract after site_content (20261206090001) replayed on top of the Engineer migrations
  assert.equal(p.postContract, "20261206090001");
  assert.ok(existsSync(here(`../../supabase/permissions/${p.postContract}.json`)), p.postContract);
  // pre: Acceptance as it is now (site_content applied, Engineer not), a reviewed file outside the version folder
  assert.ok(existsSync(new URL(`../../${p.preContract}`, import.meta.url)), p.preContract);
});

test("engineer-account: needs a pinned snapshot taken at 273 or later", () => {
  assert.equal(P().freshBackup, true);
  has(checkRecovery({ plan: "engineer-account", label: "", forwardFixSha256: shas() }), /needs --backup-label/);
  const old = Object.keys(RESTORE_VERIFIED_SNAPSHOTS).filter((k) => RESTORE_VERIFIED_SNAPSHOTS[k].migrations < 273).at(-1);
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
  applied_migrations: post ? 281 : 273, latest_migration: "20261206090001",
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

test("engineer-account and engineer-site-media are the only plans that apply out of order, and the gate checks it", () => {
  assert.deepEqual(Object.keys(PLANS).filter((k) => PLANS[k].outOfOrder), ["engineer-account", "engineer-site-media"]);
  const P = PLANS["engineer-account"];
  const remote = ["20261129130001", "20261206090001"].map((r) => ({ local: r, remote: r }));
  const filler = Array.from({ length: P.applied - 2 }, (_, i) => ({ local: `2026010100${String(i).padStart(4, "0")}`, remote: `2026010100${String(i).padStart(4, "0")}` }));
  const pend = P.pending.map((v) => ({ local: v, remote: "" }));
  const list = { migrations: [...filler, ...remote, ...pend] };
  const dry = { dryRun: true, migrations: P.pending.map((v) => `${v}_x.sql`) };
  const args = { plan: "engineer-account", list, dry, localVersions: [...P.pending] };
  assert.deepEqual(checkAcceptance(args), []);
  // a pending version newer than the latest applied is refused for a flagged plan
  const bad = { ...args, list: { migrations: [...filler, ...remote.slice(0, 1), { local: "20261205090001", remote: "20261205090001" }, ...pend] } };
  assert.ok(checkAcceptance(bad).some((x) => /latest applied is/.test(x)), JSON.stringify(checkAcceptance(bad)));
  // after the push the latest stays 20261206090001
  const after = { migrations: [...filler, ...remote, ...P.pending.map((v) => ({ local: v, remote: v }))] };
  assert.deepEqual(checkAcceptancePost({ plan: "engineer-account", list: after }), []);
});

test("engineer-account: the 273-migration restore-verified snapshot satisfies the recovery gate", () => {
  const label = "aladdin-acceptance-20261206T015522Z";
  assert.ok(RESTORE_VERIFIED_SNAPSHOTS[label]);
  assert.deepEqual(checkRecovery({ plan: "engineer-account", label, forwardFixSha256: shas() }), []);
});

test("engineer-account contracts: pre has site_content but none of the Engineer functions, post has both", () => {
  const J = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  const pre = new Set(J(`../../${P().preContract}`).functions.map((f) => f.signature));
  const post = new Set(J(`../../supabase/permissions/${P().postContract}.json`).functions.map((f) => f.signature));
  for (const s of ["public.admin_site_page(text)", "public.site_published_page(text)"]) { assert.ok(pre.has(s), s); assert.ok(post.has(s), s); }
  for (const s of ["public.engineer_collections_read()", "public.touch_known_device(uuid,text)"]) { assert.ok(!pre.has(s), s); assert.ok(post.has(s), s); }
  assert.ok([...pre].every((s) => post.has(s)), "post must contain every function of pre");
});
