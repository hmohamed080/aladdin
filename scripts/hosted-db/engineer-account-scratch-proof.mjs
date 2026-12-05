#!/usr/bin/env node
/**
 * Measurement and forward-fix rehearsal for the Engineer Acceptance plan (docs/operations/ENGINEER_ACCEPTANCE_PLAN_20261205.md).
 * Runs on a throwaway CI runner (.github/workflows/engineer-apply-proof.yml). Touches ONLY throwaway databases (eng_base, eng_run) that
 * it creates inside the local Supabase container from a pg_dump of that container's own database, and drops again at the end. The
 * container must hold exactly what Acceptance has (`supabase db reset --version 20261205090001 --no-seed`). Never connects to a hosted
 * database and needs no secret.
 * (1) snapshots the catalog and function ACLs, (2) applies the eight Engineer migrations, one transaction each, (3) prints the measured
 * list of changed objects, (4) runs the two forward-fix files and checks that they give back the registration gate and the profile
 * completion function exactly, (5) prints everything else the forward-fixes leave behind.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { load, diff } from "./catalog-diff.mjs";

const C = process.env.SCRATCH_CONTAINER || "supabase_db_aladdin";
const BASE = "eng_base", RUN = "eng_run";
const APPLIED = 272, LATEST = "20261205090001";
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const dir = join(repo, "supabase/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql") && f.startsWith("2026120515000")).sort();
const fingerprint = readFileSync(join(here, "catalog-fingerprint.sql"), "utf8");
const fixes = ["engineer-registration-gate", "engineer-completion"].map((n) => readFileSync(join(here, `forward-fix/${n}-restore-previous.sql`), "utf8"));

const docker = (args, input) => spawnSync("docker", args, { input, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const must = (db, sql) => {
  const r = docker(["exec", "-i", C, "psql", "-X", "-qAt", "-U", "supabase_admin", "-d", db, "-v", "ON_ERROR_STOP=1"], sql);
  if (r.status !== 0) throw new Error(`${db}: ${r.stderr}`);
  return r.stdout.trim();
};

function snapshot(db) {
  const functions = JSON.parse(must(db, "select coalesce(jsonb_object_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', md5(pg_get_functiondef(p.oid)) || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), 'default') || '|' || coalesce(obj_description(p.oid, 'pg_proc'), '')), '{}') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'app') and p.prokind = 'f';"));
  return { catalog: load(must(db, fingerprint)), functions };
}
const names = (touched) => [...new Set([...touched.keys()].map((k) => (k.includes("(") ? k.slice(0, k.indexOf("(")) : k)))].sort();

let ok = true;
const report = (name, problems) => { if (problems.length) ok = false; console.log(`${problems.length ? "FAIL" : "ok  "} ${name}${problems.length ? `\n     ${problems.join("\n     ")}` : ""}`); };
try {
  const have = must("postgres", "select count(*) || '|' || max(version) from supabase_migrations.schema_migrations;");
  if (have !== `${APPLIED}|${LATEST}`) throw new Error(`container ${C} is at ${have}; it must be at ${APPLIED}|${LATEST}`);
  if (files.length !== 8) throw new Error(`expected 8 Engineer migrations, found ${files.length}`);
  must("postgres", `drop database if exists ${BASE};`);
  must("postgres", `create database ${BASE} template template0;`);
  const dump = docker(["exec", C, "sh", "-c", `pg_dump -U supabase_admin -Fc postgres > /tmp/eng.dump && pg_restore -U supabase_admin -d ${BASE} /tmp/eng.dump 2>&1 | grep -E '^pg_restore: error' | head -5; true`]);
  if (dump.status !== 0 || dump.stdout.trim()) throw new Error(`dump/restore failed: ${dump.stdout}${dump.stderr}`);
  const pre = snapshot(BASE);

  must("postgres", `drop database if exists ${RUN};`);
  must("postgres", `create database ${RUN} template ${BASE};`);
  for (const f of files) must(RUN, `begin;\n${readFileSync(join(dir, f), "utf8")}\ncommit;\n`);
  const changed = names(diff(pre.catalog, snapshot(RUN).catalog).touched);
  console.log(`measured changed objects (${changed.length}): ${JSON.stringify(changed)}`);
  report("the eight migrations apply on top of the Acceptance state", changed.length ? [] : ["nothing changed"]);

  for (const fix of fixes) must(RUN, fix);
  const after = snapshot(RUN);
  const restored = ["app.coming_soon_account_types()", "app.profile_completion(p_user_id uuid)"];
  report("forward-fixes give back the registration gate and profile completion exactly (body, grants, comment)",
    restored.filter((f) => !pre.functions[f] || pre.functions[f] !== after.functions[f]).map((f) => `${f}: ${pre.functions[f]} -> ${after.functions[f]}`));
  report("the Engineer completion wrapper and its renamed original are gone",
    Object.keys(after.functions).filter((f) => f.startsWith("app.profile_completion_before_engineer_steps(")));

  const left = names(diff(pre.catalog, after.catalog).touched);
  const replaced = Object.keys(pre.functions).filter((f) => pre.functions[f] !== after.functions[f]).sort();
  console.log(`left in place after the forward-fixes (${left.length}): ${JSON.stringify(left)}`);
  console.log(`existing functions still differing after the forward-fixes (${replaced.length}): ${JSON.stringify(replaced)}`);
  mkdirSync(join(repo, "logs"), { recursive: true });
  writeFileSync(join(repo, "logs/engineer-apply-proof.json"), JSON.stringify({ changed, left, replaced }, null, 2));
} finally {
  for (const db of [RUN, BASE]) docker(["exec", C, "psql", "-X", "-q", "-U", "supabase_admin", "-d", "postgres", "-c", `drop database if exists ${db};`]);
}
console.log(ok ? "engineer-account scratch proof: OK" : "engineer-account scratch proof: FAILED");
process.exit(ok ? 0 : 1);
