import { z } from "zod";

/**
 * Admin "View as account" kill switch (docs/admin/ADMIN_VIEW_AS_ARCHITECTURE.md §11).
 *
 * Server-only and OFF by default: when false the eye control is hidden and every view-as route answers 404, whatever
 * the database permissions say. It is a rollout switch, never an authorization: the database still decides who may view.
 */
export const viewAsEnvSchema = z.object({
  ADMIN_VIEW_AS_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

export type ViewAsEnv = z.infer<typeof viewAsEnvSchema>;

export function readViewAsEnv(): ViewAsEnv {
  return viewAsEnvSchema.parse({ ADMIN_VIEW_AS_ENABLED: process.env.ADMIN_VIEW_AS_ENABLED || undefined });
}

/** True only when the feature is explicitly switched on. A malformed value fails closed (disabled). */
export function isViewAsEnabled(): boolean {
  try {
    return readViewAsEnv().ADMIN_VIEW_AS_ENABLED;
  } catch {
    return false;
  }
}

/**
 * Where a viewed account opens (ADR-0039): a SEPARATE web address that serves this same app. Browser cookies are per host, so
 * the Admin stays signed in on the admin address while the viewed account's session lives only on this one. In production it
 * is a second domain pointing at the same Worker (for example `https://view.example.com`); locally it can be
 * `http://127.0.0.1:3000` next to `http://localhost:3000`. Null (unset or malformed) means "no view address": viewing is off.
 */
export function readViewAsOrigin(): URL | null {
  const raw = process.env.VIEW_AS_ORIGIN;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? new URL(url.origin) : null;
  } catch {
    return null;
  }
}

/** True when a request's Host header is the view address. */
export function isViewAsHost(host: string | null | undefined): boolean {
  const origin = readViewAsOrigin();
  return Boolean(origin && host && host.toLowerCase() === origin.host.toLowerCase());
}

/** The 32-byte key that seals the one-minute hand-off ticket (base64). Null unless it decodes to exactly 32 bytes. */
export function readViewAsTicketKey(): Uint8Array | null {
  const raw = process.env.VIEW_AS_TICKET_KEY;
  if (!raw) return null;
  try {
    const bytes = Uint8Array.from(atob(raw.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    return bytes.length === 32 ? bytes : null;
  } catch {
    return null;
  }
}
