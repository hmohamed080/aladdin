import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { isViewAsEnabled, readViewAsOrigin, readViewAsTicketKey } from "@/lib/env/view-as";
import { can } from "@/lib/permissions/admin";
import { endViewAsAuthSession, issueViewAsSession } from "@/lib/supabase/admin-server";
import { VIEW_AS_ENTER_PATH } from "@/lib/admin/view-as/impersonation";
import { ACCOUNT_VIEWS, isViewAsKind, type ViewAsKind } from "@/lib/admin/view-as/registry";
import { sealTicket } from "@/lib/admin/view-as/ticket";
import { loadAdminAccess } from "@/server/authorization/admin";
import { parseViewAsSession } from "@/server/view-as/guard";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTML = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

const refuse = (status: number) => {
  // This opens in a new tab: a bare 404 tells the admin nothing, so say what happened (no account details, no reason).
  const page =
    `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Aladdin</title></head>` +
    `<body style="font-family:system-ui,sans-serif;padding:3rem;max-width:36rem;margin:auto"><h1 style="font-size:1.25rem">تعذّر فتح عرض هذا الحساب</h1>` +
    `<p>لا يمكن فتح هذا الحساب للقراءة فقط الآن. يمكنك إغلاق هذه النافذة.</p>` +
    `<p dir="ltr">This account can't be opened in a read-only view right now. You can close this tab.</p></body></html>`;
  const res = new NextResponse(page, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
};

/**
 * Open the audited, read-only view of an account — the ONLY place one is started (ADR-0039).
 *
 * A deliberate same-origin POST from the eye (which opens a NEW tab). It refuses a cross-site request by `Origin` and
 * `Sec-Fetch-Site`. The database judges everything else in `admin_view_as_begin` (permission, subject eligibility and rank, one
 * live view per admin and subject, one audit row per NEW view); any refusal is the same 404.
 *
 * Then the server issues a real Auth session for the subject (service role, never exposed), binds it to the audited view
 * (`admin_view_as_attach_session`: from then on the database keeps it READ ONLY and ends it with the view), and seals its
 * tokens into a one-minute ticket that the new tab posts to the VIEW address. The Admin's own session is never touched: the
 * admin tab stays signed in as the administrator, and the viewed account's session exists only on the view address.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewOrigin = readViewAsOrigin();
  const ticketKey = readViewAsTicketKey();
  if (!isViewAsEnabled() || !viewOrigin || !ticketKey || !UUID.test(id)) return refuse(404);
  if (viewOrigin.host === request.nextUrl.host) return refuse(404);

  const origin = request.headers.get("origin");
  if (origin !== request.nextUrl.origin) return refuse(403);
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return refuse(403);

  const supabase = await getServerSupabase();
  // One view at a time: the view address keeps a single login per browser, so a new view replaces every view this admin still
  // has open (their old sessions are refused from then on). A no-op for anyone who is not an admin, so it runs alongside the
  // permission check instead of after it.
  // The kind comes from the eye; it only chooses which classification the database checks (it can not widen anything).
  const form = await request.formData().catch(() => null);
  const requestedKind = form?.get("kind");
  const kind: ViewAsKind = isViewAsKind(requestedKind) ? requestedKind : "craftsman";
  // The organization whose row was clicked: only which of the account's OWN businesses the view opens on. The app honours it
  // solely when the viewed account belongs to it, so it can not widen anything either.
  const requestedOrg = form?.get("org");
  const org = typeof requestedOrg === "string" && UUID.test(requestedOrg) ? requestedOrg : undefined;
  const [access] = await Promise.all([loadAdminAccess(), supabase.rpc("admin_view_as_end_all")]);
  if (!access.isStaff || !can(access, "users.view_as")) return refuse(404);
  const { data, error } = await supabase.rpc("admin_view_as_begin", { p_subject: id, p_kind: kind });
  const view = error ? null : parseViewAsSession(data);
  if (!view || view.subjectUserId !== id) return refuse(404);

  const issued = await issueViewAsSession(id);
  const bound = issued
    ? await supabase.rpc("admin_view_as_attach_session", {
        p_subject: id,
        p_kind: kind,
        p_subject_auth_session: issued.authSessionId,
      })
    : null;
  if (!issued || !bound || bound.error || bound.data !== true) {
    // Nothing reached the browser. Close the audited view and any session that was issued.
    if (issued) await endViewAsAuthSession(issued.accessToken);
    await supabase.rpc("admin_view_as_end", { p_subject: id, p_kind: kind });
    return refuse(404);
  }

  const ticket = await sealTicket({ accessToken: issued.accessToken, subject: id, landing: ACCOUNT_VIEWS[kind].landing, org }, ticketKey);
  const action = new URL(VIEW_AS_ENTER_PATH, viewOrigin).toString();
  const body =
    `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>…</title></head><body>` +
    `<form id="f" method="post" action="${action}"><input type="hidden" name="ticket" value="${ticket}">` +
    `<noscript><button type="submit">Continue</button></noscript></form>` +
    `<script>document.getElementById("f").submit()</script></body></html>`;
  return new NextResponse(body, { status: 200, headers: HTML });
}
