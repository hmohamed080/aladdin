import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { gtmBootstrap, isPublicAnalyticsPath } from "./gtm";

const ORIGIN = "https://aladdindecore.com";
const GRANTED = "aladdin_analytics_consent=granted";

/** Runs the inline script against a minimal fake browser with a real-ish cookie jar. */
function boot(path: string, opts: { referrer?: string; cookie?: string } = {}) {
  const scripts: string[] = [];
  const popstate: (() => void)[] = [];
  const jar = new Map<string, string>();
  for (const pair of (opts.cookie ?? GRANTED).split("; ").filter(Boolean)) {
    const [name = "", ...rest] = pair.split("=");
    jar.set(name, rest.join("="));
  }
  const location = new URL(path, ORIGIN);
  const go = (url?: string | null) => {
    if (url) location.href = new URL(url, location.href).href;
  };
  const window: Record<string, unknown> = {
    addEventListener: (_: string, fn: () => void) => popstate.push(fn),
  };
  const history = {
    pushState: (_s: unknown, _t: string, url?: string) => go(url),
    replaceState: (_s: unknown, _t: string, url?: string) => go(url),
  };
  const document = {
    referrer: opts.referrer ?? "",
    createElement: () => ({ src: "", async: false }),
    head: { appendChild: (el: { src: string }) => scripts.push(el.src) },
  };
  Object.defineProperty(document, "cookie", {
    get: () => [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
    set: (assignment: string) => {
      const [pair = "", ...attrs] = assignment.split("; ");
      const [name = "", ...rest] = pair.split("=");
      if (attrs.includes("Max-Age=0")) jar.delete(name);
      else jar.set(name, rest.join("="));
    },
  });
  runInNewContext(gtmBootstrap("GTM-TEST123", "G-TEST123")!, { window, document, location, history, URL });
  return {
    scripts,
    jar,
    disabled: () => window["ga-disable-G-TEST123"] === true,
    consent: (value: string) => (window.__aladdinAnalyticsConsent as (v: string) => void)(value),
    push: (url: string) => history.pushState(null, "", url),
    replace: (url: string) => history.replaceState(null, "", url),
    pop: (url: string) => {
      go(url);
      popstate.forEach((fn) => fn());
    },
  };
}

describe("gtmBootstrap", () => {
  it.each(["/", "/market", "/market/oak-door/p", "/market/interior_door", "/market/interior_door/apple/samsung", "/market/apple", "/market/acme", "/legal/privacy"])(
    "loads GTM once on the public page %s when consent was granted",
    (path) => {
      const page = boot(path);
      expect(page.scripts).toEqual(["https://www.googletagmanager.com/gtm.js?id=GTM-TEST123"]);
      expect(page.disabled()).toBe(false);
    },
  );

  it.each([
    "/auth/invite/secret-token",
    "/admin/users",
    "/settings/contact-email/confirm?token=abc",
    "/showroom/verification",
    "/market/orders/123",
    "/market/returns/new",
    "/market/wishlist",
    "/market/checkout/confirmed",
    "/market/checkout",
    "/p/some-profile",
    "/marketing-unknown",
  ])("never loads GTM on %s", (path) => {
    expect(boot(path).scripts).toEqual([]);
  });

  it("treats an unlisted landing page as private, even after moving to a public one", () => {
    const page = boot("/not-listed");
    page.push("/market");
    expect(page.scripts).toEqual([]);
  });

  it.each(["push", "replace", "pop"] as const)(
    "turns tracking off for the rest of the document after a private %s navigation",
    (how) => {
      const page = boot("/");
      page[how]("/auth/invite/secret-token");
      expect(page.disabled()).toBe(true);
      page.push("/market");
      expect(page.disabled()).toBe(true);
    },
  );

  it("stays on across public navigations and URL-less history updates", () => {
    const page = boot("/");
    page.push("/market");
    page.replace("?q=door");
    expect(page.disabled()).toBe(false);
    expect(page.scripts).toHaveLength(1);
  });

  it("does not load when the same-origin referrer is a private page", () => {
    expect(boot("/", { referrer: `${ORIGIN}/auth/invite/secret-token` }).scripts).toEqual([]);
  });

  it("ignores another site's referrer", () => {
    expect(boot("/", { referrer: "https://www.google.com/search" }).scripts).toHaveLength(1);
  });

  it.each([undefined, "", "G-ABC123", "GTM-x');alert(1)//"])("renders nothing for the container id %s", (id) => {
    expect(gtmBootstrap(id, "G-TEST123")).toBeNull();
  });
});

describe("consent", () => {
  it.each([
    ["no cookie", ""],
    ["denied", "aladdin_analytics_consent=denied"],
    ["a garbage value", "aladdin_analytics_consent=maybe"],
  ])("loads nothing and keeps Analytics disabled with %s", (_label, cookie) => {
    const page = boot("/market", { cookie });
    expect(page.scripts).toEqual([]);
    expect(page.disabled()).toBe(true);
  });

  it("starts tracking without a reload when the visitor accepts on a public page", () => {
    const page = boot("/market", { cookie: "" });
    page.consent("granted");
    page.consent("granted");
    expect(page.scripts).toHaveLength(1);
    expect(page.jar.get("aladdin_analytics_consent")).toBe("granted");
    expect(page.disabled()).toBe(false);
  });

  it("keeps tracking off when consent is granted after a private page was shown", () => {
    const page = boot("/market", { cookie: "" });
    page.push("/auth/sign-in");
    page.consent("granted");
    expect(page.scripts).toEqual([]);
    expect(page.disabled()).toBe(true);
  });

  it("withdrawing switches Analytics off and removes its cookies", () => {
    const page = boot("/market", { cookie: `${GRANTED}; _ga=GA1; _ga_TEST123=GS1; _gid=x; theme=dark` });
    page.consent("denied");
    expect(page.disabled()).toBe(true);
    expect(page.jar.get("aladdin_analytics_consent")).toBe("denied");
    expect([...page.jar.keys()].sort()).toEqual(["aladdin_analytics_consent", "theme"]);
  });

  it("can be granted again after a withdrawal, loading once", () => {
    const page = boot("/market");
    page.consent("denied");
    page.consent("granted");
    page.consent("granted");
    expect(page.disabled()).toBe(false);
    expect(page.scripts).toHaveLength(1);
  });

  it("ignores any value other than granted or denied", () => {
    const page = boot("/market", { cookie: "" });
    page.consent("yes");
    expect(page.jar.has("aladdin_analytics_consent")).toBe(false);
    expect(page.scripts).toEqual([]);
  });
});

describe("isPublicAnalyticsPath", () => {
  it.each([["/", true], ["/market", true], ["/legal/privacy", true], ["/admin", false], ["/auth/sign-in", false]])(
    "%s -> %s",
    (path, expected) => expect(isPublicAnalyticsPath(path)).toBe(expected),
  );
});
