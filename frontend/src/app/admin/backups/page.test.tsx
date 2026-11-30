import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "@/lib/i18n/translate";
import { I18nProvider } from "@/lib/i18n/provider";
import type { BackupSettings } from "@/server/queries/admin-backups";
import AdminBackupsPage from "./page";

const mocks = vi.hoisted(() => ({ save: vi.fn(), status: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "en" }) }) }));
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: async () => ({}) }));
vi.mock("@/lib/env/backups", () => ({ readBackupGithubEnv: () => ({ BACKUP_GITHUB_REPO: "owner/repo" }) }));
vi.mock("@/lib/permissions/admin", () => ({ can: () => true }));
vi.mock("@/server/authorization/admin", () => ({ requireAdminRoute: async () => ({}) }));
vi.mock("@/server/queries/admin-backups", () => ({ loadBackupStatus: mocks.status, loadBackupRuns: async () => null }));
vi.mock("@/server/actions/admin-backups", () => ({ saveBackupScheduleAction: mocks.save }));
// The page's other parts have their own tests; here only the page and its schedule form are real.
vi.mock("@/features/admin/parts", () => ({ AdminHeader: () => null, StatTile: () => null }));
vi.mock("@/features/admin/backups/backup-run-dialog", () => ({ BackupRunDialog: () => null, BackupRefreshButton: () => null }));
vi.mock("@/features/admin/backups/backup-history", () => ({ BackupHistory: () => null }));

const t = createTranslator("en");

const status = (settings: Partial<BackupSettings>) => ({
  initialized: true,
  environment: "acceptance",
  settings: {
    acceptance_schedule: "weekly",
    production_enabled: false,
    production_restore_schedule_enabled: false,
    schedule_time: "01:30:00",
    schedule_weekday: 0,
    paused_until: null,
    version: 2,
    updated_at: null,
    updated_by: null,
    ...settings,
  },
  latest: { backup: null, restore_test: null, last_failure: null },
  runs: [],
});

const page = async (): Promise<ReactNode> => (
  <I18nProvider locale="en" dir="ltr">
    {await AdminBackupsPage({ searchParams: Promise.resolve({}) })}
  </I18nProvider>
);

const field = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement;
const pressSave = () => fireEvent.click(screen.getByRole("button", { name: t("backups.schedule.save") }));

beforeEach(() => {
  mocks.save.mockReset();
  mocks.status.mockReset();
  mocks.status.mockResolvedValue(status({}));
});
afterEach(cleanup);

describe("AdminBackupsPage schedule save", () => {
  it("keeps the success message when the page comes back with the new version, and shows the saved values", async () => {
    mocks.save.mockResolvedValue({ ok: true, code: "backups.done.saved" });
    const view = render(await page());
    pressSave();
    await screen.findByText(t("backups.done.saved"));

    // What the server sends back after revalidating: the next version with the saved values.
    mocks.status.mockResolvedValue(status({ version: 3, acceptance_schedule: "daily", schedule_time: "03:15:00" }));
    view.rerender(await page());

    expect(field("version").value).toBe("3");
    expect(field("acceptance_schedule").value).toBe("daily");
    expect(field("schedule_time").value).toBe("03:15");
    expect(screen.getByTestId("backup-schedule-message").textContent).toBe(t("backups.done.saved"));
  });

  it("submits the new version on the next save", async () => {
    mocks.save.mockResolvedValue({ ok: true, code: "backups.done.saved" });
    const view = render(await page());
    mocks.status.mockResolvedValue(status({ version: 3 }));
    view.rerender(await page());
    pressSave();
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect((mocks.save.mock.calls[0]?.[1] as FormData).get("version")).toBe("3");
  });
});
