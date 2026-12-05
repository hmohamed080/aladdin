/**
 * The Admin dashboard's two status distributions, counted exactly as the Users and Organizations directory tabs count
 * (`counts` of `admin_users_directory` / `admin_organizations_list`), so a bar never disagrees with the tab of the same
 * name. `other` is whatever the directory lists under All only, so the bars always add up to the All total.
 */
export type StatusTabCounts = { all: number; verified: number; pending: number; suspended: number; rejected: number };

export type StatusBreakdownKey = "verified" | "pending" | "suspended" | "rejected" | "other";

export function dashboardStatusBreakdown(counts: StatusTabCounts): { key: StatusBreakdownKey; value: number }[] {
  const { all, verified, pending, suspended, rejected } = counts;
  return [
    { key: "verified", value: verified },
    { key: "pending", value: pending },
    { key: "suspended", value: suspended },
    { key: "rejected", value: rejected },
    { key: "other", value: Math.max(0, all - verified - pending - suspended - rejected) },
  ];
}
