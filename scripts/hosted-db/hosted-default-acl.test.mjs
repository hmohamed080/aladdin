import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { PLANS, CI_ONLY_SERVICE_ROLE, hostedExpected } from "./acceptance-gate.mjs";
import { checkExpected } from "./catalog-diff.mjs";

const gate = new URL("./acceptance-gate.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const describedList = (plan) => execFileSync("node", [gate, "describe", plan], { encoding: "utf8" }).split("\n").find((l) => l.startsWith("EXPECT_CHANGED=")).slice(16, -1).split(";").filter(Boolean);
// what the real apply of 2026-12-06 changed on hosted Acceptance: the measured list without the service_role grants of the five new tables
const touchedOf = (list) => new Map(list.map((k) => [k, ["x"]]));

test("the CI-measured list has exactly 88 service_role entries of the five new Engineer tables, and the hosted expectation drops only those", () => {
  const P = PLANS["engineer-site-media"];
  const only = P.changed.filter((x) => CI_ONLY_SERVICE_ROLE.test(x));
  assert.equal(only.length, 88);
  assert.equal(hostedExpected(P).length, P.changed.length - 88);
  // the service_role grants that DO exist on hosted (an old table's new column, the new view) stay expected
  for (const k of ["public.profiles.gender.service_role.SELECT", "public.profile_public_routes.id.service_role.SELECT"]) assert.ok(hostedExpected(P).includes(k), k);
  assert.ok(P.changed.length > hostedExpected(P).length);
});

test("describe hands the hosted scripts the reduced list for both Engineer plans, and every other plan keeps its full list", () => {
  for (const name of ["engineer-account", "engineer-site-media"]) assert.equal(describedList(name).length, PLANS[name].changed.length - 88, name);
  for (const name of Object.keys(PLANS).filter((n) => !PLANS[n].hostedDefaultAcl)) assert.equal(hostedExpected(PLANS[name]).length, PLANS[name].changed.length, name);
  for (const name of ["site-media", "prod-site-content-media"]) assert.equal(describedList(name).length, PLANS[name].changed.length, name);
});

test("the hosted catalog diff passes the real result, and still refuses a missing or an unexpected change", () => {
  const P = PLANS["engineer-site-media"], real = hostedExpected(P);
  assert.deepEqual(checkExpected(touchedOf(real), describedList("engineer-site-media")), []);
  // the full CI list against the hosted result: the failure of the real apply, all 88 listed
  assert.equal(checkExpected(touchedOf(real), P.changed).length, 88);
  // a service_role grant on a hosted table that nobody expected is still refused
  assert.ok(checkExpected(touchedOf([...real, "public.known_devices.user_id.service_role.SELECT.extra"]), describedList("engineer-site-media")).some((x) => /unexpected change/.test(x)));
  // and another missing object is still refused
  assert.ok(checkExpected(touchedOf(real.slice(1)), describedList("engineer-site-media")).some((x) => /expected change missing/.test(x)));
});
