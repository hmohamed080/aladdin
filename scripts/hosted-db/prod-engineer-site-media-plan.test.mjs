import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { PLANS, FORWARD_FIX, PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS, ENGINEER_PENDING, SITE_CONTENT_PENDING, SITE_MEDIA_PENDING, CI_ONLY_SERVICE_ROLE, hostedExpected, checkAcceptance, checkAcceptancePost, checkRecovery, pendingDrift } from "./acceptance-gate.mjs";
import { judgeFacts } from "./engineer-account-smoke.mjs";

const here = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(here(p), "utf8");
const NAME = "prod-engineer-site-media";
const P = () => PLANS[NAME];
const shas = () => Object.fromEntries(Object.entries(FORWARD_FIX).map(([k, v]) => [k, createHash("sha256").update(readFileSync(here(v.file))).digest("hex")]));
const local = () => readdirSync(here("../../supabase/migrations/")).map((f) => f.slice(0, 14));
// Production as read on 2026-12-07 (read-only): 272 applied, latest 20261205090001, ten pending, all newer than the latest applied
const filler = Array.from({ length: 271 }, (_, i) => ({ local: `2026010100${String(i).padStart(4, "0")}`, remote: `2026010100${String(i).padStart(4, "0")}` }));
const production = (applied = false) => ({ migrations: [...filler, { local: "20261205090001", remote: "20261205090001" }, ...P().pending.map((v) => ({ local: v, remote: applied ? v : "" }))] });
const dry = () => ({ dryRun: true, migrations: P().pending.map((v) => `${v}_x.sql`) });
const plan = { plan: NAME, target: "production" };

test("prod-engineer-site-media: Production 272 -> 282, the eight Engineer migrations, site content and site media in ONE plain push", () => {
  const p = P();
  assert.equal(p.target, "production");
  assert.equal(p.applied, 272);
  assert.equal(p.latest, "20261205090001");
  assert.deepEqual(p.pending, [...ENGINEER_PENDING, ...SITE_CONTENT_PENDING, ...SITE_MEDIA_PENDING]);
  assert.equal(p.pending.length, 10);
  assert.equal(p.outOfOrder, undefined, "all ten sort after Production's latest: no --include-all");
  assert.equal(p.inOrderTail, undefined);
  assert.equal(p.preContract, PLANS["prod-admin-users-location"].preContract);
  assert.equal(p.postContract, "20261206120001");
  for (const v of [p.preContract, p.postContract]) assert.ok(existsSync(here(`../../supabase/permissions/${v}.json`)), v);
  assert.equal(p.freshBackup, true);
  assert.equal(p.recovery, "forward-fix");
  assert.deepEqual(p.fixes, [...PLANS["engineer-account"].fixes, "site-media"]);
  assert.equal(p.applied, PLANS["prod-admin-users-location"].applied + 1);
  assert.ok(p.pending.every((v) => v > p.latest), "plain push: every pending version is newer than the latest applied");
});

test("the gate passes Production as it was read (272, ten pending, dry run of ten) and nothing else", () => {
  assert.deepEqual(checkAcceptance({ ...plan, list: production(), dry: dry(), localVersions: P().pending }), []);
  // the Acceptance gate must not accept a Production plan, and the other way round
  assert.ok(checkAcceptance({ plan: NAME, list: production(), dry: dry(), localVersions: P().pending }).some((x) => /targets production/.test(x)));
  assert.ok(checkAcceptance({ plan: "engineer-site-media", target: "production", list: production(), dry: dry(), localVersions: P().pending }).some((x) => /targets acceptance/.test(x)));
});

test("it is the only Production plan that can pass today: the Engineer-only order and prod-site-content-media are refused at 272", () => {
  // prod-site-content-media starts at 280: at 272 it sees the wrong history and ten pending
  const old = checkAcceptance({ plan: "prod-site-content-media", target: "production", list: production(), dry: dry(), localVersions: P().pending });
  assert.ok(old.some((x) => /expected 280/.test(x)) && old.some((x) => /pending is/.test(x)), JSON.stringify(old));
  // a push of the Engineer migrations alone is not what the dry run lists
  const only = checkAcceptance({ ...plan, list: production(), dry: { dryRun: true, migrations: ENGINEER_PENDING.map((v) => `${v}_x.sql`) }, localVersions: P().pending });
  assert.ok(only.some((x) => /dry run would push/.test(x)), JSON.stringify(only));
});

test("the gate refuses another history, a missing or an extra migration, and a pending version older than the latest", () => {
  const args = { ...plan, list: production(), dry: dry(), localVersions: P().pending };
  assert.ok(checkAcceptance({ ...args, list: { migrations: production().migrations.slice(1) } }).some((x) => /expected 272/.test(x)));
  assert.ok(checkAcceptance({ ...args, localVersions: P().pending.slice(1) }).some((x) => /is not in this checkout/.test(x)));
  const extra = { migrations: [...production().migrations, { local: "20261207090001", remote: "" }] };
  assert.ok(checkAcceptance({ ...args, list: extra }).some((x) => /pending is/.test(x)));
  const older = { migrations: [...production().migrations.filter((r) => r.local !== "20261205090001"), { local: "20261205090001", remote: "" }, { local: "20261205080001", remote: "20261205080001" }] };
  assert.ok(checkAcceptance({ ...args, list: older }).length > 0);
});

test("after the push: 282 applied, latest 20261206120001, nothing pending; a partial push is refused", () => {
  assert.deepEqual(checkAcceptancePost({ ...plan, list: production(true) }), []);
  const partial = { migrations: production(true).migrations.map((r) => (r.local === "20261206120001" ? { local: r.local, remote: "" } : r)) };
  const bad = checkAcceptancePost({ ...plan, list: partial });
  assert.ok(bad.some((x) => /expected 282/.test(x)) && bad.some((x) => /still pending/.test(x)), JSON.stringify(bad));
});

test("recovery needs a restore-verified PRODUCTION snapshot taken at >= 272: the one of 2026-12-07 (272, restore PASS) is pinned; the 271 one and no label are refused", () => {
  const prod = PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS;
  const PINNED = "aladdin-production-20261207T011500Z";
  assert.deepEqual(prod[PINNED], { backupRun: "47727688772", restoreRun: "47810245070", tables: 234, rows: 34671, migrations: 272 });
  assert.deepEqual(checkRecovery({ plan: NAME, label: PINNED, forwardFixSha256: shas() }), []);
  assert.ok(checkRecovery({ plan: NAME, label: "", forwardFixSha256: shas() }).some((x) => /needs --backup-label/.test(x)));
  // the snapshot of 2026-12-05 was taken at 271: not enough for this plan
  assert.ok(checkRecovery({ plan: NAME, label: "aladdin-production-20261205T030940Z", forwardFixSha256: shas() }).some((x) => /needs one taken at 272 or later/.test(x)));
  // an Acceptance snapshot is not a Production snapshot
  assert.ok(checkRecovery({ plan: NAME, label: "aladdin-acceptance-20261206T015522Z", forwardFixSha256: shas() }).some((x) => /not a pinned restore-verified PRODUCTION snapshot/.test(x)));
  // every forward-fix is pinned and matches the file in this checkout
  assert.ok(P().fixes.every((fx) => FORWARD_FIX[fx]));
  assert.equal(checkRecovery({ plan: NAME, label: "", forwardFixSha256: shas() }).filter((x) => /forward-fix/.test(x)).length, 0);
});

test("changed is the union of the measured Engineer and site content/media lists; hosted Production expects it without the CI-only service_role grants", () => {
  const p = P();
  const union = new Set([...PLANS["engineer-account"].changed, ...PLANS["prod-site-content-media"].changed]);
  assert.deepEqual(p.changed, [...union].sort());
  for (const x of ["public.site_pages", "public.site_media", "public.engineer_collections", "public.known_devices", "public.admin_site_page_publish", "app.require_engineer"]) assert.ok(p.changed.includes(x), x);
  assert.equal(p.hostedDefaultAcl, true);
  const ci = p.changed.filter((x) => CI_ONLY_SERVICE_ROLE.test(x));
  assert.equal(ci.length, 88);
  assert.deepEqual(hostedExpected(p), p.changed.filter((x) => !CI_ONLY_SERVICE_ROLE.test(x)));
  // the four service_role SELECT entries that remain (the new view and profiles.gender) were present on the real Acceptance run of 2026-12-06 and are expected here too
  assert.deepEqual(hostedExpected(p).filter((x) => /\.service_role\./.test(x)), hostedExpected(PLANS["engineer-site-media"]).filter((x) => /\.service_role\./.test(x)));
  assert.equal(hostedExpected(p).filter((x) => /\.service_role\./.test(x)).length, 4);
});

test("the read-only Engineer smoke judges Production before (272) and after (282) the push", () => {
  const pre = { applied_migrations: 272, latest_migration: "20261205090001", engineer_closed: 1, new_tables: 0, gender_column: 0, route_view: 0, completion_wrapper: 0 };
  const post = { applied_migrations: 282, latest_migration: "20261206120001", engineer_closed: 0, new_tables: 5, gender_column: 1, route_view: 1, completion_wrapper: 1 };
  assert.equal(judgeFacts("pre", pre, NAME).ok, true, judgeFacts("pre", pre, NAME).lines.join("\n"));
  assert.equal(judgeFacts("post", post, NAME).ok, true, judgeFacts("post", post, NAME).lines.join("\n"));
  assert.equal(judgeFacts("post", { ...post, latest_migration: "20261205150008" }, NAME).ok, false);
  assert.equal(judgeFacts("pre", { ...pre, applied_migrations: 273 }, NAME).ok, false);
  // the Acceptance plans keep their meaning: out of order, the newest version stays 20261206090001 until the in-order tail
  assert.equal(judgeFacts("post", { ...post, applied_migrations: 281, latest_migration: "20261206090001" }, "engineer-account").ok, true);
});

test("local migrations: exactly the ten pending ones are newer than Production's latest", () => {
  assert.deepEqual(pendingDrift({ plan: NAME, localVersions: local().filter((v) => v <= P().postContract) }), { unplanned: [], missing: [] });
});

test("scripts: only the Production scripts know the plan, they run the smoke before and after, and never use --include-all", () => {
  for (const f of ["production-apply.sh", "production-preflight.sh"]) assert.ok(read(`./${f}`).includes(`^(${NAME}|prod-catchup|`), f);
  for (const f of ["acceptance-apply.sh", "acceptance-preflight.sh"]) assert.ok(!read(`./${f}`).includes(NAME), f);
  const apply = read("./production-apply.sh");
  assert.ok(apply.includes(`if [ "$PLAN" = "${NAME}" ]`));
  assert.ok(apply.includes('engineer-account-smoke.mjs facts pre "$OUT/ea-pre.json" "$PLAN"') && apply.includes('engineer-account-smoke.mjs facts post "$OUT/ea-post.json" "$PLAN"'));
  assert.ok(apply.includes("ENGINEER_SITE_MEDIA_PRODUCTION_PLAN_20261207.md"));
  assert.ok(!/(sb|supabase)[^\n"]*--include-all|migration repair|db reset/.test(apply.replace(/^#.*$/gm, "")));
});

test("the Production plan document exists and states the order, the snapshot and what stays owner-run", () => {
  const f = "../../docs/operations/ENGINEER_SITE_MEDIA_PRODUCTION_PLAN_20261207.md";
  assert.ok(existsSync(here(f)), f);
  const doc = read(f);
  for (const need of [NAME, "272", "282", "20261205090001", "SITE_MEDIA_UPLOAD_ENABLED", "snapshot", "service_role", "GO"]) assert.ok(doc.includes(need), need);
});
