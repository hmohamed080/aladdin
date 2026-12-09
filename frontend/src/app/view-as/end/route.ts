import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readPublicEnv } from "@/lib/env";
import { isViewAsHost, readViewAsOrigin } from "@/lib/env/view-as";
import { VIEW_AS_CLOSED_PATH } from "@/lib/admin/view-as/impersonation";
import { endViewAsAuthSession } from "@/lib/supabase/admin-server";

export const dynamic = "force-dynamic";

/**
 * "End view" (ADR-0039), on the VIEW address: ends the audited view from the viewed session itself (`view_as_end_self`,
 * audited under the Admin as actor), signs that one Auth session out, and clears the cookies of this address. The Admin's own
 * tab is not involved. Also reached by GET from the middleware when the view has lapsed; both are safe to repeat.
 */
async function end(request: NextRequest): Promise<NextResponse> {
  if (!isViewAsHost(request.headers.get("host"))) return new NextResponse(null, { status: 404 });
  const env = readPublicEnv();
  const viewOrigin = readViewAsOrigin();
  if (!viewOrigin) return new NextResponse(null, { status: 404 });
  const res = NextResponse.redirect(new URL(VIEW_AS_CLOSED_PATH, viewOrigin), 303);
  res.headers.set("Cache-Control", "private, no-store");
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => request.cookies.getAll(), setAll: () => undefined },
  });
  const accessToken = (await client.auth.getSession()).data.session?.access_token ?? null;
  if (accessToken) {
    await client.rpc("view_as_end_self");
    await endViewAsAuthSession(accessToken);
  }
  // The leave-the-page beacon (text/plain) leaves the cookies alone: the view is already over at the database, and a newer view
  // may be signing in on this address at that very moment.
  if (request.headers.get("content-type")?.startsWith("text/plain")) return new NextResponse(null, { status: 204 });
  for (const { name } of request.cookies.getAll()) res.cookies.delete(name);
  return res;
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== readViewAsOrigin()?.origin) return new NextResponse(null, { status: 403 });
  return end(request);
}

export async function GET(request: NextRequest) {
  return end(request);
}
