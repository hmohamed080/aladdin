import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readPublicEnv } from "@/lib/env";
import { catalogPath } from "@/lib/marketplace/product-link";
import {
  identityFromClaims,
  isAuthRequiredPath,
  isPrefetchRequest,
  isProductSurfacePath,
  isSignInReturnPath,
  isSignedOutEntryPath,
  needsNetworkValidatedSession,
} from "@/server/auth/request-gate";
import {
  DEVICE_COOKIE,
  DEVICE_COOKIE_MAX_AGE_SECONDS,
  DEVICE_SEEN_COOKIE,
  deviceSeenMarker,
  isUuid,
  sessionIdFromAccessToken,
} from "@/lib/auth/known-device";
import { isViewAsHost, readViewAsOrigin, readViewAsTicketKey } from "@/lib/env/view-as";
import { VIEW_AS_SESSION_COOKIE_NAMES, isSupabaseAuthCookieName, openViewSession, readViewSessionValue, syntheticSupabaseCookie } from "@/lib/admin/view-as/session-cookie";
import { VIEW_AS_CLOSED_PATH, VIEW_AS_LANDING_COOKIE, viewAsDecision, viewAsRedirectTarget } from "@/lib/admin/view-as/impersonation";

/**
 * Refreshes the Supabase session cookie on every navigation and guards the B2B
 * workspace. Authorization itself is enforced by Postgres RLS on every query;
 * this middleware only prevents rendering the authenticated shell for a caller
 * with no session, and bounces a signed-in caller away from the sign-in page.
 */
export async function middleware(request: NextRequest) {
  // Sign-in / sign-up server actions never need a large body; refuse one before any work.
  const authEntryRoute = /^\/auth\/sign-(in|up)$/.test(request.nextUrl.pathname);
  const contentLength = request.headers.get("content-length");
  if (authEntryRoute && request.method === "POST" && contentLength && Number(contentLength) > 65536) {
    return new NextResponse("Request too large", { status: 413 });
  }
  // The product type and the brands belong in the path and categories have no page: an old `/market?type=x` address moves to
  // `/market/x` (`?brand=a,b` to `/market/a/b`), and `?category=x` is dropped.
  const query = request.nextUrl.searchParams;
  if (request.method === "GET" && request.nextUrl.pathname === "/market" && (query.has("type") || query.has("category") || query.has("brand"))) {
    return NextResponse.redirect(new URL(catalogPath(request.nextUrl.search), request.url));
  }
  // Admin View-As (ADR-0039): the viewed account lives on a SEPARATE web address. There the app shows only the pages the view
  // allows and refuses every write before anything renders (the database independently keeps that session read-only).
  const viewHost = isViewAsHost(request.headers.get("host"));
  if (viewHost) {
    const decision = viewAsDecision(request.method, request.nextUrl.pathname);
    if (decision === "blocked") return new NextResponse("Read-only view", { status: 403, headers: { "Cache-Control": "private, no-store" } });
    // An unfinished account is sent to a sign-up step by the app itself: show a message instead of looping back to the profile.
    if (decision === "redirect" && /^\/(onboarding|auth)(\/|$)/.test(request.nextUrl.pathname)) {      return NextResponse.redirect(new URL(`${VIEW_AS_CLOSED_PATH}?r=incomplete`, readViewAsOrigin() ?? request.nextUrl.origin));
    }
    if (decision === "redirect") return NextResponse.redirect(new URL(viewAsRedirectTarget(request.cookies.get(VIEW_AS_LANDING_COOKIE)?.value), readViewAsOrigin() ?? request.nextUrl.origin));
    if (decision === "control") return NextResponse.next();
    // The viewed account's token stays on the server (ADR-0039 addendum): the browser holds only the sealed, HttpOnly
    // `view_as_session` cookie. Open it here and give the app a Supabase session cookie on THIS request only; never on a response.
    await translateViewSessionCookie(request);
    // Media reads (excluded from the matcher unless this cookie is present) only need the translated session: the database
    // authorizes each read itself, and a live-view lookup per picture would add a round trip to every image.
    if (isMediaPath(request.nextUrl.pathname)) return withViewHeaders(NextResponse.next({ request }));
  } else if (isMediaPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  // A random id per browser for the "known devices" list; created once, kept ~13 months.
  const existingDevice = request.cookies.get(DEVICE_COOKIE)?.value;
  const deviceId = isUuid(existingDevice) ? existingDevice : crypto.randomUUID();
  if (deviceId !== existingDevice) request.cookies.set(DEVICE_COOKIE, deviceId);
  let response = NextResponse.next({ request });
  const env = readPublicEnv();

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: { secure: env.NEXT_PUBLIC_APP_ENV !== "local", sameSite: "lax", path: "/" },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          // The view address never writes a Supabase cookie to the browser (the session is server-held there).
          if (viewHost) return;
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Every redirect below carries the cookies the Supabase client wrote on
  // `response` (a refreshed session, or a cleared one): the browser must not
  // keep a refresh token the Auth server has already rotated.
  const redirectWithSession = (url: URL) => {
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  const path = request.nextUrl.pathname;
  const prefetch = isPrefetchRequest(request.method, request.headers);

  // Who is calling. `getClaims()` reads the session from the cookies, REFRESHES
  // it through the same cookie adapter when the access token has expired (that
  // refresh is the only Auth request it makes), and verifies the token's
  // signature and expiry locally against the project's published signing keys.
  // A missing, forged or expired token is "no user", exactly as `getUser()` was.
  // Admin surfaces still ask the Auth server (`getUser()`), so a session revoked
  // by sign-out-everywhere, a ban or a deletion is refused there immediately.
  // Authorization never depended on this call: PostgREST / RLS verify the same
  // JWT on every query. See docs/frontend/auth-session-reads.md.
  let userId: string | null = null;
  try {
    if (needsNetworkValidatedSession(path)) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id ?? null;
    } else {
      const { data, error } = await supabase.auth.getClaims();
      userId = error || !data ? null : (identityFromClaims(data.claims)?.id ?? null);
    }
  } catch {
    userId = null;
  }

  // Record this browser against the account once per session per day (best effort, never blocks).
  // Device cookies are written on page loads only, and only when something changed: Next counts any cookie
  // set here as a mutation by the Server Action being served, and re-renders the page under a flow in progress.
  const pageLoad = request.method === "GET";
  let seenMarker: string | null = null;
  // On the view address a session that is not a live audited view has nothing to show: the view ended, lapsed, or was never
  // opened here. The database says so (the session is refused, or no longer a live view).
  if (viewHost) {
    let live = false;
    if (userId) {
      const { data: viewContext, error: viewError } = await supabase.rpc("view_as_context");
      live = !viewError && (viewContext as { active?: boolean } | null)?.active === true;
    }
    if (!live) {
      const url = request.nextUrl.clone();
      const viewOrigin = readViewAsOrigin();
      if (viewOrigin) {
        url.protocol = viewOrigin.protocol;
        url.host = viewOrigin.host;
      }
      url.pathname = VIEW_AS_CLOSED_PATH;
      url.search = "";
      const ended = redirectWithSession(url);
      for (const { name } of request.cookies.getAll()) if (isSupabaseAuthCookieName(name)) ended.cookies.delete(name);
      for (const name of VIEW_AS_SESSION_COOKIE_NAMES) ended.cookies.delete(name);
      return ended;
    }
  }
  // A view never records a device or a sign-in for the viewed person.
  if (userId && !prefetch && pageLoad && !viewHost) {
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionId = sessionIdFromAccessToken(sessionData.session?.access_token);
    if (sessionId) {
      const marker = deviceSeenMarker(sessionId);
      if (request.cookies.get(DEVICE_SEEN_COOKIE)?.value !== marker) {
        const { error: touchError } = await supabase.rpc("touch_known_device", {
          p_device_id: deviceId,
          p_user_agent: request.headers.get("user-agent") ?? "",
        });
        if (!touchError) seenMarker = marker;
      }
    }
  }
  const withDeviceCookies = (res: NextResponse): NextResponse => {
    if (!pageLoad || (deviceId === existingDevice && !seenMarker)) return res;
    const base = { httpOnly: true, sameSite: "lax" as const, secure: env.NEXT_PUBLIC_APP_ENV !== "local", path: "/", maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS };
    res.cookies.set(DEVICE_COOKIE, deviceId, base);
    if (seenMarker) res.cookies.set(DEVICE_SEEN_COOKIE, seenMarker, base);
    return res;
  };

  // Authenticated-only surfaces: the workspace, the admin console, the consumer
  // home, and the post-registration handoff. Authorization within each (platform
  // staff, org membership, capabilities) is still enforced by RLS + route guards.
  const authRequired = isAuthRequiredPath(path) || isSignInReturnPath(path);
  if (authRequired && !userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/sign-in";
    url.searchParams.set("next", path + request.nextUrl.search);
    return redirectWithSession(url);
  }

  // A suspended account (PD-010) is refused by the database on every data
  // request; route it to a page that says so instead of a broken screen. Its own
  // status is the one request the database still answers for it. A router
  // prefetch skips this lookup: it is a GET that mutates nothing, and the real
  // navigation that follows it (a request without the prefetch header — dynamic
  // segments are never served from a prefetch) runs this check before the page
  // renders. Every Server Action is a POST and is always checked.
  const productSurface = isProductSurfacePath(path);
  // (Skipped on the view address: the live-view check above already went through the same database gate, which refuses a
  // revoked or suspended session, so asking again would only add a round trip to every page.)
  if (userId && !prefetch && !viewHost && (productSurface || path === "/auth/suspended")) {
    const { data: account } = await supabase.rpc("my_account_status");
    const status = account as { suspended?: boolean; session_active?: boolean } | null;
    // A session signed out elsewhere, revoked, banned or deleted: the database
    // already refuses its token (db_pre_request), so drop the stale cookies and
    // start a fresh sign-in instead of rendering a page whose queries all fail.
    if (status?.session_active === false) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      const url = request.nextUrl.clone();
      url.pathname = "/auth/sign-in";
      url.search = "";
      if (productSurface) url.searchParams.set("next", path + request.nextUrl.search);
      return redirectWithSession(url);
    }
    const suspended = status?.suspended === true;
    if (suspended && productSurface) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/suspended";
      url.search = "";
      return redirectWithSession(url);
    }
    if (!suspended && path === "/auth/suspended") {
      const url = request.nextUrl.clone();
      url.pathname = "/onboarding";
      url.search = "";
      return redirectWithSession(url);
    }
  }

  // A signed-in caller never needs Sign In / Sign Up — send them through the resume
  // funnel (/onboarding forwards active users on to the workspace). Recovery,
  // support, verify, and invitation entry stay reachable while signed in.
  if (isSignedOutEntryPath(path) && userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/onboarding";
    url.search = "";
    return redirectWithSession(url);
  }

  if (viewHost) return withViewHeaders(response);
  return withDeviceCookies(response);
}

const MEDIA_PATH = /^\/(api\/media|p\/media)\//;
const isMediaPath = (path: string): boolean => MEDIA_PATH.test(path);

function withViewHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}

/**
 * View address only. Drops every Supabase cookie the browser sent (the browser holds none that counts), then, if the sealed
 * view cookie is valid and unexpired, adds the synthetic session built from its access token. No cookie, or a bad one, leaves the
 * request signed out, which the live-view check below turns into the "view ended" page.
 */
async function translateViewSessionCookie(request: NextRequest): Promise<void> {
  for (const { name } of request.cookies.getAll()) if (isSupabaseAuthCookieName(name)) request.cookies.delete(name);
  const key = readViewAsTicketKey();
  if (!key) return;
  const view = await openViewSession(readViewSessionValue((name) => request.cookies.get(name)?.value), key);
  if (!view) return;
  const synthetic = syntheticSupabaseCookie(readPublicEnv().NEXT_PUBLIC_SUPABASE_URL, view.accessToken);
  if (synthetic) request.cookies.set(synthetic.name, synthetic.value);
}

// The plain `next build` (CI, local) runs this middleware on Node, and it has no
// need for the Edge runtime: it verifies a JWT with WebCrypto, makes at most a
// token refresh / admin getUser() / status RPC round trip to Supabase, and
// reads/writes cookies — all of which the Node runtime supports.
// Node.js middleware is stable as of Next.js 15.5. Next 16 deprecates the file name in
// favour of `proxy.ts`, which is Node-only; the Workers build needs this file on the Edge
// runtime (scripts/build-cloudflare.mjs), so it stays `middleware.ts` for now.
export const runtime = "nodejs";

export const config = {
  // Run on everything except static assets, the health route and the media
  // delivery routes (`/api/media`, `/p/media`): those authorize every request
  // themselves through the caller's own client (RLS) and refresh the session
  // cookie in their own response when needed, so a page with N images no longer
  // runs this middleware N extra times.
  // The second entry brings the media routes back ONLY for a request that carries the sealed view cookie: on the view address
  // those routes read the session from a cookie the middleware builds (ADR-0039 addendum). The name is a literal because the
  // matcher must be statically analyzable; it equals `VIEW_AS_SESSION_COOKIE` (a test keeps them in step).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/health|api/media/|p/media/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|ttf|otf|css|js|map|txt|xml|webmanifest)$).*)",
    { source: "/(api/media|p/media)/:path*", has: [{ type: "cookie", key: "view_as_session" }] },
  ],
};
