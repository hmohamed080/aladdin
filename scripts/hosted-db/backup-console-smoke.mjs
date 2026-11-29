#!/usr/bin/env node
/**
 * Read-only smoke test for the Acceptance plan "backup-console" (268 -> 269).
 *
 *   node backup-console-smoke.mjs facts pre  <facts.json>    judge backup-console-smoke.sql output taken BEFORE the push
 *   node backup-console-smoke.mjs facts post <facts.json>    judge it AFTER the push
 * It reads only (the SQL has no write verb, see the unit test) and cannot see the Worker, its secrets, the backup repository or the deployed frontend.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PLANS } from "./acceptance-gate.mjs";

export function parseFacts(text) {
  const start = text.search(/[\[{]/);
  if (start < 0) throw new Error("no JSON in the facts output");
  let doc = JSON.parse(text.slice(start));
  if (doc?.rows) doc = doc.rows;
  if (Array.isArray(doc)) { if (doc.length !== 1) throw new Error("expected exactly one row"); doc = doc[0]; }
  if (doc?.facts) doc = doc.facts;
  if (typeof doc === "string") doc = JSON.parse(doc);
  if (!doc || typeof doc !== "object" || !("previous_functions" in doc)) throw new Error("not a backup-console facts row");
  return doc;
}

/** @returns {{ok: boolean, lines: string[]}} */
export function judgeFacts(phase, f) {
  const P = PLANS["backup-console"];
  const lines = []; let ok = true;
  const out = (pass, text) => { lines.push(`${pass ? "PASS" : "FAIL"}  ${text}`); if (!pass) ok = false; };
  const is = (key, want, text) => out(f[key] !== null && String(f[key]) === String(want), `${text} (expected ${want}, got ${f[key]})`);
  const pre = phase === "pre";
  const applied = pre ? P.applied : P.applied + P.pending.length, latest = pre ? P.latest : P.pending.at(-1);
  out(Number(f.applied_migrations) === applied && f.latest_migration === latest, `history is ${applied} / ${latest} (got ${f.applied_migrations} / ${f.latest_migration})`);
  is("environment", "acceptance", "the database is bound to the Acceptance backup environment");
  is("settings_rows", 1, "the backup settings row");
  is("helpers", 5, "internal functions the new ones call");
  is("previous_functions", 3, "functions the deployed console calls are still there");
  is("new_functions", pre ? 0 : 3, "the new console functions");
  is("reader_grant", pre ? 0 : 1, "run history: signed-in users only (the database then checks backup.view)");
  is("writer_grants", pre ? 0 : 2, "the schedule and the switch: server key only");
  lines.push(`INFO  backup history: ${f.runs_total} runs, ${f.runs_skipped} of them skipped checks (the plan changes no row)`);
  return { ok, lines };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [mode, phase, file] = process.argv.slice(2);
  try {
    if (mode === "facts" && (phase === "pre" || phase === "post") && file) {
      const { ok, lines } = judgeFacts(phase, parseFacts(readFileSync(file, "utf8")));
      console.log(lines.join("\n") + `\n\nBACKUP CONSOLE SMOKE (${phase}): ${ok ? "OK" : "FAILED"}`);
      process.exit(ok ? 0 : 1);
    } else { console.error("usage: backup-console-smoke.mjs facts <pre|post> <facts.json>"); process.exit(2); }
  } catch (e) { console.error(`UNUSABLE INPUT: ${e.message}`); process.exit(2); }
}
