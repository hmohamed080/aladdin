#!/usr/bin/env node
/**
 * Read-only smoke test for the Acceptance plan "marketplace-notes" (267 -> 268).
 *
 *   node marketplace-notes-smoke.mjs facts pre  <facts.json>    judge marketplace-notes-smoke.sql output taken BEFORE the push
 *   node marketplace-notes-smoke.mjs facts post <facts.json>    judge it AFTER the push
 *   ... facts <pre|post> <facts.json> --plan prod-notes-backup-console    the same facts against the combined Production plan (267 -> 269)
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
  if (!doc || typeof doc !== "object" || !("decision_helper" in doc)) throw new Error("not a marketplace-notes facts row");
  return doc;
}

/** The plans this smoke can judge: the Acceptance one (default) and the combined Production one, which starts one or two migrations away and ends at 269. */
const PLAN_NAMES = ["marketplace-notes", "prod-notes-backup-console"];

/** @returns {{ok: boolean, lines: string[]}} */
export function judgeFacts(phase, f, name = "marketplace-notes") {
  if (!PLAN_NAMES.includes(name)) throw new Error(`this smoke knows the plans ${PLAN_NAMES.join(", ")}, not "${name}"`);
  const P = PLANS[name];
  const lines = []; let ok = true;
  const out = (pass, text) => { lines.push(`${pass ? "PASS" : "FAIL"}  ${text}`); if (!pass) ok = false; };
  const is = (key, want, text) => out(f[key] !== null && String(f[key]) === String(want), `${text} (expected ${want}, got ${f[key]})`);
  const pre = phase === "pre";
  const applied = pre ? P.applied : P.applied + P.pending.length, latest = pre ? P.latest : P.pending.at(-1);
  out(Number(f.applied_migrations) === applied && f.latest_migration === latest, `history is ${applied} / ${latest} (got ${f.applied_migrations} / ${f.latest_migration})`);
  is("templates", pre ? 39 : 40, "notification templates");
  is("new_template", pre ? 0 : 1, "the cancelled-return template");
  is("event_allowed", pre ? 0 : 1, "the notification constraint allows the new event");
  is("decision_helper", pre ? 0 : 1, "the final-decision helper");
  is("complaint_guards", pre ? 0 : 2, "functions refusing a complaint after a final decision");
  is("cancel_notifies", pre ? 0 : 1, "a cancelled return notifies the showroom");
  is("tracking_labels", pre ? 0 : 1, "the tracking number has its label");
  lines.push(`INFO  returns with a final admin decision: ${f.final_returns_closed} closed, ${f.final_returns_in_queue} already back in the admin queue (the plan changes no row)`);
  return { ok, lines };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [mode, phase, file, flag, name] = process.argv.slice(2);
  try {
    if (mode === "facts" && (phase === "pre" || phase === "post") && file && (flag === undefined || (flag === "--plan" && name))) {
      const { ok, lines } = judgeFacts(phase, parseFacts(readFileSync(file, "utf8")), name);
      console.log(lines.join("\n") + `\n\nMARKETPLACE NOTES SMOKE (${phase}): ${ok ? "OK" : "FAILED"}`);
      process.exit(ok ? 0 : 1);
    } else { console.error("usage: marketplace-notes-smoke.mjs facts <pre|post> <facts.json> [--plan <name>]"); process.exit(2); }
  } catch (e) { console.error(`UNUSABLE INPUT: ${e.message}`); process.exit(2); }
}
