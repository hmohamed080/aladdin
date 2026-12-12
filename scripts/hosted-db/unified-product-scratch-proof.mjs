#!/usr/bin/env node
/**
 * Measurement for the prod-unified-product plan (docs/operations/UNIFIED_PRODUCT_PRODUCTION_PLAN_20261210.md). Runs on a throwaway CI runner
 * (.github/workflows/unified-product-apply-proof.yml). The local Supabase container must hold what Production holds today
 * (`supabase db reset --version 20261206120001 --no-seed`, 282 migrations). It snapshots the catalog, applies the remaining migrations the way
 * the release does (`supabase migration up`, in the container's own database, so pg_cron can be created), snapshots again, prints the MEASURED list
 * of changed objects and compares it with the list pinned in acceptance-gate.mjs. Never connects to a hosted database and needs no secret.
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { load, diff } from "./catalog-diff.mjs";
import { PLANS } from "./acceptance-gate.mjs";

const C = process.env.SCRATCH_CONTAINER || "supabase_db_aladdin";
const P = PLANS["prod-unified-product"];
const here = dirname(fileURLToPath(import.meta.url));
const fingerprint = readFileSync(join(here, "catalog-fingerprint.sql"), "utf8");

const must = (sql) => {
  const r = spawnSync("docker", ["exec", "-i", C, "psql", "-X", "-qAt", "-U", "supabase_admin", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], { input: sql, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
};
const state = () => must("select count(*) || '|' || max(version) from supabase_migrations.schema_migrations;");

const want = `${P.applied}|${P.latest}`;
if (state() !== want) throw new Error(`container ${C} is at ${state()}; it must be at ${want}`);
const before = load(must(fingerprint));
const up = spawnSync("pnpm", ["exec", "supabase", "migration", "up", "--local"], { cwd: resolve(here, "../.."), stdio: "inherit" });
if (up.status !== 0) throw new Error("supabase migration up failed");
const done = `${P.applied + P.pending.length}|${P.pending.at(-1)}`;
if (state() !== done) throw new Error(`after migration up the container is at ${state()}, expected ${done}`);
const after = load(must(fingerprint));

const touched = diff(before, after).touched;
const changed = [...new Set([...touched.keys()].map((k) => (k.includes("(") ? k.slice(0, k.indexOf("(")) : k)))].sort();
console.log(`measured changed objects (${changed.length}):`);
console.log(JSON.stringify(changed));
const problems = [...changed.filter((x) => !P.changed.includes(x)).map((x) => `measured but not in the plan: ${x}`), ...P.changed.filter((x) => !changed.includes(x)).map((x) => `in the plan but not measured: ${x}`)];
if (problems.length) {
  console.log(`FAIL the measured list differs from the pinned one (${problems.length})`);
  process.exit(1);
}
console.log("ok   the measured list equals the list pinned in acceptance-gate.mjs");
