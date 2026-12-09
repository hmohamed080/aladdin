/**
 * Admin View-As — the account-kind registry (docs/admin/ADMIN_VIEW_AS_ARCHITECTURE.md §8).
 *
 * The framework (permission, sessions, guard, banner, link scope, read-only rules) knows nothing about any one account
 * kind. Each kind registers ONE definition here: which persona it applies to, and its read-only sections. Adding
 * Showroom later means a new entry plus its readers and `admin_view_*` functions behind the same database gate — no
 * framework change. Only Craftsman is registered today.
 *
 * Pure and client-safe: no server imports.
 */

export const VIEW_AS_KINDS = ["craftsman", "engineer", "showroom"] as const;
export type ViewAsKind = (typeof VIEW_AS_KINDS)[number];

export function isViewAsKind(value: unknown): value is ViewAsKind {
  return typeof value === "string" && (VIEW_AS_KINDS as readonly string[]).includes(value);
}

export type ViewAsSection = {
  /** Stable key (also the i18n key under `admin.viewAs.sections`). */
  readonly key: string;
  /** Path segment under the view base path ("" = the landing/dashboard). */
  readonly segment: string;
};

export type AccountViewDefinition = {
  readonly kind: ViewAsKind;
  /** The subject is a person (`user`) or, for business kinds in future, an organization. */
  readonly subjectType: "user";
  /** `users.primary_account_type` values this kind applies to. */
  readonly accountTypes: readonly string[];
  /** The page the view opens on (one of VIEW_AS_LANDINGS). */
  readonly landing: string;
  /** Read-only sections, in navigation order. */
  readonly sections: readonly ViewAsSection[];
};

export const ACCOUNT_VIEWS: Readonly<Record<ViewAsKind, AccountViewDefinition>> = {
  craftsman: {
    kind: "craftsman",
    subjectType: "user",
    accountTypes: ["installer_technician"],
    landing: "/home/profile",
    sections: [
      { key: "dashboard", segment: "" },
      { key: "profile", segment: "profile" },
      { key: "portfolio", segment: "portfolio" },
      { key: "work", segment: "work" },
      { key: "points", segment: "points" },
      { key: "reviews", segment: "reviews" },
      { key: "settings", segment: "settings" },
    ],
  },
  engineer: {
    kind: "engineer",
    subjectType: "user",
    accountTypes: ["engineer"],
    landing: "/home/profile",
    sections: [
      { key: "profile", segment: "profile" },
      { key: "settings", segment: "settings" },
    ],
  },
  showroom: {
    kind: "showroom",
    subjectType: "user",
    accountTypes: ["showroom_dealer"],
    landing: "/showroom/settings",
    sections: [{ key: "settings", segment: "settings" }],
  },
};

/** The view kind for a persona, or null when no view exists for it (the eye then stays on the normal profile link). */
export function viewKindForAccountType(accountType: string | null | undefined): ViewAsKind | null {
  if (!accountType) return null;
  for (const def of Object.values(ACCOUNT_VIEWS)) {
    if (def.accountTypes.includes(accountType)) return def.kind;
  }
  return null;
}

/** Base path of the read-only view of a user. The ONLY place this URL shape is built. */
export function viewAsBasePath(userId: string): string {
  return `/admin/users/${userId}/view`;
}

/**
 * The link scope: the ONLY way a view-as component builds an internal link. Every href lands under the view's own base
 * path, so navigation can never reach the Admin's own craftsman area (`/home/...`).
 */
export function viewAsHref(userId: string, segment: string): string {
  const base = viewAsBasePath(userId);
  return segment ? `${base}/${segment}` : base;
}
