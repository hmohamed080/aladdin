// Static checks of the Engineer release restore files (docs/operations/ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md).
// They do not run SQL: the database rehearsal is a separate step of the rollback plan.
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const statements = (sql) => sql.split("\n").filter((line) => !line.startsWith("--")).join("\n").trim();
const gateFunction = (sql) => sql.match(/create or replace function app\.coming_soon_account_types\(\)[\s\S]*?\n\$\$;/)?.[0];

test("the registration gate restore re-creates the pre-Engineer definition verbatim", () => {
  const sql = statements(read("scripts/hosted-db/forward-fix/engineer-registration-gate-restore-previous.sql"));
  const previous = gateFunction(read("supabase/migrations/20260924090013_coming_soon_account_types.sql"));
  assert.ok(previous);
  assert.equal(gateFunction(sql), previous);
  assert.equal(sql, `begin;\n\n${previous}\n\ncommit;`);
});

test("the completion restore drops the Engineer wrapper and renames the original back, in one transaction", () => {
  const sql = statements(read("scripts/hosted-db/forward-fix/engineer-completion-restore-previous.sql"));
  assert.equal(
    sql,
    [
      "begin;",
      "",
      "drop function app.profile_completion(uuid);",
      "alter function app.profile_completion_before_engineer_steps(uuid) rename to profile_completion;",
      "",
      "commit;",
    ].join("\n"),
  );
});
