import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { gtmBootstrap } from "./gtm";

const ORIGIN = "https://aladdindecore.com";

/** Runs the inline script against a minimal fake browser. */
function boot(path: string, referrer = "") {
  const scripts: string[] = [];
  const popstate: (() => void)[] = [];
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
    referrer,
    createElement: () => ({ src: "", async: false }),
    head: { appendChild: (el: { src: string }) => scripts.push(el.src) },
  };
  runInNewContext(gtmBootstrap("GTM-TEST123", "G-TEST123")!, { window, document, location, history, URL });
  return {
    scripts,
    disabled: () => window["ga-disable-G-TEST123"] === true,
    push: (url: string) => history.pushState(null, "", url),
    replace: (url: string) => history.replaceState(null, "", url),
    pop: (url: string) => {
      go(url);
      popstate.forEach((fn) => fn());
    },
  };
}

describe("gtmBootstrap", () => {
  it.each(["/", "/market", "/market/products/oak-door", "/market/sellers/acme", "/legal/privacy"])(
    "loads GTM once on the public page %s",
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
    expect(boot("/", `${ORIGIN}/auth/invite/secret-token`).scripts).toEqual([]);
  });

  it("ignores another site's referrer", () => {
    expect(boot("/", "https://www.google.com/search").scripts).toHaveLength(1);
  });

  it.each([undefined, "", "G-ABC123", "GTM-x');alert(1)//"])("renders nothing for the container id %s", (id) => {
    expect(gtmBootstrap(id, "G-TEST123")).toBeNull();
  });
});
