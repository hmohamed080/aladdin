import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SECRET_NAME_PATTERN,
  isMarketplaceDemoEnabled,
  parsePublicEnv,
  parseServerEnv,
  publicEnvSchema,
  serverEnvSchema,
} from "./index";

const publicKeys = Object.keys(publicEnvSchema.shape);
const serverKeys = Object.keys(serverEnvSchema.shape);

describe("parsePublicEnv", () => {
  it("accepts a valid public environment and defaults APP_ENV to local", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    });
    expect(env.NEXT_PUBLIC_APP_ENV).toBe("local");
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://example.supabase.co");
  });

  it("throws when a required variable is missing", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("throws when the URL is not a valid URL", () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});

/**
 * Deployment contract. These assertions are what make the Worker variables
 * safe to fill in by hand: they enumerate the schemas rather than a maintained
 * list, so adding a variable to the wrong half fails here instead of leaking.
 * See docs/guides/cloudflare-frontend.md.
 */
describe("environment exposure contract", () => {
  it("exposes only NEXT_PUBLIC_-prefixed variables to the browser", () => {
    for (const key of publicKeys) {
      expect(key, `${key} is browser-exposed and must be NEXT_PUBLIC_-prefixed`).toMatch(
        /^NEXT_PUBLIC_/,
      );
    }
  });

  it("never exposes a service-role, database, or secret-shaped name publicly", () => {
    for (const key of publicKeys) {
      expect(
        SECRET_NAME_PATTERN.test(key),
        `${key} is inlined into the client bundle and must not be a credential`,
      ).toBe(false);
    }
  });

  it("keeps every server-only variable out of the NEXT_PUBLIC_ namespace", () => {
    for (const key of serverKeys) {
      expect(key, `${key} is server-only and must not be NEXT_PUBLIC_-prefixed`).not.toMatch(
        /^NEXT_PUBLIC_/,
      );
    }
  });

  it("keeps the service-role key in the server schema", () => {
    expect(serverKeys).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(publicKeys).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("parses a staging-shaped public environment", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_APP_ENV: "staging",
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "staging-anon-key",
    });
    expect(env.NEXT_PUBLIC_APP_ENV).toBe("staging");
    expect(env.NEXT_PUBLIC_SUPPORT_CONTACT).toBeUndefined();
  });

  it("parses a staging server environment that provisions no optional service", () => {
    // The first staging deployment sets neither the service-role key nor the AI
    // service URL; both stay optional so the runtime cannot demand them.
    expect(() => parseServerEnv({})).not.toThrow();
  });

  it("treats blank optional strings from .env files as unset", () => {
    const pub = parsePublicEnv({
      NEXT_PUBLIC_APP_ENV: "",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      NEXT_PUBLIC_SUPPORT_CONTACT: "",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "   ",
      NEXT_PUBLIC_MARKETPLACE_PREVIEW: "",
    });
    expect(pub.NEXT_PUBLIC_APP_ENV).toBe("local");
    expect(pub.NEXT_PUBLIC_SUPPORT_CONTACT).toBeUndefined();
    expect(pub.NEXT_PUBLIC_TURNSTILE_SITE_KEY).toBeUndefined();
    expect(pub.NEXT_PUBLIC_MARKETPLACE_PREVIEW).toBeUndefined();

    const srv = parseServerEnv({
      SUPABASE_SERVICE_ROLE_KEY: "",
      AI_SERVICE_URL: "",
      AUTH_PASSWORD_PREVIEW_GRANT_SECRET: "",
      TURNSTILE_SECRET_KEY: "",
      TURNSTILE_ALLOWED_HOSTNAMES: "",
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      APP_PUBLIC_ORIGIN: "",
    });
    expect(srv.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
    expect(srv.AI_SERVICE_URL).toBeUndefined();
    expect(srv.AUTH_PASSWORD_PREVIEW_GRANT_SECRET).toBeUndefined();
  });
});

describe("Marketplace sample content", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["development", "local", "true", true],
    ["production", "staging", "true", true],
    ["production", "production", "true", false],
    ["production", "local", "true", false],
    ["production", "", "true", false],
    ["production", "staging", "", false],
    ["development", "local", "1", false],
  ])("build %s, app env '%s', flag '%s' -> %s", (node, app, flag, shown) => {
    vi.stubEnv("NODE_ENV", node);
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", app);
    vi.stubEnv("NEXT_PUBLIC_MARKETPLACE_DEMO", flag);
    expect(isMarketplaceDemoEnabled()).toBe(shown);
  });
});
