/**
 * The server-held view session (ADR-0039 addendum). The viewed account's access token never reaches the browser in a form it
 * can use: on the VIEW address it lives only inside `view_as_session`, an HttpOnly, host-only cookie whose value is the token
 * sealed with AES-256-GCM (`VIEW_AS_TICKET_KEY`). Script cannot read it, and the browser cannot present it to Supabase.
 *
 * The middleware opens that cookie on every request of the view address and hands the app a SYNTHETIC Supabase session cookie
 * (the format `@supabase/ssr` reads) on the in-flight request only, so every existing server loader keeps working unchanged.
 * That synthetic cookie is never written to a response. There is no refresh token anywhere: when the access token ends, the
 * view ends. Pure and Edge-safe (WebCrypto only).
 */
import { openPayload, sealPayload, type TicketPayload } from "./ticket";

export const VIEW_AS_SESSION_COOKIE = "view_as_session";
/** The view window of the database (`admin_view_sessions.expires_at`): the cookie never outlives it. */
export const VIEW_AS_SESSION_TTL_MS = 30 * 60_000;

/**
 * A browser silently drops a cookie over about 4 KB, and a sealed token with large metadata passes that. The value is cut into
 * `view_as_session`, `view_as_session.1`, ... The first part keeps the plain name, which the middleware matcher looks for.
 */
const CHUNK_SIZE = 3600;
const MAX_CHUNKS = 5;
export const VIEW_AS_SESSION_COOKIE_NAMES: readonly string[] = Array.from({ length: MAX_CHUNKS }, (_, i) =>
  i === 0 ? VIEW_AS_SESSION_COOKIE : `${VIEW_AS_SESSION_COOKIE}.${i}`,
);

/** The cookies that carry a sealed value, or null when it does not fit in the allowed number of parts. */
export function viewSessionCookieChunks(value: string): { name: string; value: string }[] | null {
  const chunks = VIEW_AS_SESSION_COOKIE_NAMES.slice(0, Math.ceil(value.length / CHUNK_SIZE)).map((name, i) => ({
    name,
    value: value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
  }));
  return value.length <= CHUNK_SIZE * MAX_CHUNKS ? chunks : null;
}

/** The sealed value put back together from its parts. A missing or stale part makes it fail to open. */
export function readViewSessionValue(get: (name: string) => string | undefined): string | undefined {
  let value = "";
  for (const name of VIEW_AS_SESSION_COOKIE_NAMES) {
    const part = get(name);
    if (!part) break;
    value += part;
  }
  return value || undefined;
}

export type ViewSession = { accessToken: string; subject: string; exp: number };

/** `exp` claim of a JWT in milliseconds, or null. Does not verify anything: Auth and the database verify the token. */
export function accessTokenExpiryMs(token: string): number | null {
  const claims = decodeJwtClaims(token);
  return typeof claims?.exp === "number" ? claims.exp * 1000 : null;
}

export function decodeJwtClaims(token: string): Record<string, unknown> | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const bytes = Uint8Array.from(atob(payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
    const json = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    return json && typeof json === "object" ? (json as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Seals the cookie value: valid until the view window or the token's own expiry, whichever is first. Null if the token is unusable. */
export async function sealViewSession(input: { accessToken: string; subject: string }, key: Uint8Array, now = Date.now()): Promise<{ value: string; maxAgeSeconds: number } | null> {
  const tokenExp = accessTokenExpiryMs(input.accessToken);
  if (tokenExp === null) return null;
  const lifetime = Math.min(VIEW_AS_SESSION_TTL_MS, tokenExp - now);
  if (lifetime <= 0) return null;
  return { value: await sealPayload(input, key, "session", lifetime, now), maxAgeSeconds: Math.floor(lifetime / 1000) };
}

/** The live view session in a cookie value, or null for anything missing, forged, altered, expired or sealed for another purpose. */
export async function openViewSession(value: string | null | undefined, key: Uint8Array, now = Date.now()): Promise<ViewSession | null> {
  if (!value) return null;
  const p: TicketPayload | null = await openPayload(value, key, "session", now);
  return p ? { accessToken: p.at, subject: p.subject, exp: p.exp } : null;
}

const b64urlOfText = (text: string): string => {
  let s = "";
  for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** Name of the Supabase Auth cookie of this project (`@supabase/ssr` storage key). */
export function supabaseAuthCookieName(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
}

/**
 * The cookie `@supabase/ssr` expects, built from the access token alone, for the in-flight request ONLY. It carries no refresh
 * token (empty), so the app can never mint a new token from it: an expired token reads as "signed out". The user object is
 * rebuilt from the token's own claims, which Auth issued.
 */
export function syntheticSupabaseCookie(supabaseUrl: string, accessToken: string): { name: string; value: string } | null {
  const claims = decodeJwtClaims(accessToken);
  if (!claims || typeof claims.sub !== "string" || typeof claims.exp !== "number") return null;
  const iat = typeof claims.iat === "number" ? claims.iat : claims.exp - 3600;
  const session = {
    access_token: accessToken,
    refresh_token: "",
    token_type: "bearer",
    expires_in: Math.max(0, claims.exp - Math.floor(Date.now() / 1000)),
    expires_at: claims.exp,
    user: {
      id: claims.sub,
      aud: claims.aud ?? "authenticated",
      role: claims.role ?? "authenticated",
      email: claims.email ?? undefined,
      phone: claims.phone ?? undefined,
      app_metadata: claims.app_metadata ?? {},
      user_metadata: claims.user_metadata ?? {},
      is_anonymous: claims.is_anonymous === true,
      created_at: new Date(iat * 1000).toISOString(),
    },
  };
  return { name: supabaseAuthCookieName(supabaseUrl), value: `base64-${b64urlOfText(JSON.stringify(session))}` };
}

/** True for any cookie that could carry a Supabase session: the view address never trusts one sent by the browser. */
export const isSupabaseAuthCookieName = (name: string): boolean => name.startsWith("sb-");
