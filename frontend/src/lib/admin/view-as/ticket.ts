/**
 * The one-minute hand-off ticket (ADR-0039). The admin address cannot give the view address a session through a cookie
 * (cookies are per host), so it seals the viewed session's tokens into a ticket that the browser carries, in a form POST body,
 * to the view address. Sealed with AES-256-GCM, so the browser, a proxy or a log can neither read nor alter it; valid for
 * 60 seconds. Pure WebCrypto: runs on the Node and Edge runtimes alike.
 */

export const TICKET_TTL_MS = 60_000;

export type TicketPayload = { v: 1; at: string; rt: string; subject: string; exp: number; landing?: string };

const b64url = (bytes: Uint8Array): string => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (s: string): Uint8Array => {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};
const importKey = (key: Uint8Array) => crypto.subtle.importKey("raw", key as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);

export async function sealTicket(input: { accessToken: string; refreshToken: string; subject: string; landing?: string }, key: Uint8Array, now = Date.now()): Promise<string> {
  const payload: TicketPayload = { v: 1, at: input.accessToken, rt: input.refreshToken, subject: input.subject, exp: now + TICKET_TTL_MS, ...(input.landing ? { landing: input.landing } : {}) };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(key), new TextEncoder().encode(JSON.stringify(payload))));
  const out = new Uint8Array(iv.length + cipher.length);
  out.set(iv, 0);
  out.set(cipher, iv.length);
  return b64url(out);
}

/** The payload, or null for anything that is not a valid, unexpired ticket sealed with this key. Never throws. */
export async function openTicket(ticket: string, key: Uint8Array, now = Date.now()): Promise<TicketPayload | null> {
  try {
    const bytes = fromB64url(ticket);
    if (bytes.length < 13) return null;
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, await importKey(key), bytes.slice(12));
    const p = JSON.parse(new TextDecoder().decode(plain)) as Partial<TicketPayload>;
    if (p.v !== 1 || typeof p.at !== "string" || typeof p.rt !== "string" || typeof p.subject !== "string" || typeof p.exp !== "number") return null;
    return p.exp > now ? (p as TicketPayload) : null;
  } catch {
    return null;
  }
}
