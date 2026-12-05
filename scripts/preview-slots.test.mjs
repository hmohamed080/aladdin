import { strict as assert } from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  EXCLUDED_PREFIXES,
  MAX_CHANGED_FILES,
  checkExcludedPaths,
  checkPullRequest,
  checkRun,
  checkSlotHolders,
  checkSupabaseUrl,
  concurrencyGroup,
  createGithub,
  evaluatePullRequest,
  listArtifact,
  planUpload,
  slotFromLabels,
  slotHolders,
  validateArtifactEntries,
} from "./preview-slots.mjs";

const REPO = "hmohamed080/aladdin";
const SHA = "a".repeat(40);
const OTHER_SHA = "b".repeat(40);
const lbl = (...names) => names.map((name) => ({ name }));

const run = (over = {}) => ({
  id: 99,
  conclusion: "success",
  event: "pull_request",
  path: ".github/workflows/preview-slot-build.yml",
  head_sha: SHA,
  repository: { full_name: REPO },
  head_repository: { full_name: REPO },
  pull_requests: [{ number: 7 }],
  ...over,
});
const pr = (over = {}) => ({
  number: 7,
  state: "open",
  merged: false,
  base: { ref: "main", repo: { full_name: REPO } },
  head: { sha: SHA, repo: { full_name: REPO } },
  labels: lbl("preview-slot-2"),
  ...over,
});

// ---- slot allocation -------------------------------------------------------------------------------------------------

test("a PR owns exactly one slot, 1 to 5", () => {
  for (const n of [1, 2, 3, 4, 5]) assert.deepEqual(slotFromLabels(lbl(`preview-slot-${n}`, "bug")), { ok: true, slot: n });
  assert.equal(slotFromLabels(lbl("bug")).reason, "no-slot-label");
  assert.equal(slotFromLabels([]).reason, "no-slot-label");
  assert.equal(slotFromLabels(undefined).reason, "no-slot-label");
});

test("duplicate or malformed slot labels refuse the PR", () => {
  assert.equal(slotFromLabels(lbl("preview-slot-1", "preview-slot-2")).reason, "multiple-slot-labels");
  for (const bad of ["preview-slot-0", "preview-slot-6", "preview-slot-10", "preview-slot-", "preview-slot", "Preview-Slot-1", "preview-slot-1 "]) {
    assert.equal(slotFromLabels(lbl(bad)).reason, "invalid-slot-label", bad);
  }
  assert.equal(slotFromLabels(lbl("preview-slot-1", "preview-slot-9")).reason, "invalid-slot-label");
  assert.equal(slotFromLabels(["preview-slot-3"]).slot, 3, "plain string labels work too");
});

test("two PRs can never own the same slot", () => {
  assert.deepEqual(checkSlotHolders([7], 7), { ok: true });
  assert.deepEqual(checkSlotHolders([7, 12], 7), { ok: false, reason: "slot-held-by-other-pr", others: [12] });
  assert.deepEqual(checkSlotHolders([12], 7).reason, "label-not-found-on-pr");
  assert.equal(checkSlotHolders([], 7).reason, "label-not-found-on-pr");
  assert.equal(checkSlotHolders(null, 7).reason, "bad-holders");
});

// ---- workflow_run and PR trust ---------------------------------------------------------------------------------------

test("only a successful, same-repository, trusted-workflow pull_request run for ONE PR is accepted", () => {
  assert.deepEqual(checkRun(run(), REPO), { ok: true, pr: 7, sha: SHA });
  assert.equal(checkRun(run({ conclusion: "failure" }), REPO).reason, "build-not-successful");
  assert.equal(checkRun(run({ conclusion: null }), REPO).reason, "build-not-successful");
  assert.equal(checkRun(run({ event: "push" }), REPO).reason, "not-a-pull-request-run");
  assert.equal(checkRun(run({ path: ".github/workflows/evil.yml" }), REPO).reason, "untrusted-workflow");
  assert.equal(checkRun(run({ head_repository: { full_name: "attacker/aladdin" } }), REPO).reason, "fork-or-foreign-repository");
  assert.equal(checkRun(run({ pull_requests: [] }), REPO).reason, "not-exactly-one-pr");
  assert.equal(checkRun(run({ pull_requests: [{ number: 1 }, { number: 2 }] }), REPO).reason, "not-exactly-one-pr");
  assert.equal(checkRun(run({ head_sha: "main" }), REPO).reason, "bad-sha");
  assert.equal(checkRun(run({ head_sha: "A".repeat(40) }), REPO).reason, "bad-sha");
  assert.equal(checkRun(undefined, REPO).reason, "no-run");
});

test("a stale commit never reaches the alias", () => {
  const live = pr({ head: { sha: OTHER_SHA, repo: { full_name: REPO } } });
  assert.equal(checkPullRequest(live, { repo: REPO, expectedPr: 7, expectedSha: SHA }).reason, "stale-sha");
  assert.deepEqual(checkPullRequest(pr(), { repo: REPO, expectedPr: 7, expectedSha: SHA }), { ok: true });
});

test("closed, merged, fork, wrong-base or wrong-number PRs are refused", () => {
  const args = { repo: REPO, expectedPr: 7, expectedSha: SHA };
  assert.equal(checkPullRequest(pr({ state: "closed" }), args).reason, "pr-not-open");
  assert.equal(checkPullRequest(pr({ merged: true }), args).reason, "pr-not-open");
  assert.equal(checkPullRequest(pr({ base: { ref: "develop", repo: { full_name: REPO } } }), args).reason, "pr-not-targeting-main");
  assert.equal(checkPullRequest(pr({ head: { sha: SHA, repo: { full_name: "x/y" } } }), args).reason, "pr-from-fork");
  assert.equal(checkPullRequest(pr({ head: { sha: SHA, repo: null } }), args).reason, "pr-from-fork");
  assert.equal(checkPullRequest(pr({ number: 8 }), args).reason, "pr-number-mismatch");
  assert.equal(checkPullRequest(null, args).reason, "pr-unreadable");
});

// ---- excluded paths --------------------------------------------------------------------------------------------------

test("migrations, backend and edge Worker changes are excluded from slots", () => {
  assert.deepEqual(EXCLUDED_PREFIXES, ["supabase/", "backend/", "edge/"]);
  assert.deepEqual(checkExcludedPaths([{ filename: "frontend/src/app/page.tsx" }, { filename: "docs/readme.md" }]), { ok: true });
  assert.deepEqual(checkExcludedPaths([{ filename: "supabase/migrations/20261201090001_x.sql" }]), { ok: false, reason: "excluded-paths", areas: ["supabase"] });
  assert.deepEqual(checkExcludedPaths([{ filename: "edge/backend-worker/src/index.ts" }, { filename: "edge/whatsapp-otp-worker/src/a.ts" }, { filename: "backend/app/main.py" }]).areas, ["backend", "edge"]);
});

test("a rename out of an excluded path, odd spellings and truncated lists are caught", () => {
  assert.equal(checkExcludedPaths([{ filename: "frontend/x.ts", previous_filename: "supabase/migrations/a.sql" }]).reason, "excluded-paths");
  assert.equal(checkExcludedPaths([{ filename: "Supabase/migrations/a.sql" }]).reason, "excluded-paths");
  assert.equal(checkExcludedPaths([{ filename: "./edge/media-worker/a.ts" }]).reason, "excluded-paths");
  assert.equal(checkExcludedPaths([{ filename: "supabase\\migrations\\a.sql" }]).reason, "excluded-paths");
  assert.equal(checkExcludedPaths(Array.from({ length: MAX_CHANGED_FILES }, (_, i) => ({ filename: `frontend/f${i}.ts` }))).reason, "too-many-files");
  assert.equal(checkExcludedPaths(null).reason, "files-unreadable");
  // lookalikes are not excluded
  assert.equal(checkExcludedPaths([{ filename: "frontend/supabase/client.ts" }, { filename: "docs/edge/notes.md" }]).ok, true);
});

// ---- the plan (alias, tag, per-version variables) -------------------------------------------------------------------

test("each slot has one exact hostname and per-version origin/captcha variables", () => {
  const plan = planUpload({ slot: 3, pr: 123, sha: SHA, subdomain: "bstalent9" });
  assert.equal(plan.alias, "slot-3");
  assert.equal(plan.tag, "pr-123");
  assert.equal(plan.message, `slot-3 pr-123 ${"a".repeat(12)}`);
  assert.equal(plan.host, "slot-3-aladdin-frontend-preview.bstalent9.workers.dev");
  assert.deepEqual(plan.vars, { APP_PUBLIC_ORIGIN: `https://${plan.host}`, TURNSTILE_ALLOWED_HOSTNAMES: plan.host });
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((slot) => planUpload({ slot, pr: 1, sha: SHA, subdomain: "bstalent9" }).host),
    [1, 2, 3, 4, 5].map((n) => `slot-${n}-aladdin-frontend-preview.bstalent9.workers.dev`),
  );
  // never a wildcard, never two hosts
  for (const v of Object.values(plan.vars)) assert.ok(!v.includes("*") && !v.includes(","));
});

test("the plan refuses anything outside its alphabet", () => {
  assert.throws(() => planUpload({ slot: 6, pr: 1, sha: SHA, subdomain: "x" }), /slot/);
  assert.throws(() => planUpload({ slot: 1, pr: 0, sha: SHA, subdomain: "x" }), /pull request/);
  assert.throws(() => planUpload({ slot: 1, pr: 1, sha: "main", subdomain: "x" }), /sha/);
  assert.throws(() => planUpload({ slot: 1, pr: 1, sha: SHA, subdomain: "evil.example.com/x" }), /subdomain/);
  assert.throws(() => planUpload({ slot: 1, pr: 1, sha: SHA, subdomain: "x", worker: "w".repeat(60) }), /DNS label/);
});

// ---- concurrency -----------------------------------------------------------------------------------------------------

test("uploads to the same slot share one concurrency group; different slots do not", () => {
  assert.equal(concurrencyGroup(2), concurrencyGroup(2));
  assert.notEqual(concurrencyGroup(2), concurrencyGroup(3));
  assert.throws(() => concurrencyGroup(0));
  assert.throws(() => concurrencyGroup("1; rm -rf /"));
});

/** A fake GitHub: PRs keyed by number, so races (a second PR taking the slot, a new push) can be replayed. */
function fakeGithub(prs) {
  const calls = [];
  const fetchImpl = async (url) => {
    const u = new URL(url);
    calls.push(u.pathname + u.search);
    const json = (body) => ({ ok: true, status: 200, json: async () => body });
    const single = /\/pulls\/(\d+)$/.exec(u.pathname);
    if (single) return prs[single[1]] ? json(prs[single[1]].pr) : { ok: false, status: 404, json: async () => ({}) };
    const files = /\/pulls\/(\d+)\/files$/.exec(u.pathname);
    if (files) return json(u.searchParams.get("page") === "1" ? prs[files[1]].files : []);
    if (u.pathname.endsWith("/issues")) {
      const label = u.searchParams.get("labels");
      const items = Object.values(prs)
        .filter((p) => p.pr.state === "open" && p.pr.labels.some((l) => l.name === label))
        .map((p) => ({ number: p.pr.number, pull_request: {} }));
      return json(u.searchParams.get("page") === "1" ? [...items, { number: 500 }] : []);
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { gh: createGithub({ token: "t", repo: REPO, fetchImpl }), calls };
}
const okFiles = [{ filename: "frontend/src/a.ts" }];

test("end to end: a clean PR on a free slot is accepted", async () => {
  const { gh } = fakeGithub({ 7: { pr: pr(), files: okFiles } });
  assert.deepEqual(await evaluatePullRequest(gh, { repo: REPO, pr: 7, sha: SHA }), { ok: true, slot: 2 });
});

test("concurrent PRs on the same slot: the second is refused, a different slot is fine", async () => {
  const world = {
    7: { pr: pr({ number: 7, labels: lbl("preview-slot-2") }), files: okFiles },
    8: { pr: pr({ number: 8, labels: lbl("preview-slot-2") }), files: okFiles },
    9: { pr: pr({ number: 9, labels: lbl("preview-slot-3") }), files: okFiles },
  };
  const { gh } = fakeGithub(world);
  assert.deepEqual(await evaluatePullRequest(gh, { repo: REPO, pr: 7, sha: SHA }), { ok: false, reason: "slot-held-by-other-pr", others: [8] });
  assert.deepEqual(await evaluatePullRequest(gh, { repo: REPO, pr: 8, sha: SHA }), { ok: false, reason: "slot-held-by-other-pr", others: [7] });
  assert.deepEqual(await evaluatePullRequest(gh, { repo: REPO, pr: 9, sha: SHA }), { ok: true, slot: 3 });
});

test("a closed PR releases its slot", async () => {
  const world = {
    7: { pr: pr({ number: 7 }), files: okFiles },
    8: { pr: pr({ number: 8, state: "closed" }), files: okFiles },
  };
  const { gh } = fakeGithub(world);
  assert.equal((await evaluatePullRequest(gh, { repo: REPO, pr: 7, sha: SHA })).ok, true);
});

test("end to end: a new push (stale SHA), a removed label and an excluded path are each refused", async () => {
  const stale = fakeGithub({ 7: { pr: pr({ head: { sha: OTHER_SHA, repo: { full_name: REPO } } }), files: okFiles } });
  assert.equal((await evaluatePullRequest(stale.gh, { repo: REPO, pr: 7, sha: SHA })).reason, "stale-sha");
  const unlabeled = fakeGithub({ 7: { pr: pr({ labels: [] }), files: okFiles } });
  assert.equal((await evaluatePullRequest(unlabeled.gh, { repo: REPO, pr: 7, sha: SHA })).reason, "no-slot-label");
  const migration = fakeGithub({ 7: { pr: pr(), files: [...okFiles, { filename: "supabase/migrations/20261201090001_x.sql" }] } });
  assert.equal((await evaluatePullRequest(migration.gh, { repo: REPO, pr: 7, sha: SHA })).reason, "excluded-paths");
});

test("slotHolders ignores plain issues and paginates", async () => {
  const { gh } = fakeGithub({ 7: { pr: pr(), files: okFiles } });
  assert.deepEqual(await slotHolders(gh, 2), [7]);
});

test("a GitHub API failure fails closed (throws)", async () => {
  const gh = createGithub({ token: "t", repo: REPO, fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({}) }) });
  await assert.rejects(() => evaluatePullRequest(gh, { repo: REPO, pr: 7, sha: SHA }), /HTTP 500/);
});

// ---- artifact --------------------------------------------------------------------------------------------------------

const f = (p, size = 10, extra = {}) => ({ path: p, type: "file", size, ...extra });
const goodTree = [{ path: "worker", type: "dir" }, f("worker/worker.js"), { path: "assets", type: "dir" }, f("assets/_headers"), f("assets/_next/static/a.js")];

test("a well-formed artifact passes", () => {
  assert.deepEqual(validateArtifactEntries(goodTree), { ok: true, files: 3, bytes: 30 });
});

test("an artifact with anything unexpected is refused", () => {
  const bad = (extra) => validateArtifactEntries([...goodTree, ...extra]);
  assert.equal(bad([f("package.json")]).ok, false, "top-level file");
  assert.equal(bad([f("scripts/run.sh")]).ok, false, "unexpected directory");
  assert.equal(bad([f("worker/../../etc/passwd")]).ok, false, "traversal");
  assert.equal(bad([f("/etc/passwd")]).ok, false, "absolute path");
  assert.equal(bad([f("assets/.env")]).ok, false, "env file");
  assert.equal(bad([f("assets/.dev.vars")]).ok, false, "dev vars");
  assert.equal(bad([f("assets/node_modules/x.js")]).ok, false, "node_modules");
  assert.equal(bad([f("assets/.git/config")]).ok, false, ".git");
  assert.equal(bad([{ path: "assets/link", type: "symlink" }]).ok, false, "symlink");
  assert.equal(bad([f("assets/hard", 1, { nlink: 2 })]).ok, false, "hard link");
  assert.equal(bad([f("worker/install.sh")]).ok, false, "script in worker/");
  assert.equal(validateArtifactEntries([{ path: "assets", type: "dir" }, f("assets/a.js")]).ok, false, "no worker.js");
  assert.equal(validateArtifactEntries(goodTree, { maxBytes: 5 }).ok, false, "too large");
  assert.equal(validateArtifactEntries(goodTree, { maxFiles: 2 }).ok, false, "too many files");
});

test("listArtifact never follows links and reports them", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "preview-artifact-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "worker"));
  fs.mkdirSync(path.join(dir, "assets"));
  fs.writeFileSync(path.join(dir, "worker", "worker.js"), "export default {}");
  fs.writeFileSync(path.join(dir, "assets", "a.txt"), "x");
  assert.equal(validateArtifactEntries(listArtifact(dir)).ok, true);
  try {
    fs.symlinkSync(path.join(dir, "assets", "a.txt"), path.join(dir, "assets", "link"));
  } catch {
    return; // symlinks need a privilege on some Windows setups; the pure test above covers the rule
  }
  const result = validateArtifactEntries(listArtifact(dir));
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => p.includes("symlink")));
});

// ---- Supabase guard ---------------------------------------------------------------------------------------------------

test("only the isolated acceptance project is accepted, never the live one", () => {
  assert.equal(checkSupabaseUrl("https://nxossqhdfltcqdwvbewi.supabase.co").ok, true);
  assert.equal(checkSupabaseUrl("https://kkpkgjrweysgvhvkhzun.supabase.co").reason, "supabase-url-is-live");
  assert.equal(checkSupabaseUrl("http://nxossqhdfltcqdwvbewi.supabase.co").reason, "supabase-url-not-hosted");
  assert.equal(checkSupabaseUrl("https://example.com").reason, "supabase-url-not-hosted");
  assert.equal(checkSupabaseUrl("").reason, "supabase-url-invalid");
});

// ---- the workflows themselves (static safety properties) ------------------------------------------------------------

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const build = read(".github/workflows/preview-slot-build.yml");
const deploy = read(".github/workflows/preview-slot-deploy.yml");
const stripComments = (s) => s.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

test("the untrusted build workflow holds no secret, no environment and no write permission", () => {
  const body = stripComments(build);
  assert.match(body, /^\s*pull_request:/m);
  assert.doesNotMatch(body, /pull_request_target/);
  assert.doesNotMatch(body, /secrets\./);
  assert.doesNotMatch(body, /^\s*environment:/m);
  assert.doesNotMatch(body, /:\s*write\b/);
  assert.match(body, /contents:\s*read/);
  assert.match(body, /head\.repo\.full_name == github\.repository/, "forks are skipped");
  assert.match(body, /cancel-in-progress:\s*true/);
  assert.match(body, /ref:\s*\$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
});

test("the trusted deploy workflow never runs PR code and gives the token to one step only", () => {
  const body = stripComments(deploy);
  assert.match(body, /^\s*workflow_run:/m);
  assert.doesNotMatch(body, /pull_request_target/);
  assert.match(body, /workflows:\s*\["Preview slot build"\]/);
  assert.match(body, /vars\.PREVIEW_SLOTS_ENABLED == 'true'/, "off by default");
  assert.match(body, /environment:\s*cloudflare-preview-slots/, "approval gate");
  assert.match(body, /group:\s*preview-slot-\$\{\{ needs\.validate\.outputs\.slot \}\}/);
  assert.match(body, /cancel-in-progress:\s*false/);
  assert.match(body, /--ignore-scripts/);
  assert.match(body, /--frozen-lockfile/);
  assert.match(body, /--no-bundle/);
  assert.match(body, /run-id:\s*\$\{\{ needs\.validate\.outputs\.run_id \}\}/, "artifact of the exact originating run");
  // no checkout of a PR/branch ref, and no PR-controlled text near a shell
  assert.doesNotMatch(body, /ref:\s*\$\{\{/);
  for (const field of ["head_branch", "display_title", "head_commit", "pull_requests"]) assert.ok(!body.includes(field), field);
  assert.doesNotMatch(body, /run:[^\n]*\$\{\{ *github\.event\./);
  // the Cloudflare token appears exactly once, in the upload step
  assert.equal((body.match(/CLOUDFLARE_PREVIEW_SLOTS_TOKEN/g) ?? []).length, 1);
  const uploadStep = body.slice(body.indexOf("Upload the version"), body.indexOf("Smoke check the slot"));
  assert.match(uploadStep, /CLOUDFLARE_PREVIEW_SLOTS_TOKEN/);
  // the PR is re-read after the approval wait and before the upload
  assert.ok(body.indexOf("preview-slots.mjs recheck") < body.indexOf("Upload the version"));
  assert.ok(body.indexOf("preview-slots.mjs artifact") < body.indexOf("preview-slots.mjs recheck"));
  // only the report job may write, and it holds no Cloudflare credential
  const report = body.slice(body.indexOf("  report:"));
  assert.match(report, /pull-requests:\s*write/);
  assert.doesNotMatch(report, /CLOUDFLARE|environment:/);
  assert.equal((body.match(/:\s*write\b/g) ?? []).length, 1);
});

test("production workflow and configuration are not what this change touches", () => {
  const all = stripComments(`${build}\n${deploy}`);
  assert.doesNotMatch(all, /cloudflare-production/);
  assert.doesNotMatch(all, /--env production/);
  assert.doesNotMatch(all, /aladdin-frontend-production/);
});
