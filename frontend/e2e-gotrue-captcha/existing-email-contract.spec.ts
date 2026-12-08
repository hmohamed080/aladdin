import { expect, test, type APIRequestContext } from "@playwright/test";
import { isExistingConfirmedAccountResponse } from "../src/server/auth/signup-guards";

/**
 * Contract probe: what does THIS GoTrue answer when someone signs up with an email that already has a CONFIRMED account, and does the app
 * recognise that answer?
 *
 * Why it exists. The "this email is already registered" warning (sign-up) first shipped handling only GoTrue's ERROR `user_already_exists`, which
 * is what the local stack answers and what every test saw. Hosted Supabase (email confirmations ON) answers with SUCCESS and an OBFUSCATED user
 * (made-up id, empty `identities`), so the warning never appeared in production-like environments and nothing in CI noticed. This probe feeds the
 * RAW answer of a real GoTrue to the very function the sign-up action uses (`isExistingConfirmedAccountResponse`): if a GoTrue version or
 * setting ever produces a third shape (for example success with a populated identity), this test fails here instead of in front of a customer.
 *
 * It calls /auth/v1 directly. Needs the stack from scripts/ci/enable-gotrue-captcha.sh (always-pass secret, E2E_GOTRUE_CAPTCHA=pass) and the
 * service-role key (SUPABASE_SERVICE_ROLE_KEY) to create the already-confirmed account. Local test stack only.
 */

const MODE = process.env.E2E_GOTRUE_CAPTCHA;
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DUMMY_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const PASSWORD = "Contract-probe-Pw-9472!";

test.skip(MODE !== "pass" || !URL || !ANON || !SERVICE, "needs E2E_GOTRUE_CAPTCHA=pass, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY");
test.skip(Boolean(URL) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(URL!), "local stack only");

const email = (tag: string) => `contract-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

type Answer = { status: number; error: { code?: string; status?: number } | null; user: { identities?: unknown } | null; raw: Record<string, unknown> };

/** supabase-js maps a sign-up answer to { error, data.user }: the body is the user itself (confirmations on, no session), or { user }. */
async function signUp(request: APIRequestContext, address: string): Promise<Answer> {
  const res = await request.post(`${URL}/auth/v1/signup`, {
    headers: { apikey: ANON!, "content-type": "application/json" },
    data: { email: address, password: PASSWORD, gotrue_meta_security: { captcha_token: DUMMY_TOKEN } },
  });
  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const ok = res.status() < 400;
  return {
    status: res.status(),
    error: ok ? null : { code: (raw.error_code as string | undefined) ?? (typeof raw.code === "string" ? raw.code : undefined), status: res.status() },
    user: ok ? ((raw.user as Answer["user"]) ?? (raw as Answer["user"])) : null,
    raw,
  };
}

/** The shape only (never an address, id or token) so the evidence can sit in a CI log. */
function shape(answer: Answer): string {
  const identities = answer.user && "identities" in answer.user ? (Array.isArray(answer.user.identities) ? `array(${answer.user.identities.length})` : typeof answer.user.identities) : "absent";
  return `status=${answer.status} error=${answer.error?.code ?? "none"} identities=${identities}`;
}

async function createConfirmedUser(request: APIRequestContext, address: string): Promise<void> {
  const res = await request.post(`${URL}/auth/v1/admin/users`, {
    headers: { apikey: SERVICE!, authorization: `Bearer ${SERVICE}`, "content-type": "application/json" },
    data: { email: address, password: PASSWORD, email_confirm: true },
  });
  expect(res.status(), "admin create of the confirmed account").toBeLessThan(300);
}

test.describe("GoTrue's answer to a sign-up with an email that already has an account", () => {
  test("a CONFIRMED existing email is recognised by the app's classifier (either known shape)", async ({ request }, testInfo) => {
    const address = email("confirmed");
    await createConfirmedUser(request, address);
    const answer = await signUp(request, address);
    testInfo.annotations.push({ type: "gotrue-shape", description: shape(answer) });
    console.log(`existing confirmed email -> ${shape(answer)}`);
    expect(
      isExistingConfirmedAccountResponse(answer.error, answer.user),
      `GoTrue answered a third shape the app does not recognise: ${shape(answer)}. Extend isExistingConfirmedAccountResponse (and its unit tests) or the warning will not appear for people who already have an account.`,
    ).toBe(true);
  });

  test("a brand-new email is NOT classified as existing (a real sign-up is never blocked)", async ({ request }, testInfo) => {
    const answer = await signUp(request, email("new"));
    testInfo.annotations.push({ type: "gotrue-shape", description: shape(answer) });
    console.log(`new email -> ${shape(answer)}`);
    expect(answer.status, shape(answer)).toBeLessThan(300);
    expect(isExistingConfirmedAccountResponse(answer.error, answer.user), shape(answer)).toBe(false);
  });

  test("a re-sign-up of a still UNCONFIRMED email is NOT classified as existing (the registration continues)", async ({ request }, testInfo) => {
    const address = email("unconfirmed");
    const first = await signUp(request, address);
    expect(first.status, shape(first)).toBeLessThan(300);
    const again = await signUp(request, address);
    testInfo.annotations.push({ type: "gotrue-shape", description: shape(again) });
    console.log(`unconfirmed re-sign-up -> ${shape(again)}`);
    // GoTrue spaces mails for one address; a 429 is its own limiter answering, not a shape to classify.
    test.skip(again.status === 429, "GoTrue's per-address mail interval answered 429");
    expect(isExistingConfirmedAccountResponse(again.error, again.user), shape(again)).toBe(false);
  });
});
