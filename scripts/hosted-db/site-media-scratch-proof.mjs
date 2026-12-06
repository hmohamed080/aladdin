#!/usr/bin/env node
/**
 * Measurement and forward-fix rehearsal for the site-media Acceptance plan and the prod-site-content-media Production plan
 * (docs/operations/SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md). Runs on a throwaway CI runner (.github/workflows/site-media-apply-proof.yml). Touches ONLY
 * a throwaway database (sm_base, sm_run) that it creates inside the local Supabase container from a pg_dump of that container's own database, and drops again
 * at the end. The container must hold what Production holds today (`supabase db reset --version 20261205090001 --no-seed`, 272 migrations). Never connects to a
 * hosted database and needs no secret.
 * (1) applies the eight Engineer migrations (the contracts of this plan are cumulative: both plans start after them), (2) snapshots the catalog = the state the
 * Production plan starts from, (3) applies 20261206090001 and snapshots = the state the Acceptance plan starts from, (4) applies 20261206120001, (5) prints the
 * MEASURED list of changed objects for each plan and compares it with the lists pinned in acceptance-gate.mjs, (6) rehearses the forward-fix: it must refuse
 * while public.site_media holds a row, and afterwards give the 20261206090001 catalog back exactly (bodies, grants, comments).
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { load, diff } from "./catalog-diff.mjs";
import { PLANS } from "./acceptance-gate.mjs";

const C = process.env.SCRATCH_CONTAINER || "supabase_db_aladdin";
const BASE = "sm_base", RUN = "sm_run";
const APPLIED = 272, LATEST = "20261205090001";
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const dir = join(repo, "supabase/migrations");
const all = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const engineer = all.filter((f) => f.startsWith("2026120515000"));
const content = all.filter((f) => f.startsWith("20261206090001_"));
const media = all.filter((f) => f.startsWith("20261206120001_"));
const fingerprint = readFileSync(join(here, "catalog-fingerprint.sql"), "utf8");
const fix = readFileSync(join(here, "forward-fix/site-media-remove.sql"), "utf8");

const docker = (args, input) => spawnSync("docker", args, { input, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const run = (db, sql) => docker(["exec", "-i", C, "psql", "-X", "-qAt", "-U", "supabase_admin", "-d", db, "-v", "ON_ERROR_STOP=1"], sql);
const must = (db, sql) => {
  const r = run(db, sql);
  if (r.status !== 0) throw new Error(`${db}: ${r.stderr}`);
  return r.stdout.trim();
};

function snapshot(db) {
  const functions = JSON.parse(must(db, "select coalesce(jsonb_object_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', md5(pg_get_functiondef(p.oid)) || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), 'default') || '|' || coalesce(obj_description(p.oid, 'pg_proc'), '')), '{}') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'app') and p.prokind = 'f';"));
  return { catalog: load(must(db, fingerprint)), functions };
}
const names = (touched) => [...new Set([...touched.keys()].map((k) => (k.includes("(") ? k.slice(0, k.indexOf("(")) : k)))].sort();
const apply = (files) => { for (const f of files) must(RUN, `begin;\n${readFileSync(join(dir, f), "utf8")}\ncommit;\n`); };

let ok = true;
const report = (name, problems) => { if (problems.length) ok = false; console.log(`${problems.length ? "FAIL" : "ok  "} ${name}${problems.length ? `\n     ${problems.join("\n     ")}` : ""}`); };
const sameList = (got, want) => [...got.filter((x) => !want.includes(x)).map((x) => `measured but not in the plan: ${x}`), ...want.filter((x) => !got.includes(x)).map((x) => `in the plan but not measured: ${x}`)];
const out = {};
try {
  const have = must("postgres", "select count(*) || '|' || max(version) from supabase_migrations.schema_migrations;");
  if (have !== `${APPLIED}|${LATEST}`) throw new Error(`container ${C} is at ${have}; it must be at ${APPLIED}|${LATEST}`);
  if (engineer.length !== 8 || content.length !== 1 || media.length !== 1) throw new Error(`expected 8 Engineer + 1 site content + 1 site media migrations, found ${engineer.length}+${content.length}+${media.length}`);
  must("postgres", `drop database if exists ${BASE};`);
  must("postgres", `create database ${BASE} template template0;`);
  const dump = docker(["exec", C, "sh", "-c", `pg_dump -U supabase_admin -Fc postgres > /tmp/sm.dump && pg_restore -U supabase_admin -d ${BASE} /tmp/sm.dump 2>&1 | grep -E '^pg_restore: error' | head -5; true`]);
  if (dump.status !== 0 || dump.stdout.trim()) throw new Error(`dump/restore failed: ${dump.stdout}${dump.stderr}`);
  must("postgres", `drop database if exists ${RUN};`);
  must("postgres", `create database ${RUN} template ${BASE};`);

  apply(engineer);
  const production = snapshot(RUN); // Production's state when the plan starts: 272 + the eight Engineer migrations
  apply(content);
  const acceptance = snapshot(RUN); // Acceptance's state when the plan starts: Engineer + site content
  apply(media);
  const after = snapshot(RUN);

  const changedAcceptance = names(diff(acceptance.catalog, after.catalog).touched);
  const changedProduction = names(diff(production.catalog, after.catalog).touched);
  console.log(`measured changed objects, plan site-media (${changedAcceptance.length}): ${JSON.stringify(changedAcceptance)}`);
  console.log(`measured changed objects, plan prod-site-content-media (${changedProduction.length}): ${JSON.stringify(changedProduction)}`);
  out.changedAcceptance = changedAcceptance;
  out.changedProduction = changedProduction;
  report("site-media: the measured list equals the list pinned in acceptance-gate.mjs", sameList(changedAcceptance, PLANS["site-media"].changed));
  report("prod-site-content-media: the measured list equals the list pinned in acceptance-gate.mjs", sameList(changedProduction, PLANS["prod-site-content-media"].changed));

  // forward-fix: refuses while a picture row exists, then gives the 20261206090001 catalog back exactly
  const id = "11111111-1111-4111-8111-111111111111";
  must(RUN, `insert into public.site_media (id, storage_key, content_type, uploaded_by) values ('${id}', 'site/shared/${id}/original.png', 'image/png', '${id}');`);
  const refused = run(RUN, fix);
  report("the forward-fix refuses while public.site_media holds a row", refused.status !== 0 && /holds 1 row/.test(refused.stderr) ? [] : [`status ${refused.status}: ${refused.stderr}`]);
  const unchanged = snapshot(RUN);
  report("a refused forward-fix changed nothing", names(diff(after.catalog, unchanged.catalog).touched));
  must(RUN, `delete from public.site_media where id = '${id}';`);
  must(RUN, fix);
  must(RUN, fix); // idempotent: a second run on the restored state still passes
  const restored = snapshot(RUN);
  report("the forward-fix gives the 20261206090001 catalog back exactly", names(diff(acceptance.catalog, restored.catalog).touched));
  const keys = [...new Set([...Object.keys(acceptance.functions), ...Object.keys(restored.functions)])].sort();
  report("every function is back to its 20261206090001 body, grants and comment (md5 of the definition, ACL, comment)",
    keys.filter((k) => acceptance.functions[k] !== restored.functions[k]).map((k) => `${k}: ${acceptance.functions[k]} -> ${restored.functions[k]}`));
  out.functionsDifferingAfterFix = keys.filter((k) => acceptance.functions[k] !== restored.functions[k]);
  mkdirSync(join(repo, "logs"), { recursive: true });
  writeFileSync(join(repo, "logs/site-media-apply-proof.json"), JSON.stringify(out, null, 2));
} finally {
  for (const db of [RUN, BASE]) docker(["exec", C, "psql", "-X", "-q", "-U", "supabase_admin", "-d", "postgres", "-c", `drop database if exists ${db};`]);
}
console.log(ok ? "site-media scratch proof: OK" : "site-media scratch proof: FAILED");
process.exit(ok ? 0 : 1);
