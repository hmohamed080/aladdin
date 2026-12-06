// Real-Auth check of the two-code email change. LOCAL STACKS ONLY: it creates and changes throwaway accounts.
//
//   eval "$(pnpm exec supabase status -o env)"   # provides API_URL, ANON_KEY, SERVICE_ROLE_KEY, INBUCKET_URL/MAILPIT_URL
//   node scripts/verify-email-change-two-codes.mjs
import { createRequire } from "node:module";

const require = createRequire(new URL("../frontend/package.json", import.meta.url));
const { createClient } = require("@supabase/supabase-js");

const API = process.env.API_URL;
const MAIL = process.env.MAILPIT_URL || process.env.INBUCKET_URL;
const { ANON_KEY, SERVICE_ROLE_KEY } = process.env;
for (const [name, value] of Object.entries({ API_URL: API, MAILPIT_URL: MAIL, ANON_KEY, SERVICE_ROLE_KEY })) {
  if (!value) throw new Error(`${name} is required`);
}
for (const url of [API, MAIL]) {
  if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname)) {
    throw new Error("Refusing to run: this script only runs against a local stack.");
  }
}

// Only read by Auth when local CAPTCHA protection is on (Cloudflare's public test secret).
const captchaToken = "XXXX.DUMMY.TOKEN.XXXX";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const admin = createClient(API, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const browser = () =>
  createClient(API, ANON_KEY, { auth: { persistSession: true, autoRefreshToken: false, storageKey: `t${Math.random()}` } });

let failures = 0;
function check(label, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures += 1;
}

async function messagesTo(address) {
  const response = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`);
  return (await response.json()).messages ?? [];
}
async function codeFor(address) {
  for (let i = 0; i < 40; i += 1) {
    const [latest] = await messagesTo(address);
    if (latest) {
      const message = await (await fetch(`${MAIL}/api/v1/message/${latest.ID}`)).json();
      const match = (message.HTML || message.Text).match(/>\s*(\d{6})\s*</);
      if (match) return { code: match[1], body: message.HTML || message.Text };
    }
    await sleep(250);
  }
  return null;
}

let sequence = 0;
async function person() {
  const tag = `${Date.now()}-${(sequence += 1)}`;
  const email = `two-codes-${tag}@example.test`;
  const next = `two-codes-new-${tag}@example.test`;
  const password = `Local-Only-${tag}`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const client = browser();
  const signedIn = await client.auth.signInWithPassword({ email, password, options: { captchaToken } });
  if (signedIn.error) throw signedIn.error;
  return { id: created.data.user.id, email, next, password, client };
}
const account = async (id) => (await admin.auth.admin.getUserById(id)).data.user;
async function start(user) {
  const receipt = await user.client.rpc("account_password_confirm", {
    p_password: user.password,
    p_operation: "email.change",
    p_target: user.next,
  });
  if (receipt.error || !receipt.data?.ok) throw new Error(`password confirmation failed: ${receipt.error?.message ?? receipt.data?.reason}`);
  return user.client.auth.updateUser({ email: user.next });
}

// 1. A direct call to Auth (no app, no password step) cannot move the account, and cannot repeat at will.
{
  const user = await person();
  const first = await user.client.auth.updateUser({ email: user.next });
  const second = await user.client.auth.updateUser({ email: `other-${user.next}` });
  check("[direct] Auth's per-account send interval stops an immediate second request", second.error?.status === 429, `first ${first.error?.status ?? 200}, second ${second.error?.status ?? 200}`);
  const mail = await codeFor(user.next);
  if (mail) await user.client.auth.verifyOtp({ email: user.next, token: mail.code, type: "email_change" });
  check("[direct] the new-address code alone changes nothing", Boolean(mail) && (await account(user.id)).email === user.email);
}

// 2. Both mailboxes, both orders.
for (const order of [["current", "next"], ["next", "current"]]) {
  const label = `[${order.join(" then ")}]`;
  const user = await person();
  const requested = await start(user);
  check(`${label} change request accepted`, !requested.error, requested.error?.message);
  const address = { current: user.email, next: user.next };
  const mails = { current: await codeFor(user.email), next: await codeFor(user.next) };
  check(`${label} a 6-digit code reaches BOTH addresses`, Boolean(mails.current && mails.next));
  if (!mails.current || !mails.next) continue;
  check(`${label} both messages name the new address`, mails.current.body.includes(user.next) && mails.next.body.includes(user.next));

  // The app accepts a code only for the address Auth itself reports as pending.
  const heldBefore = (await user.client.auth.getUser()).data.user?.new_email;
  check(`${label} Auth reports the new address as pending`, heldBefore === user.next);

  const [first, second] = order;
  const one =await user.client.auth.verifyOtp({ email: address[first], token: mails[first].code, type: "email_change" });
  check(`${label} first code accepted`, !one.error, one.error?.message);
  check(`${label} one code changes nothing`, (await account(user.id)).email === user.email);
  const stillMe = await user.client.auth.getUser();
  check(`${label} the session survives the first code`, stillMe.data.user?.email === user.email, stillMe.error?.message);
  check(`${label} the new address is still pending after one code`, stillMe.data.user?.new_email === user.next);
  const again = await user.client.auth.verifyOtp({ email: address[first], token: mails[first].code, type: "email_change" });
  check(`${label} the same code twice is refused and changes nothing`, Boolean(again.error) && (await account(user.id)).email === user.email);

  const wrongBox = await user.client.auth.verifyOtp({ email: address[first], token: mails[second].code, type: "email_change" });
  check(`${label} the other mailbox's code in this box is refused`, Boolean(wrongBox.error) && (await account(user.id)).email === user.email);

  const two = await user.client.auth.verifyOtp({ email: address[second], token: mails[second].code, type: "email_change" });
  check(`${label} second code accepted`, !two.error, two.error?.message);
  check(`${label} the email is the new one after both`, (await account(user.id)).email === user.next);
  const after = await user.client.auth.getUser();
  check(`${label} the same client sees the new email`, after.data.user?.email === user.next, after.error?.message);
}

// 3. Starting again with the same address (what a page reload leads to).
{
  const user = await person();
  const verify = (email, token) => user.client.auth.verifyOtp({ email, token, type: "email_change" });
  const requested = await start(user);
  check("[restart] first request accepted", !requested.error, requested.error?.message);
  const old = { current: await codeFor(user.email), next: await codeFor(user.next) };
  check("[restart] first codes arrive", Boolean(old.current && old.next));
  if (old.current && old.next) {
    check("[restart] one code confirmed before restarting", !(await verify(user.email, old.current.code)).error);
    const seen = { current: (await messagesTo(user.email)).length, next: (await messagesTo(user.next)).length };

    // Auth enforces a minimum gap between emails to one account; wait it out.
    let restarted;
    for (let i = 0; i < 70; i += 1) {
      restarted = await start(user);
      if (!restarted.error || restarted.error.status !== 429) break;
      await sleep(1000);
    }
    check("[restart] the same address can be requested again", !restarted.error, restarted.error?.message);
    for (let i = 0; i < 40; i += 1) {
      if ((await messagesTo(user.email)).length > seen.current && (await messagesTo(user.next)).length > seen.next) break;
      await sleep(250);
    }
    const fresh = { current: await codeFor(user.email), next: await codeFor(user.next) };
    check("[restart] fresh codes reach both addresses", fresh.current?.code !== old.current.code && fresh.next?.code !== old.next.code);
    check("[restart] an old unused code is refused", Boolean((await verify(user.next, old.next.code)).error));
    check("[restart] one fresh code changes nothing", !(await verify(user.next, fresh.next.code)).error && (await account(user.id)).email === user.email);
    check("[restart] both fresh codes complete the change", !(await verify(user.email, fresh.current.code)).error && (await account(user.id)).email === user.next);
  }
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
