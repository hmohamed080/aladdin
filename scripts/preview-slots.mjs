#!/usr/bin/env node
/**
 * PR preview slots: the TRUSTED validator used by `.github/workflows/preview-slot-deploy.yml`.
 *
 * Design (docs/operations/PREVIEW_SLOTS.md): an untrusted workflow builds a PR without secrets and uploads an artifact; a
 * trusted workflow (this file runs from `main`, never from the PR) decides whether that artifact may be uploaded to one of five
 * fixed preview slots. Everything here is FAIL CLOSED and dependency-free (Node built-ins only).
 *
 * Nothing the PR controls is trusted: the PR number, SHA and labels come from the GitHub API / the workflow_run event, never
 * from the artifact. Output values are limited to a fixed alphabet, so no PR text can reach a shell or $GITHUB_OUTPUT.
 *
 *   node scripts/preview-slots.mjs validate                 workflow_run event -> eligibility + slot (writes $GITHUB_OUTPUT)
 *   node scripts/preview-slots.mjs recheck                  re-reads the PR right before the upload (stale / label / owner)
 *   node scripts/preview-slots.mjs artifact <dir>           structural validation of the downloaded artifact
 *   node scripts/preview-slots.mjs supabase-url <url>       refuses anything but a hosted, non-live Supabase project
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SLOTS = Object.freeze([1, 2, 3, 4, 5]);
export const PREVIEW_WORKER = "aladdin-frontend-preview";
export const TRUSTED_BUILD_WORKFLOW_PATH = ".github/workflows/preview-slot-build.yml";
/** PRs touching these cannot use a slot: slots share ONE acceptance database, backend and OTP Worker (never auto-migrated). */
export const EXCLUDED_PREFIXES = Object.freeze(["supabase/", "backend/", "edge/"]);
/** GitHub's "list pull request files" API stops at 3000 files; a PR that large is refused rather than half-checked. */
export const MAX_CHANGED_FILES = 3000;
export const LIVE_SUPABASE_REF = "kkpkgjrweysgvhvkhzun";
export const MAX_ARTIFACT_BYTES = 60 * 1024 * 1024;
export const MAX_ARTIFACT_FILES = 20000;

const SLOT_LABEL = /^preview-slot-([1-5])$/;
const SHA = /^[0-9a-f]{40}$/;
const SUBDOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const SAFE_OUTPUT = /^[A-Za-z0-9._:/-]*$/;

const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (reason, extra = {}) => ({ ok: false, reason, ...extra });

/** The names of a label list that may hold strings or `{ name }` objects. */
export function labelNames(labels) {
  if (!Array.isArray(labels)) return [];
  return labels.map((l) => (typeof l === "string" ? l : l?.name)).filter((n) => typeof n === "string");
}

/**
 * Exactly ONE `preview-slot-N` (N = 1..5). Any other `preview-slot*` label, an unknown number, a different case, or two slot
 * labels refuses the PR: a PR owns exactly one slot or none.
 */
export function slotFromLabels(labels) {
  const mine = labelNames(labels).filter((n) => n.toLowerCase().startsWith("preview-slot"));
  if (mine.length === 0) return fail("no-slot-label");
  if (mine.some((n) => !SLOT_LABEL.test(n))) return fail("invalid-slot-label");
  const distinct = [...new Set(mine)];
  if (distinct.length > 1) return fail("multiple-slot-labels");
  return ok({ slot: Number(SLOT_LABEL.exec(distinct[0])[1]) });
}

/** The open PRs that carry the slot label must be exactly this PR (never two PRs on one slot). */
export function checkSlotHolders(holders, prNumber) {
  if (!Array.isArray(holders) || !Number.isInteger(prNumber)) return fail("bad-holders");
  if (!holders.includes(prNumber)) return fail("label-not-found-on-pr");
  const others = holders.filter((n) => n !== prNumber);
  return others.length ? fail("slot-held-by-other-pr", { others }) : ok();
}

/** Files (and the old name of a renamed file) under an excluded prefix refuse the PR; a truncated list is refused. */
export function checkExcludedPaths(files) {
  if (!Array.isArray(files)) return fail("files-unreadable");
  if (files.length >= MAX_CHANGED_FILES) return fail("too-many-files");
  const norm = (p) => String(p ?? "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "").toLowerCase();
  const hits = [];
  for (const f of files) {
    for (const name of [f?.filename, f?.previous_filename]) {
      if (name === undefined || name === null) continue;
      const p = norm(name);
      if (EXCLUDED_PREFIXES.some((prefix) => p.startsWith(prefix))) hits.push(areaOf(p));
    }
  }
  return hits.length ? fail("excluded-paths", { areas: [...new Set(hits)].sort() }) : ok();
}
const areaOf = (p) => EXCLUDED_PREFIXES.find((x) => p.startsWith(x)).replace(/\/$/, "");

/** The workflow_run event: only a successful, same-repository, pull_request run of the trusted build workflow, for ONE PR. */
export function checkRun(run, repo) {
  if (!run || typeof run !== "object") return fail("no-run");
  if (run.conclusion !== "success") return fail("build-not-successful");
  if (run.event !== "pull_request") return fail("not-a-pull-request-run");
  if (run.path !== TRUSTED_BUILD_WORKFLOW_PATH) return fail("untrusted-workflow");
  if (run.repository?.full_name !== repo || run.head_repository?.full_name !== repo) return fail("fork-or-foreign-repository");
  if (!SHA.test(String(run.head_sha))) return fail("bad-sha");
  if (!Number.isInteger(run.id)) return fail("bad-run-id");
  const prs = Array.isArray(run.pull_requests) ? run.pull_requests : [];
  if (prs.length !== 1 || !Number.isInteger(prs[0]?.number) || prs[0].number < 1) return fail("not-exactly-one-pr");
  return ok({ pr: prs[0].number, sha: run.head_sha });
}

/** The live PR against the run: still open, same repo, targets main, and its head is STILL the commit that was built. */
export function checkPullRequest(pr, { repo, expectedPr, expectedSha }) {
  if (!pr || typeof pr !== "object") return fail("pr-unreadable");
  if (pr.number !== expectedPr) return fail("pr-number-mismatch");
  if (pr.state !== "open" || pr.merged === true) return fail("pr-not-open");
  if (pr.base?.ref !== "main" || pr.base?.repo?.full_name !== repo) return fail("pr-not-targeting-main");
  if (pr.head?.repo?.full_name !== repo) return fail("pr-from-fork");
  if (pr.head?.sha !== expectedSha) return fail("stale-sha");
  return ok();
}

export function validSubdomain(s) {
  return typeof s === "string" && SUBDOMAIN.test(s);
}

/** Exact alias, tag, message, hostname and per-version variables for a slot. All inputs are re-validated. */
export function planUpload({ slot, pr, sha, subdomain, worker = PREVIEW_WORKER }) {
  if (!SLOTS.includes(slot)) throw new Error("invalid slot");
  if (!Number.isInteger(pr) || pr < 1) throw new Error("invalid pull request number");
  if (!SHA.test(String(sha))) throw new Error("invalid sha");
  if (!validSubdomain(subdomain)) throw new Error("invalid workers.dev subdomain");
  const alias = `slot-${slot}`;
  if (`${alias}-${worker}`.length > 63) throw new Error("alias plus worker name exceeds one DNS label");
  const host = `${alias}-${worker}.${subdomain}.workers.dev`;
  return {
    alias,
    tag: `pr-${pr}`,
    message: `${alias} pr-${pr} ${sha.slice(0, 12)}`,
    host,
    origin: `https://${host}`,
    // One EXACT hostname each; nothing is widened, and the app's own hostname check stays as strict as on the main preview.
    vars: { APP_PUBLIC_ORIGIN: `https://${host}`, TURNSTILE_ALLOWED_HOSTNAMES: host },
  };
}

/** The group two uploads to the same slot must share, so they queue instead of racing for the alias. */
export const concurrencyGroup = (slot) => {
  if (!SLOTS.includes(slot)) throw new Error("invalid slot");
  return `preview-slot-${slot}`;
};

/** A hosted, non-live Supabase project only (the preview must never see the live project). */
export function checkSupabaseUrl(value) {
  let u;
  try {
    u = new URL(String(value));
  } catch {
    return fail("supabase-url-invalid");
  }
  if (u.protocol !== "https:" || !/^[a-z0-9]{20}\.supabase\.co$/.test(u.hostname)) return fail("supabase-url-not-hosted");
  if (u.hostname.startsWith(LIVE_SUPABASE_REF)) return fail("supabase-url-is-live");
  return ok();
}

const DENIED_SEGMENT = /^(\.git|\.github|node_modules|\.env(\..*)?|\.dev\.vars)$/i;
const WORKER_EXT = /\.(m?js|wasm|map|json)$/i;

/**
 * Structural validation of the artifact the UNTRUSTED build produced: only `worker/` and `assets/`, regular files and
 * directories only (no symlink, hard link or device), no traversal, no secret-looking files, bounded size and count, and the
 * bundled entry `worker/worker.js` present. The content is still untrusted code; this only keeps it from being something else.
 */
export function validateArtifactEntries(entries, { maxBytes = MAX_ARTIFACT_BYTES, maxFiles = MAX_ARTIFACT_FILES } = {}) {
  const problems = [];
  let bytes = 0;
  let files = 0;
  let hasEntry = false;
  for (const e of entries) {
    const rel = String(e.path).replace(/\\/g, "/");
    const parts = rel.split("/");
    if (rel.startsWith("/") || /^[A-Za-z]:/.test(rel) || parts.some((s) => s === ".." || s === "." || s === "")) problems.push(`unsafe path: ${rel}`);
    if (!["worker", "assets"].includes(parts[0])) problems.push(`unexpected top-level entry: ${rel}`);
    if (parts.some((s) => DENIED_SEGMENT.test(s))) problems.push(`forbidden name: ${rel}`);
    if (e.type === "dir") continue;
    if (e.type !== "file") {
      problems.push(`not a regular file (${e.type}): ${rel}`);
      continue;
    }
    if ((e.nlink ?? 1) > 1) problems.push(`hard link: ${rel}`);
    if (parts[0] === "worker" && !WORKER_EXT.test(rel)) problems.push(`unexpected file type in worker/: ${rel}`);
    files += 1;
    bytes += Number(e.size) || 0;
    if (rel === "worker/worker.js") hasEntry = true;
  }
  if (!hasEntry) problems.push("worker/worker.js is missing");
  if (files > maxFiles) problems.push(`too many files (${files} > ${maxFiles})`);
  if (bytes > maxBytes) problems.push(`artifact too large (${bytes} > ${maxBytes} bytes)`);
  return problems.length ? fail("artifact-invalid", { problems }) : ok({ files, bytes });
}

/** Walks a directory with lstat (never following links) into the entry list `validateArtifactEntries` expects. */
export function listArtifact(root) {
  const out = [];
  const walk = (dir, rel) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const r = rel ? `${rel}/${name}` : name;
      const st = fs.lstatSync(full);
      if (st.isDirectory()) {
        out.push({ path: r, type: "dir" });
        walk(full, r);
      } else if (st.isFile()) out.push({ path: r, type: "file", size: st.size, nlink: st.nlink });
      else out.push({ path: r, type: st.isSymbolicLink() ? "symlink" : "other" });
    }
  };
  walk(root, "");
  return out;
}

/** Minimal GitHub REST client (read-only, paginated, injectable fetch for tests). */
export function createGithub({ token, repo, fetchImpl = fetch, base = "https://api.github.com" }) {
  const get = async (route) => {
    const res = await fetchImpl(`${base}/repos/${repo}${route}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!res.ok) throw new Error(`GitHub API ${route.split("?")[0]} answered HTTP ${res.status}`);
    return res.json();
  };
  const paginate = async (route, { maxPages = 40 } = {}) => {
    const all = [];
    for (let page = 1; page <= maxPages; page += 1) {
      const sep = route.includes("?") ? "&" : "?";
      const items = await get(`${route}${sep}per_page=100&page=${page}`);
      if (!Array.isArray(items)) throw new Error("GitHub API returned a non-list page");
      all.push(...items);
      if (items.length < 100) return all;
    }
    throw new Error(`GitHub API ${route.split("?")[0]} has more than ${maxPages} pages`);
  };
  return { get, paginate };
}

/** Open PRs (not plain issues) that currently carry `preview-slot-N`. */
export async function slotHolders(gh, slot) {
  const items = await gh.paginate(`/issues?state=open&labels=preview-slot-${slot}`);
  return items.filter((i) => i.pull_request).map((i) => i.number);
}

/** Everything that must hold for one PR on one commit; used by `validate` and again by `recheck`. */
export async function evaluatePullRequest(gh, { repo, pr, sha }) {
  const live = await gh.get(`/pulls/${pr}`);
  const state = checkPullRequest(live, { repo, expectedPr: pr, expectedSha: sha });
  if (!state.ok) return state;
  const slot = slotFromLabels(live.labels);
  if (!slot.ok) return slot;
  const owner = checkSlotHolders(await slotHolders(gh, slot.slot), pr);
  if (!owner.ok) return owner;
  const paths = checkExcludedPaths(await gh.paginate(`/pulls/${pr}/files`, { maxPages: 31 }));
  if (!paths.ok) return paths;
  return ok({ slot: slot.slot });
}

function writeOutputs(values) {
  const lines = [];
  for (const [k, v] of Object.entries(values)) {
    const text = String(v);
    if (!SAFE_OUTPUT.test(text)) throw new Error(`refusing to write an unsafe value for ${k}`);
    lines.push(`${k}=${text}`);
  }
  const body = `${lines.join("\n")}\n`;
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, body);
  else process.stdout.write(body);
}

const need = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

export async function main(argv = process.argv.slice(2)) {
  const [command, arg] = argv;
  if (command === "validate") {
    const repo = need("GITHUB_REPOSITORY");
    const event = JSON.parse(fs.readFileSync(need("GITHUB_EVENT_PATH"), "utf8"));
    const run = checkRun(event.workflow_run, repo);
    if (!run.ok) {
      writeOutputs({ eligible: "false", reason: run.reason });
      return 0;
    }
    const gh = createGithub({ token: need("GH_TOKEN"), repo });
    const result = await evaluatePullRequest(gh, { repo, pr: run.pr, sha: run.sha });
    if (!result.ok) {
      writeOutputs({ eligible: "false", reason: result.reason, pr: run.pr, sha: run.sha, ...(result.areas ? { areas: result.areas.join(",") } : {}), ...(result.others ? { others: result.others.join(",") } : {}) });
      return 0;
    }
    const plan = planUpload({ slot: result.slot, pr: run.pr, sha: run.sha, subdomain: need("WORKERS_SUBDOMAIN") });
    writeOutputs({ eligible: "true", reason: "ok", pr: run.pr, sha: run.sha, slot: result.slot, host: plan.host, run_id: event.workflow_run.id });
    return 0;
  }
  if (command === "recheck") {
    const repo = need("GITHUB_REPOSITORY");
    const gh = createGithub({ token: need("GH_TOKEN"), repo });
    const pr = Number(need("PR"));
    const result = await evaluatePullRequest(gh, { repo, pr, sha: need("SHA") });
    if (!result.ok || String(result.slot) !== need("SLOT")) {
      console.error(`recheck refused: ${result.ok ? "slot-changed" : result.reason}`);
      return 1;
    }
    console.log("recheck ok");
    return 0;
  }
  if (command === "artifact") {
    if (!arg) throw new Error("artifact needs a directory");
    const result = validateArtifactEntries(listArtifact(arg));
    if (!result.ok) {
      for (const p of result.problems) console.error(`artifact: ${p}`);
      return 1;
    }
    console.log(`artifact ok: ${result.files} files, ${result.bytes} bytes`);
    return 0;
  }
  if (command === "supabase-url") {
    const result = checkSupabaseUrl(arg);
    if (!result.ok) console.error(`supabase-url refused: ${result.reason}`);
    return result.ok ? 0 : 1;
  }
  console.error("usage: preview-slots.mjs validate | recheck | artifact <dir> | supabase-url <url>");
  return 2;
}

if (process.argv[1] && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])) {
  main().then((code) => process.exit(code), (error) => {
    console.error(`preview-slots: ${error.message}`);
    process.exit(1);
  });
}
