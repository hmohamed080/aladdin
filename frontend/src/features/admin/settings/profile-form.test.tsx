import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n/provider";
import { en } from "@/lib/i18n/messages/en";

const setName = vi.fn();
const setPhone = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/server/actions/profile-identity", () => ({
  setDisplayNameAction: (...a: unknown[]) => setName(...a),
  setPhoneAction: (...a: unknown[]) => setPhone(...a),
}));

const { AdminProfileForm } = await import("./profile-form");
const S = en.admin.preview.settings;

function mount() {
  render(
    <I18nProvider locale="en" dir="ltr">
      <AdminProfileForm displayName="Admin" phoneCountryIso2="EG" phoneNational="1012345678" phoneLocked={false}>
        <span />
      </AdminProfileForm>
    </I18nProvider>,
  );
}
const save = () => fireEvent.click(screen.getByRole("button", { name: S.saveProfile }));

describe("AdminProfileForm", () => {
  beforeEach(() => {
    setName.mockReset().mockResolvedValue({ ok: true });
    setPhone.mockReset().mockResolvedValue({ ok: true });
  });
  afterEach(cleanup);

  it("saves the name and leaves an untouched phone alone", async () => {
    mount();
    fireEvent.change(screen.getByLabelText(S.fullName), { target: { value: "New name" } });
    save();
    await screen.findByText(S.saved);
    expect((setName.mock.calls[0]?.[1] as FormData).get("displayName")).toBe("New name");
    expect(setPhone).not.toHaveBeenCalled();
  });

  it("shows the server refusal and does not report success", async () => {
    setName.mockResolvedValue({ ok: false, code: "profileIdentity.displayName.error" });
    mount();
    save();
    await waitFor(() => expect(screen.getByText(en.profileIdentity.displayName.error)).toBeTruthy());
    expect(screen.queryByText(S.saved)).toBeNull();
  });

  it("refuses an emptied phone instead of reporting it saved", () => {
    mount();
    fireEvent.change(screen.getByDisplayValue("1012345678"), { target: { value: "" } });
    save();
    expect(screen.getByText(en.profileIdentity.phone.error)).toBeTruthy();
    expect(setName).not.toHaveBeenCalled();
    expect(screen.queryByText(S.saved)).toBeNull();
  });

  it("refuses an empty name without calling the server", () => {
    mount();
    fireEvent.change(screen.getByLabelText(S.fullName), { target: { value: "  " } });
    save();
    expect(screen.getByText(en.profileIdentity.displayName.error)).toBeTruthy();
    expect(setName).not.toHaveBeenCalled();
  });
});
