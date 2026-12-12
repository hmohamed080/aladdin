/**
 * Allowlist for post-auth redirect targets. Only internal app paths under a known
 * prefix are honored — never an absolute URL or a protocol-relative `//host` (open
 * redirect). Anything else falls back to the workspace; the post-auth action
 * then replaces that fallback with the caller's canonical derived surface.
 */
const ALLOWED_PREFIXES = ["/admin", "/b2b", "/home", "/onboarding", "/auth/invite/", "/auth/staff-invitation", "/settings/contact-email/"] as const;

/**
 * Marketplace buyer pages a visitor is sent to sign in from (the cart, checkout, their orders and returns). They belong to
 * no workspace surface, so they are kept whatever the caller's landing surface is. Exact shapes only.
 */
const MARKETPLACE_RETURN = /^\/market\/(cart|checkout(\?[A-Za-z0-9=&%._-]{0,200})?|orders(\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?|returns(\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\/new(\?[A-Za-z0-9=&%._-]{0,200})?)?)$/;

/** The browsing pages a visitor was on when asked to sign in: the market, a type, a product, a showroom, the wishlist. */
const MARKETPLACE_PAGE = /^\/market(\/(sellers\/[a-z0-9-]{1,120}|(?!cart|checkout|orders|returns|sellers|products|media|pdf)[a-z0-9_]{1,64}(\/[a-z0-9-]{1,120})?))?(\?[A-Za-z0-9=&%._,+-]{0,400})?$/;

/** Account pages every signed-in caller has, whatever their landing surface. */
const ACCOUNT_PAGE = /^\/(settings|business)\//;

/** The Showroom workspace: a second surface of a business caller, whose landing is /b2b. */
const SHOWROOM_PAGE = /^\/showroom(\/|\?|$)/;

export function isMarketplaceReturn(value: string): boolean {
  return MARKETPLACE_RETURN.test(value) || MARKETPLACE_PAGE.test(value);
}

export function sanitizeNext(value: unknown): string {
  if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
    if (ALLOWED_PREFIXES.some((p) => value === p || value.startsWith(p))) return value;
    if (isMarketplaceReturn(value) || ACCOUNT_PAGE.test(value) || SHOWROOM_PAGE.test(value)) return value;
  }
  return "/b2b";
}

/**
 * Where a signed-in caller goes after the registration gate: a sanitized deep link survives when it
 * belongs to the caller's own landing surface, is a Marketplace buyer page, an account page, or (for a
 * business caller) a Showroom page; otherwise the landing. A caller who still has a mandatory
 * onboarding step goes there first.
 */
export function postAuthDestination(next: string, landing: string): string {
  if (landing.startsWith("/onboarding")) return next === landing || next.startsWith(`${landing}/`) ? next : landing;
  if (next === landing || next.startsWith(`${landing}/`) || isMarketplaceReturn(next)) return next;
  if (ACCOUNT_PAGE.test(next) || (landing === "/b2b" && SHOWROOM_PAGE.test(next))) return next;
  return landing;
}
