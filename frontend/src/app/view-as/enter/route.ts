import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readPublicEnv } from "@/lib/env";
import { isViewAsHost, readViewAsOrigin, readViewAsTicketKey } from "@/lib/env/view-as";
import { VIEW_AS_LANDING_COOKIE, resolveViewAsLanding } from "@/lib/admin/view-as/impersonation";
import { openTicket } from "@/lib/admin/view-as/ticket";

export const dynamic = "force-dynamic";
// The ticket names the landing page of the kind (registry), validated against the listed landings.

const refuse = (status: number) => {
  const res = new NextResponse(null, { status });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
};

/**
 * Receives the one-minute hand-off ticket on the VIEW address (ADR-0039) and signs the viewed account in there. It answers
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
  res.headers.set("Cache-Control", "private, no-store");
  // This address may still hold an older login (another view, a test sign-in). A single un-chunked cookie beats chunked ones
  // when read back, so clear every old Auth cookie first; the ones set below then replace them.
  // This POST comes from the admin address, so the browser does not send SameSite=Lax cookies with it: the old ones are
  // cleared by their well-known names (the Auth storage key and its chunks), not by what the request carries.
  const storageKey = `sb-${new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
  for (const name of [storageKey, ...Array.from({ length: 10 }, (_, i) => `${storageKey}.${i}`)]) res.cookies.delete(name);
  for (const { name } of request.cookies.getAll()) if (name.startsWith("sb-")) res.cookies.delete(name);
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookieOptions: { secure, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => [],
      setAll(list) {
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  const { error } = await client.auth.setSession({ access_token: ticket.at, refresh_token: ticket.rt });
  if (error) return refuse(400);
  // No further check here: the middleware refuses any request on this address whose session is not a live audited view.
  return res;
}
