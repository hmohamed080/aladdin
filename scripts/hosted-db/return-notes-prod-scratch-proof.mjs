#!/usr/bin/env node
/**
 * Scratch proof for the Production plan `prod-return-notes` (269 -> 271). Touches ONLY throwaway databases (prn_base, prn_run) that it creates inside a
 * local Supabase container (SCRATCH_CONTAINER) from a pg_dump of that container's own database, and drops again at the end. The container's own database is never
 * written; it must hold exactly the migrations Production has (`supabase db reset --version 20261129130001 --no-seed`). It never connects to a
 * hosted database and needs no secret. Like `supabase db push`, both pending files run in ONE session, each in its own transaction and recorded in the migration history.
 *   SCRATCH_CONTAINER=<db container> node scripts/hosted-db/return-notes-prod-scratch-proof.mjs
 * (1) snapshots the catalog (catalog-fingerprint.sql), every row and every function ACL, and judges both "pre" smokes, (2) applies the 2 pending migrations,
 * (3) checks the catalog diff is exactly PLANS["prod-return-notes"].changed and both "post" smokes pass, (4) runs the pinned forward-fixes in the plan's undo
 * order, as two runs and as ONE recorded recovery migration, and compares everything with the pre-state, (5) repeats it from the partly applied state,
 * (6) undoes one half and checks the other half stays, (7) checks the refusals, including why the plan pins its own copy of the exchange fix and why two
 * separate recovery migrations do not work.
 */
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PLANS, FORWARD_FIX } from "./acceptance-gate.mjs";
import { load, diff, checkExpected } from "./catalog-diff.mjs";
import * as exchange from "./marketplace-exchange-notice-smoke.mjs";
import * as returns from "./marketplace-return-notes-smoke.mjs";

const C = process.env.SCRATCH_CONTAINER;
if (!C) { console.error("set SCRATCH_CONTAINER to the local Supabase database container that is at the Production history"); process.exit(2); }
const BASE = "prn_base", RUN = "prn_run", NAME = "prod-return-notes";
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const P = PLANS[NAME];
const dir = join(repo, "supabase/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().filter((f) => P.pending.includes(f.slice(0, 14)));
const read = (f) => readFileSync(join(here, f), "utf8");
const fingerprint = read("catalog-fingerprint.sql");
const sqlOf = (name) => read(FORWARD_FIX[name].file);
const fixes = P.fixes.map((name) => ({ name, sql: sqlOf(name) })); // the plan's undo order
const [returnsFix, exchangeFix] = fixes;

const docker = (args, input) => spawnSync("docker", args, { input, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const psql = (db, sql) => {
  const r = docker(["exec", "-i", C, "psql", "-X", "-qAt", "-U", "supabase_admin", "-d", db, "-v", "ON_ERROR_STOP=1"], sql);
  return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr };
};
const must = (db, sql) => { const r = psql(db, sql); if (!r.ok) throw new Error(`${db}: ${r.err}`); return r.out; };
const recordSql = (v) => `insert into supabase_migrations.schema_migrations (version) values ('${v}');`;
const apply = (db, list) => must(db, list.map((f) => `begin;\n${readFileSync(join(dir, f), "utf8")}\n;\n${recordSql(f.slice(0, 14))}\ncommit;\n`).join("\n"));
const clone = (from, to) => { must("postgres", `drop database if exists ${to};`); must("postgres", `create database ${to} template ${from};`); };
const applied = (k = files.length) => { clone(BASE, RUN); apply(RUN, files.slice(0, k)); };
/** Runs them one by one and stops at the first refusal or error, like an operator would. */
function undo(db, list) {
  for (const f of list) { const r = psql(db, f.sql); if (!r.ok) return { ok: false, at: f.name, err: r.err }; }
  return { ok: true };
}

/** The return notes migration inserts its ready messages with a random id and the time of the insert, so two separate runs of it never match on those two. */
const SEEDED = { "public.marketplace_seller_message_presets": " - 'id' - 'created_at'" };
/** Everything the forward-fixes must give back. `loose` ignores those two columns, only to compare two separate runs of the migration. */
function snapshot(db, loose = false) {
  const tables = must(db, "select n.nspname || '.' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'app', 'storage') and c.relkind = 'r' order by 1;").split("\n");
  const row = (t) => `(to_jsonb(x) - 'updated_at'${loose ? SEEDED[t] ?? "" : ""})::text`;
  const rows = Object.fromEntries(must(db, tables.map((t) =>
    `select '${t}|' || count(*) || '|' || coalesce(md5(string_agg(${row(t)}, ',' order by ${row(t)})), '') from ${t} x;`).join("\n"))
    .split("\n").map((l) => { const [t, ...v] = l.split("|"); return [t, v.join("|")]; }));
  const acl = JSON.parse(must(db, "select coalesce(jsonb_object_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), 'default') || '/' || coalesce(obj_description(p.oid, 'pg_proc'), '')), '{}') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'app');"));
  return { catalog: load(must(db, fingerprint)), rows, acl };
}
function compare(pre, now) {
  const p = diff(pre.catalog, now.catalog).lines;
  for (const t of new Set([...Object.keys(pre.rows), ...Object.keys(now.rows)])) if (pre.rows[t] !== now.rows[t]) p.push(`rows differ: ${t} ${pre.rows[t]} -> ${now.rows[t]}`);
  for (const f of new Set([...Object.keys(pre.acl), ...Object.keys(now.acl)])) if (pre.acl[f] !== now.acl[f]) p.push(`grants or comment differ: ${f} ${pre.acl[f]} -> ${now.acl[f]}`);
  return p;
}
const smokes = [["marketplace-exchange-notice", exchange], ["marketplace-return-notes", returns]];
function smoke(phase, db) {
  return smokes.flatMap(([file, s]) => {
    const r = s.judgeFacts(phase, s.parseFacts(must(db, read(`${file}-smoke.sql`))), NAME);
    return r.ok ? [] : r.lines.filter((l) => l.startsWith("FAIL")).map((l) => `${file}: ${l}`);
  });
}

let ok = true;
const report = (name, problems) => { if (problems.length) ok = false; console.log(`${problems.length ? "FAIL" : "ok  "} ${name}${problems.length ? `\n     ${problems.slice(0, 40).join("\n     ")}` : ""}`); };
const gives = (name, result, expected) => report(name, result.ok ? compare(expected, snapshot(RUN)) : [`${result.at ?? "psql"}: ${result.err}`]);
/** The fix must refuse with its own message and leave the database exactly as it found it. */
function refuses(name, sql) {
  const before = snapshot(RUN);
  const r = psql(RUN, sql);
  report(name, r.ok || !r.err.includes("forward-fix refused") ? [r.ok ? "it ran" : r.err] : compare(before, snapshot(RUN)));
}
try {
  const have = must("postgres", "select count(*) || '|' || max(version) from supabase_migrations.schema_migrations;");
  if (have !== `${P.applied}|${P.latest}`) throw new Error(`container ${C} is at ${have}; it must be at ${P.applied}|${P.latest}`);
  if (files.length !== P.pending.length) throw new Error("a pending migration file is missing from this checkout");
  must("postgres", `drop database if exists ${BASE};`);
  must("postgres", `create database ${BASE} template template0;`);
  const dump = docker(["exec", C, "sh", "-c", `pg_dump -U supabase_admin -Fc postgres > /tmp/prn.dump && pg_restore -U supabase_admin -d ${BASE} /tmp/prn.dump 2>&1 | grep -E '^pg_restore: error' | head -5; true`]);
  if (dump.status !== 0 || dump.stdout.trim()) throw new Error(`dump/restore failed: ${dump.stdout}${dump.stderr}`);
  const pre = snapshot(BASE);
  report("pre smokes (marketplace-exchange-notice, marketplace-return-notes)", smoke("pre", BASE));

  applied();
  const { touched } = diff(pre.catalog, load(must(RUN, fingerprint)));
  report(`pre -> post (${files.length} files, one session): ${touched.size} objects, exactly the plan's list`, checkExpected(touched, P.changed));
  report("post smokes", smoke("post", RUN));
  gives(`forward-fixes ${P.fixes.join(" then ")} give back the pre-state`, undo(RUN, fixes), pre);
  gives("running both a second time changes nothing", undo(RUN, fixes), pre);

  applied();
  const together = psql(RUN, `${returnsFix.sql}\n${exchangeFix.sql}\n${recordSql("20991231000000")}\n`);
  gives("both files as ONE recorded recovery migration give back the pre-state", together, pre);

  applied(1);
  gives("after a push that stopped at the first migration: the exchange fix alone gives back the pre-state", undo(RUN, [exchangeFix]), pre);
  applied(1);
  gives("after a push that stopped at the first migration: running both also gives back the pre-state", undo(RUN, fixes), pre);

  applied(1);
  const exchangeOnly = snapshot(RUN);
  applied();
  gives("undoing only the return notes leaves exactly the state after the exchange migration", undo(RUN, [returnsFix]), exchangeOnly);
  clone(BASE, RUN); apply(RUN, files.slice(1));
  const returnsOnly = snapshot(RUN, true);
  applied();
  const undone = undo(RUN, [exchangeFix]);
  report("undoing only the exchange notice leaves the state with the return notes alone (ready message ids and insert times aside)",
    undone.ok ? compare(returnsOnly, snapshot(RUN, true)) : [`${undone.at}: ${undone.err}`]);

  applied();
  refuses("the exchange fix pinned for Acceptance refuses after the combined push (the reason for the plan's own copy)", sqlOf("marketplace-exchange-notice"));
  must(RUN, returnsFix.sql); must(RUN, recordSql("20991231000000"));
  refuses("recorded as a recovery migration of its own, the return notes removal makes the exchange fix refuse (undo both in ONE migration)", exchangeFix.sql);

  applied(); must(RUN, recordSql("20991231000000"));
  refuses("after a later migration, the return notes fix refuses and changes nothing", returnsFix.sql);
  refuses("after a later migration, the exchange fix refuses and changes nothing", exchangeFix.sql);

  const replica = "set session_replication_role = replica; ";
  // each: [what happened, the SQL that makes it happen, the fix that must then refuse, the fix that must still run]
  const cases = [
    ["a ready message of the new kinds was added", `${replica}insert into public.marketplace_seller_message_presets (action, label_ar, label_en, text_ar, text_en, updated_by)
      values ('return_admin_reject', 'x', 'x', 'xxx', 'xxx', gen_random_uuid());`, returnsFix, exchangeFix],
    ["a seeded ready message was edited", `${replica}update public.marketplace_seller_message_presets set updated_by = gen_random_uuid()
      where id = (select id from public.marketplace_seller_message_presets where action = 'return_admin_approve' limit 1);`, returnsFix, exchangeFix],
    ["a changed return template was edited", `${replica}update public.notification_templates set version = 2 where key = 'marketplace.return.approved';`, returnsFix, exchangeFix],
    ["an exchange notice was sent", `${replica}insert into public.notifications (recipient_user_id, event_type, subject_type, deep_link, title_key)
      values (gen_random_uuid(), 'marketplace.return.exchanged', 'marketplace_return', '/x', 'x');`, exchangeFix, returnsFix],
    ["the new exchange template was edited", `${replica}update public.notification_templates set version = 2 where key = 'marketplace.return.exchanged';`, exchangeFix, returnsFix],
  ];
  for (const [name, sql, blocked, free] of cases) {
    applied(); must(RUN, sql);
    refuses(`when ${name}: ${blocked.name} refuses and changes nothing`, blocked.sql);
    const r = psql(RUN, free.sql);
    report(`when ${name}: ${free.name} still runs`, r.ok ? [] : [r.err]);
  }
} finally {
  if (!process.argv.includes("--keep")) for (const db of [RUN, BASE]) psql("postgres", `drop database if exists ${db};`);
}
console.log(ok ? `${NAME} scratch proof: OK (throwaway databases dropped; the container's own database was never written)` : `${NAME} scratch proof: FAILED`);
process.exit(ok ? 0 : 1);
