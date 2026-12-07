// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { REGISTRATION_ORDER } from "@/lib/taxonomy/accounts";
import { AUDIENCE_SLUGS, AUDIENCES, audienceSignUpHref, isChoiceComingSoon } from "@/lib/taxonomy/audiences";
import { AUDIENCE_PAGES } from "../landing/brand/landing-sections";
import { AudiencePage } from "./audience-page";
import { ACCOUNT_DETAILS, AUDIENCE_DIFFERENCE, PLATFORM_ABOUT } from "./platform-copy";
import { Reveal } from "./reveal";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-var", className: "font-cls" }) }));

describe("audience model", () => {
  it("covers the five proposed audiences and only canonical registration choices", () => {
    expect(AUDIENCE_SLUGS).toEqual(["individuals", "companies", "showrooms", "designers-engineers", "professionals"]);
    for (const slug of AUDIENCE_SLUGS) {
      for (const account of AUDIENCES[slug].accounts) expect(REGISTRATION_ORDER, account.choiceKey).toContain(account.choiceKey);
    }
  });

  it("sends each audience to sign-up with its first account type preselected", () => {
    expect(audienceSignUpHref("showrooms")).toBe("/auth/sign-up?type=showroom_dealer");
    expect(audienceSignUpHref("companies")).toBe("/auth/sign-up?type=manufacturer");
    expect(audienceSignUpHref("professionals")).toBe("/auth/sign-up?type=contractor");
  });
});

describe("audience pages", () => {
  it.each(AUDIENCE_SLUGS)("%s renders its intro, how-it-works, FAQ and a browse link", (slug) => {
    const { container, unmount } = render(<AudiencePage slug={slug} />);
    const page = AUDIENCE_PAGES[slug];
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(page.title);
    expect(container.querySelectorAll("details").length).toBe(page.faq.length);
    expect(container.querySelector(`a[href="/market"]`)).not.toBeNull();
    unmount();
  });

  it.each(AUDIENCE_SLUGS)("%s explains the platform and what changes with it", (slug) => {
    const { container, unmount } = render(<AudiencePage slug={slug} />);
    expect(screen.getByRole("heading", { level: 2, name: PLATFORM_ABOUT.title })).toBeTruthy();
    expect(container.querySelectorAll("section[aria-labelledby='aud-about'] li").length).toBe(PLATFORM_ABOUT.pillars.length);
    expect(AUDIENCE_DIFFERENCE[slug].length).toBeGreaterThanOrEqual(3);
    expect(container.querySelectorAll("section[aria-labelledby='aud-diff'] li").length).toBe(AUDIENCE_DIFFERENCE[slug].length);
    unmount();
  });

  it.each(AUDIENCE_SLUGS)("%s explains each of its account types", (slug) => {
    const { container, unmount } = render(<AudiencePage slug={slug} />);
    const accounts = AUDIENCES[slug].accounts;
    const cards = container.querySelectorAll("section[aria-labelledby='aud-accounts'] > ul > li");
    expect(cards.length).toBe(accounts.length);
    for (const a of accounts) {
      expect(ACCOUNT_DETAILS[a.choiceKey], a.choiceKey).toBeDefined();
      expect(container.textContent).toContain(ACCOUNT_DETAILS[a.choiceKey]!.does);
    }
    unmount();
  });

  it("a signed-in visitor is offered the account, never registration", () => {
    const { container } = render(<AudiencePage slug="showrooms" signedIn />);
    expect(container.querySelector('a[href^="/auth/sign-up"]')).toBeNull();
  });

  it.each(AUDIENCE_SLUGS)("%s offers one registration link per open account type, so a visitor can pick their own", (slug) => {
    const { container, unmount } = render(<AudiencePage slug={slug} />);
    const open = AUDIENCES[slug].accounts.filter((a) => !isChoiceComingSoon(a.choiceKey));
    const links = [...container.querySelectorAll('a[href^="/auth/sign-up"]')].map((a) => a.getAttribute("href"));
    expect(links).toEqual(open.map((a) => `/auth/sign-up?type=${a.choiceKey}`));
    unmount();
  });

  it("keeps a revealed block visible when no scroll observer runs (no JavaScript, failed bundle)", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<Reveal className="x">hello</Reveal>);
    expect(container.firstElementChild?.className.trim()).toBe("x");
    vi.unstubAllGlobals();
  });
});
