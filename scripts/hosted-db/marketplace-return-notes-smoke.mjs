#!/usr/bin/env node
/**
 * Read-only smoke test for the Acceptance plan "marketplace-return-notes" (270 -> 271).
 *
 *   node marketplace-return-notes-smoke.mjs facts pre  <facts.json>    judge marketplace-return-notes-smoke.sql output taken BEFORE the push
 *   node marketplace-return-notes-smoke.mjs facts post <facts.json>    judge it AFTER the push
 * It reads only (the SQL has no write verb, see the unit test) and cannot see the Worker, the timers Worker or the deployed frontend.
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
  if (!doc || typeof doc !== "object" || !("patched_functions" in doc)) throw new Error("not a marketplace-return-notes facts row");
  return doc;
}

/** @returns {{ok: boolean, lines: string[]}} */
export function judgeFacts(phase, f) {
  const P = PLANS["marketplace-return-notes"];
  const lines = []; let ok = true;
  const out = (pass, text) => { lines.push(`${pass ? "PASS" : "FAIL"}  ${text}`); if (!pass) ok = false; };
  const is = (key, want, text) => out(f[key] !== null && String(f[key]) === String(want), `${text} (expected ${want}, got ${f[key]})`);
  const pre = phase === "pre";
  const applied = pre ? P.applied : P.applied + P.pending.length, latest = pre ? P.latest : P.pending.at(-1);
  out(Number(f.applied_migrations) === applied && f.latest_migration === latest, `history is ${applied} / ${latest} (got ${f.applied_migrations} / ${f.latest_migration})`);
  is("templates", 41, "notification templates");
  is("kind_templates", pre ? 0 : 10, "return templates that name the request kind");
  if (pre) is("edited_templates", 0, "none of the changed templates was edited (the forward-fix needs this)");
  is("new_presets", pre ? 0 : 6, "ready messages for an admin return decision");
  is("actions_allowed", pre ? 0 : 1, "the preset constraint allows the two new actions");
  is("patched_functions", pre ? 0 : 6, "functions carrying the change");
  lines.push(`INFO  ready messages in all: ${f.presets}; returns rejected by a showroom: ${f.rejected_by_seller} (after the plan the showroom has no complaint on them)`);
  return { ok, lines };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [mode, phase, file] = process.argv.slice(2);
  try {
    if (mode === "facts" && (phase === "pre" || phase === "post") && file) {
      const { ok, lines } = judgeFacts(phase, parseFacts(readFileSync(file, "utf8")));
      console.log(lines.join("\n") + `\n\nMARKETPLACE RETURN NOTES SMOKE (${phase}): ${ok ? "OK" : "FAILED"}`);
      process.exit(ok ? 0 : 1);
    } else { console.error("usage: marketplace-return-notes-smoke.mjs facts <pre|post> <facts.json>"); process.exit(2); }
  } catch (e) { console.error(`UNUSABLE INPUT: ${e.message}`); process.exit(2); }
}
