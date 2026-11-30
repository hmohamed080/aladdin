import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { judgeFacts, parseFacts } from "./marketplace-exchange-notice-smoke.mjs";
import { PLANS, FORWARD_FIX, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";

const here = (f) => new URL(f, import.meta.url);
const read = (f) => readFileSync(here(f), "utf8");
const NAME = "marketplace-exchange-notice";
const P = () => PLANS[NAME];
const versions = () => readdirSync(here("../../supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14));
const applied = () => [...Array.from({ length: P().applied - 1 }, (_, i) => String(20200000000000 + i)), P().latest].map((v) => ({ local: v, remote: v }));
const sha = () => ({ [NAME]: createHash("sha256").update(readFileSync(here(FORWARD_FIX[NAME].file))).digest("hex") });
const pre = (o = {}) => ({ applied_migrations: 269, latest_migration: "20261129130001", templates: 40, new_template: 0, event_allowed: 0, fulfil_notifies: 0,
  notices: 0, exchanged_returns: 2, ...o });
const post = (o = {}) => pre({ applied_migrations: 270, latest_migration: "20261129170001", templates: 41, new_template: 1, event_allowed: 1, fulfil_notifies: 1, ...o });

test("the plan is exactly the 1 migration after 269, and it follows backup-console", () => {
  assert.equal(P().applied, PLANS["backup-console"].applied + PLANS["backup-console"].pending.length);
  assert.equal(P().latest, PLANS["backup-console"].pending.at(-1));
  assert.deepEqual(P().pending, ["20261129170001"]);
  assert.deepEqual(versions().filter((v) => v > P().latest && v <= P().pending.at(-1)).sort(), P().pending);
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: versions() }).missing, []);
  assert.equal(P().preContract, PLANS["backup-console"].postContract);
  assert.ok(read(`../../supabase/permissions/${P().postContract}.json`).includes(`"${P().postContract}"`));
});
test("no function is added and no grant changes, which is why the permission contract does not move", () => {
  const file = readdirSync(here("../../supabase/migrations")).find((f) => f.startsWith(P().pending[0]));
  const sql = read(`../../supabase/migrations/${file}`).replace(/--.*$/gm, "");
  assert.equal(P().postContract, P().preContract);
  assert.doesNotMatch(sql, /^\s*(grant|revoke)\b/im);
  assert.deepEqual([...sql.matchAll(/create (?:or replace )?function\s+([\w.]+)/gi)].map((m) => m[1]), ["pg_temp.extend_in_check"]);
});
test("the gate accepts the applied state and refuses an unapplied one and Production", () => {
  const list = { migrations: [...applied(), ...P().pending.map((v) => ({ local: v, remote: null }))] };
  const dry = { migrations: P().pending.map((v) => `supabase/migrations/${v}_x.sql`), upToDate: false };
  assert.deepEqual(checkAcceptancePost({ plan: NAME, list: { migrations: [...applied(), ...P().pending.map((v) => ({ local: v, remote: v }))] } }), []);
  assert.match(checkAcceptancePost({ plan: NAME, list }).join(), /not applied/);
  assert.match(checkAcceptance({ target: "production", plan: NAME, list, dry, localVersions: versions() }).join(), /targets acceptance/);
});
test("recovery: the forward-fix is pinned and no fresh backup is required", () => {
  assert.deepEqual(checkRecovery({ plan: NAME, label: "", forwardFixSha256: sha() }), []);
  assert.match(checkRecovery({ plan: NAME, label: "", forwardFixSha256: {} }).join(), /sha256/);
});
test("the migration rewrites no existing row, which is why no backup is required", () => {
  const file = readdirSync(here("../../supabase/migrations")).find((f) => f.startsWith(P().pending[0]));
  const outside = read(`../../supabase/migrations/${file}`).replace(/--.*$/gm, "").replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, "").replace(/'(?:[^']|'')*'/g, "''");
  assert.doesNotMatch(outside, /^\s*(update|delete|truncate|create table|alter table|drop)\b/im);
  assert.deepEqual([...outside.matchAll(/^\s*insert into (\S+)/gim)].map((m) => m[1]), ["public.notification_templates"]);
});
test("forward-fix: one transaction, every guard before the first change, removes only what the plan added", () => {
  const code = read(`./${FORWARD_FIX[NAME].file}`).replace(/--.*$/gm, "");
  assert.match(code, /^begin;/m); assert.match(code, /commit;\s*$/);
  const outside = code.replace(/\$function\$[\s\S]*?\$function\$/g, "");
  const first = Math.min(...["create or replace function public.", "alter table", "delete from"]
    .map((s) => outside.toLowerCase().indexOf(s)).filter((i) => i > -1));
  assert.ok(outside.indexOf("raise exception") > -1 && outside.lastIndexOf("raise exception") < first, "all guards precede the first change");
  assert.deepEqual([...outside.matchAll(/^delete from .*$/gim)].map((m) => m[0].trim()), ["delete from public.notification_templates where key = 'marketplace.return.exchanged';"]);
  assert.doesNotMatch(outside, /^\s*(insert|update|truncate|drop)\b/im);
  assert.equal([...code.matchAll(/^CREATE OR REPLACE FUNCTION /gm)].length, 1);
});
test("smoke: pre and post pass on the expected facts and fail on a wrong history or a missing part", () => {
  assert.equal(judgeFacts("pre", pre()).ok, true);
  assert.equal(judgeFacts("post", post()).ok, true);
  assert.equal(judgeFacts("post", post({ notices: 3 })).ok, true);
  assert.equal(judgeFacts("pre", pre({ applied_migrations: 270 })).ok, false);
  assert.equal(judgeFacts("pre", pre({ notices: 1 })).ok, false);
  assert.equal(judgeFacts("post", post({ new_template: 0 })).ok, false);
  assert.equal(judgeFacts("post", post({ fulfil_notifies: 0 })).ok, false);
  assert.deepEqual(parseFacts(JSON.stringify({ rows: [{ facts: pre() }] })), pre());
  assert.throws(() => parseFacts("{}"), /not a marketplace-exchange-notice facts row/);
});
test("smoke SQL and script only read; both acceptance scripts accept the plan and the smoke runs before and after the push", () => {
  assert.doesNotMatch(read("./marketplace-exchange-notice-smoke.sql").replace(/--.*$/gm, "").replace(/'(?:[^']|'')*'/g, "''"), /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke)\b/i);
  assert.doesNotMatch(read("./marketplace-exchange-notice-smoke.mjs"), /fetch\(|writeFile|appendFile|spawn|execSync|execFile/);
  const apply = read("./acceptance-apply.sh"), preflight = read("./acceptance-preflight.sh");
  assert.match(apply, /\|marketplace-exchange-notice\|/); assert.match(preflight, /\|marketplace-exchange-notice\|/);
  const push = apply.indexOf('STEP="push"');
  assert.ok(apply.indexOf("marketplace-exchange-notice-smoke.mjs facts pre") > -1 && apply.indexOf("marketplace-exchange-notice-smoke.mjs facts pre") < push);
  assert.ok(apply.indexOf("marketplace-exchange-notice-smoke.mjs facts post") > push);
});
