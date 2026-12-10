import { NextResponse, type NextRequest } from "next/server";
import { readPublicEnv } from "@/lib/env";
import { isViewAsHost, readViewAsOrigin, readViewAsTicketKey } from "@/lib/env/view-as";
import { VIEW_AS_LANDING_COOKIE, resolveViewAsLanding } from "@/lib/admin/view-as/impersonation";
import { openTicket } from "@/lib/admin/view-as/ticket";
import { BRANCH_COOKIE, ORG_COOKIE } from "@/lib/workspace/model";
import { VIEW_AS_SESSION_COOKIE_NAMES, isSupabaseAuthCookieName, sealViewSession, supabaseAuthCookieName, viewSessionCookieChunks } from "@/lib/admin/view-as/session-cookie";

export const dynamic = "force-dynamic";
// The ticket names the landing page of the kind (registry), validated against the listed landings.

const refuse = (status: number) => {
  const res = new NextResponse(null, { status });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
};

/**
 * Receives the one-minute hand-off ticket on the VIEW address (ADR-0039) and opens the viewed session there, held by the server. It answers
 * only on the view address, and only for a ticket sealed by this app a moment ago. The tab then lands on the account's profile.
 */
export async function POST(request: NextRequest) {
  const key = readViewAsTicketKey();
  if (!key || !isViewAsHost(request.headers.get("host"))) return refuse(404);

  const form = await request.formData().catch(() => null);
  const raw = form?.get("ticket");
  const ticket = typeof raw === "string" ? await openTicket(raw, key) : null;
  if (!ticket) return refuse(400);

  const env = readPublicEnv();
  const secure = env.NEXT_PUBLIC_APP_ENV !== "local";
  // Built from the configured view address: `nextUrl.origin` can be normalised to another host by the server.
  const viewOrigin = readViewAsOrigin();
  if (!viewOrigin) return refuse(404);
  const landing = resolveViewAsLanding(ticket.landing);
  const res = NextResponse.redirect(new URL(landing, viewOrigin), 303);
  // Not a secret: only which of the listed landing pages the middleware sends this view back to.
  res.cookies.set(VIEW_AS_LANDING_COOKIE, landing, { path: "/", sameSite: "lax", secure });
  // The business picked on the admin side becomes the view's active one. An earlier view of the same account may have left a
  // pick behind, so without one the choice is cleared and the account opens as it normally would.
  if (ticket.org) res.cookies.set(ORG_COOKIE, ticket.org, { path: "/", sameSite: "lax", secure });
  else res.cookies.delete(ORG_COOKIE);
  res.cookies.delete(BRANCH_COOKIE);
  res.headers.set("Cache-Control", "private, no-store");
  // The viewed account's token never reaches the browser in a usable form (ADR-0039 addendum): it is sealed into an HttpOnly,
  // host-only cookie that only this server can open. Any Supabase cookie an older view or a test sign-in left on this address is
  // cleared by name (this POST comes from the admin address, so the browser does not send SameSite=Lax cookies with it); the
  // middleware refuses the browser's own Supabase cookies on this address anyway.
  const sealed = await sealViewSession({ accessToken: ticket.at, subject: ticket.subject }, key);
  const chunks = sealed && viewSessionCookieChunks(sealed.value);
  if (!sealed || !chunks) return refuse(400);
  const storageKey = supabaseAuthCookieName(env.NEXT_PUBLIC_SUPABASE_URL);
  for (const name of [storageKey, ...Array.from({ length: 10 }, (_, i) => `${storageKey}.${i}`)]) res.cookies.delete(name);
  for (const { name } of request.cookies.getAll()) if (isSupabaseAuthCookieName(name)) res.cookies.delete(name);
  // Parts an older, longer view left behind would be glued onto this one, so every unused name is cleared.
  for (const name of VIEW_AS_SESSION_COOKIE_NAMES.slice(chunks.length)) res.cookies.delete(name);
  for (const { name, value } of chunks) res.cookies.set(name, value, { path: "/", httpOnly: true, sameSite: "lax", secure, maxAge: sealed.maxAgeSeconds });
  // No further check here: the middleware refuses any request on this address whose session is not a live audited view.
  return res;
}
