#!/usr/bin/env node
/**
 * Read-only smoke test for the Acceptance plan "engineer-account" (273 -> 281).
 *
 *   node engineer-account-smoke.mjs facts pre  <facts.json>    judge engineer-account-smoke.sql output taken BEFORE the push
 *   node engineer-account-smoke.mjs facts post <facts.json>    judge it AFTER the push
 * It reads only and cannot see the deployed frontend.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PLANS } from "./acceptance-gate.mjs";
import { pick } from "./acceptance-postcheck.mjs";

/** @returns {{ok: boolean, lines: string[]}} */
export function judgeFacts(phase, f, plan = "engineer-account") {
  const P = PLANS[plan];
  const pre = phase === "pre";
  const lines = []; let ok = true;
  const out = (pass, text) => { lines.push(`${pass ? "PASS" : "FAIL"}  ${text}`); if (!pass) ok = false; };
  const is = (key, want, text) => out(f[key] !== undefined && String(f[key]) === String(want), `${text} (expected ${want}, got ${f[key]})`);
  // the plan applies out of order: the newest version stays P.latest before and after
  // an out-of-order plan keeps its newest version (or ends with its in-order tail); a plain in-order plan (Production) ends with its last pending migration
  const applied = pre ? P.applied : P.applied + P.pending.length, latest = pre ? P.latest : (P.outOfOrder ? (P.inOrderTail?.at(-1) ?? P.latest) : P.pending.at(-1));
  out(Number(f.applied_migrations) === applied && f.latest_migration === latest, `history is ${applied} / ${latest} (got ${f.applied_migrations} / ${f.latest_migration})`);
  is("engineer_closed", pre ? 1 : 0, "Engineer registration is closed");
  is("new_tables", pre ? 0 : 5, "new tables with row level security");
  is("gender_column", pre ? 0 : 1, "profiles.gender");
  is("route_view", pre ? 0 : 1, "public profile route view");
  is("completion_wrapper", pre ? 0 : 1, "renamed original completion function");
  return { ok, lines };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [mode, phase, file, plan = "engineer-account"] = process.argv.slice(2);
  try {
    if (mode !== "facts" || (phase !== "pre" && phase !== "post") || !file) { console.error("usage: engineer-account-smoke.mjs facts <pre|post> <facts.json> [plan]"); process.exit(2); }
    const { ok, lines } = judgeFacts(phase, pick(readFileSync(file, "utf8"), "facts"), plan);
    console.log(lines.join("\n") + `\n\nENGINEER ACCOUNT SMOKE (${phase}): ${ok ? "OK" : "FAILED"}`);
    process.exit(ok ? 0 : 1);
  } catch (e) { console.error(`UNUSABLE INPUT: ${e.message}`); process.exit(2); }
}
