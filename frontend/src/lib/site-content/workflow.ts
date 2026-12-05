/**
 * The publishing workflow of an editable page (Change Proposal §13): Draft → Review → Approve → Publish, with scheduling
 * and rollback. Pure rules, no I/O: the database function that stores a version must apply the SAME transitions and the
 * same "approver is not the author" rule, because this file is a convenience for the UI and never the gate.
 */
export const VERSION_STATUSES = ["draft", "in_review", "approved", "published", "archived"] as const;
export type VersionStatus = (typeof VERSION_STATUSES)[number];

export const EDITOR_ACTIONS = ["submit", "approve", "reject", "publish", "rollback", "archive"] as const;
export type EditorAction = (typeof EDITOR_ACTIONS)[number];

/** What each actor may do. `editor` writes and submits; `approver` reviews; `publisher` ships. A person may hold several. */
export type EditorRole = "editor" | "approver" | "publisher";

const TRANSITIONS: Record<EditorAction, { from: readonly VersionStatus[]; to: VersionStatus; role: EditorRole }> = {
  submit: { from: ["draft"], to: "in_review", role: "editor" },
  approve: { from: ["in_review"], to: "approved", role: "approver" },
  reject: { from: ["in_review", "approved"], to: "draft", role: "approver" },
  publish: { from: ["approved"], to: "published", role: "publisher" },
  rollback: { from: ["archived"], to: "published", role: "publisher" },
  archive: { from: ["published", "draft"], to: "archived", role: "publisher" },
};

export type TransitionInput = { status: VersionStatus; action: EditorAction; roles: readonly EditorRole[]; actorId: string; authorId: string };
export type TransitionResult = { ok: true; next: VersionStatus } | { ok: false; reason: "invalid_state" | "forbidden" | "self_approval" };

export function transition({ status, action, roles, actorId, authorId }: TransitionInput): TransitionResult {
  const rule = TRANSITIONS[action];
  if (!rule.from.includes(status)) return { ok: false, reason: "invalid_state" };
  if (!roles.includes(rule.role)) return { ok: false, reason: "forbidden" };
  // Four eyes: the person who wrote a version never approves it.
  if (action === "approve" && actorId === authorId) return { ok: false, reason: "self_approval" };
  return { ok: true, next: rule.to };
}

/** Actions the UI may offer for a version, given who is looking. */
export function availableActions(status: VersionStatus, roles: readonly EditorRole[], actorId: string, authorId: string): EditorAction[] {
  return EDITOR_ACTIONS.filter((action) => transition({ status, action, roles, actorId, authorId }).ok);
}

/** A scheduled publish is valid only for an approved version and a future instant. */
export function canSchedule(status: VersionStatus, publishAt: string, now: Date): boolean {
  const at = Date.parse(publishAt);
  return status === "approved" && !Number.isNaN(at) && at > now.getTime();
}
