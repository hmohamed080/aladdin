/**
 * Admin View-As, impersonation layer (docs/decisions/ADR-0039-admin-view-as-impersonation.md). Pure and Edge-safe: shared by
 * the middleware, the route handlers and the tests.
 *
 * The viewed account opens on a SEPARATE web address (`VIEW_AS_ORIGIN`), in its own browser tab. The Admin's session cookies
 * live on the admin address and are never touched; the viewed account's session lives only on the view address. On that
 * address the app answers only for the pages listed here, and never for a write: the database keeps the session read-only on
 * its own (`app.api_pre_request`) whatever the web app does.
 */

export const VIEW_AS_ENTER_PATH = "/view-as/enter";
export const VIEW_AS_END_PATH = "/view-as/end";
export const VIEW_AS_CLOSED_PATH = "/view-as/closed";

/** Where a view opens, and the only pages it shows (a path or any page below it). */
export const VIEW_AS_LANDING = "/home/profile";
/** The landing pages a view may open on, by kind (registry); remembered in a cookie so the middleware redirects to the right one. */
export const VIEW_AS_LANDINGS = ["/home/profile", "/showroom/settings"] as const;
export const VIEW_AS_LANDING_COOKIE = "view_as_landing";
export const VIEWABLE_PREFIXES = ["/home/profile", "/home/settings", "/showroom/settings", "/settings/profile"] as const;

/**
 * Where a refused page sends the view. A showroom lands on its business settings, but that page itself sends an account with no
 * business to `/b2b` (not viewable): so a refused page always goes to the person's own profile, which always renders. No loop.
 */
export function viewAsRedirectTarget(landingCookie: string | null | undefined): string {
  return resolveViewAsLanding(landingCookie) === "/showroom/settings" ? "/settings/profile" : resolveViewAsLanding(landingCookie);
}

/** The landing a cookie value names, or the default. Anything that is not a listed landing is ignored. */
export function resolveViewAsLanding(value: string | null | undefined): string {
  return (VIEW_AS_LANDINGS as readonly string[]).includes(value ?? "") ? (value as string) : VIEW_AS_LANDING;
}

/** Reads the viewable pages themselves fetch: their own API reads, and the pictures / videos / covers they show. GET only. */
const READ_ONLY_ASSET_PREFIXES = ["/api/", "/p/media/", "/p/cover/", "/market/media/", "/site-media/"] as const;

export function isViewablePath(path: string): boolean {
  return VIEWABLE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Paths that need no session or page rule on the view address: the hand-off, the exit and the "ended" page. */
export function isViewAsControlPath(path: string): boolean {
  return path === VIEW_AS_ENTER_PATH || path === VIEW_AS_END_PATH || path === VIEW_AS_CLOSED_PATH;
}

/**
 * What the view address does with a request:
 *  - "control": the hand-off / exit / ended page (handled by their own route handlers);
 *  - "blocked": any write (a Server Action, a form post, a route write) — the view is read-only;
 *  - "redirect": a page that is not one of the viewable pages — back to the landing page;
 *  - "allow": a read of a viewable page (or a read-only asset/API read).
 */
export function viewAsDecision(method: string, path: string): "control" | "blocked" | "redirect" | "allow" {
  if (isViewAsControlPath(path)) return "control";
  const m = method.toUpperCase();
  if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS") return "blocked";
  if (READ_ONLY_ASSET_PREFIXES.some((p) => path.startsWith(p))) return "allow";
  return isViewablePath(path) ? "allow" : "redirect";
}
