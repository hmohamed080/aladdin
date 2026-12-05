// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { REGISTRATION_ORDER } from "@/lib/taxonomy/accounts";
import { AUDIENCE_SLUGS, AUDIENCES, audienceSignUpHref } from "@/lib/taxonomy/audiences";
import { AUDIENCE_PAGES } from "../landing-brand/landing-sections";
import { AudiencePage } from "./audience-page";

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
  it.each(AUDIENCE_SLUGS)("%s renders its intro, how-it-works, FAQ and a preselecting sign-up link", (slug) => {
    const { container, unmount } = render(<AudiencePage slug={slug} />);
    const page = AUDIENCE_PAGES[slug];
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(page.title);
    expect(container.querySelectorAll("details").length).toBe(page.faq.length);
    expect(container.querySelector(`a[href^="/auth/sign-up?type="]`)).not.toBeNull();
    unmount();
  });

  it("a signed-in visitor is offered the account, never registration", () => {
    const { container } = render(<AudiencePage slug="showrooms" signedIn />);
    expect(container.querySelector('a[href^="/auth/sign-up"]')).toBeNull();
  });
});
