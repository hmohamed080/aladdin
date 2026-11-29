-- Forward-fix "marketplace-notes": restore what 20261129090001_marketplace_acceptance_notes.sql changed.
-- NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted database, through the Supabase migration path
-- as a NEW migration (never the SQL Editor), and only if the migration must be undone. The deployed frontend works with and without it.
--
-- Restores the 4 replaced functions to their previous definitions (pg_get_functiondef read on the scratch pre-state at 267; same signatures, so grants are
-- unchanged) and the notification CHECK constraint, drops the new internal helper and deletes the new notification template.
-- NOT undone, because it is data: notifications written meanwhile keep their text.
-- SAFETY: RAISES (nothing is changed) after a later migration, once a notification of the new kind exists, once the new template was edited, or once another
-- function uses the helper. Idempotent. Generated and proved by scripts/hosted-db/marketplace-notes-scratch-proof.mjs.
begin;

do $guard$
declare
  n bigint;
begin
  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129090001';
  if n <> 0 then raise exception 'marketplace-notes forward-fix refused: % later migration(s) are applied', n; end if;
  select count(*) into n from public.notifications where event_type = 'marketplace.return.cancelled';
  if n <> 0 then raise exception 'marketplace-notes forward-fix refused: % notification(s) of the new kind were written', n; end if;
  select count(*) into n from public.notification_templates where key = 'marketplace.return.cancelled' and (version > 1 or updated_by is not null);
  if n <> 0 then raise exception 'marketplace-notes forward-fix refused: the new notification template was edited'; end if;
  select count(*) into n from pg_proc p where p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
    and p.proname not in ('marketplace_return_decision_final', 'marketplace_return_actions', 'marketplace_return_complaint_file')
    and position('app.marketplace_return_decision_final(' in p.prosrc) > 0;
  if n <> 0 then raise exception 'marketplace-notes forward-fix refused: % other function(s) use app.marketplace_return_decision_final', n; end if;
end
$guard$;

-- app.marketplace_order_notify(uuid,text,jsonb)
CREATE OR REPLACE FUNCTION app.marketplace_order_notify(p_order uuid, p_event text, p_vars jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  o public.marketplace_orders;
  v_key text := 'marketplace.order.' || p_event;
  v_vars jsonb;
  v_ar jsonb;
  v_en jsonb;
begin
  -- an event without a template yet (timers and complaints belong to PR 14) is skipped, never an error
  if not exists (select 1 from public.notification_templates t where t.key = v_key) then
    return;
  end if;
  select * into o from public.marketplace_orders where id = p_order;
  v_vars := jsonb_build_object('order_number', o.order_number,
    'showroom_name', (select org.name from public.organizations org where org.id = o.seller_organization_id),
    'delivery_date', case when o.delivery_estimate_earliest is null then ''
                          when o.delivery_estimate_earliest = o.delivery_estimate_latest then to_char(o.delivery_estimate_latest, 'YYYY-MM-DD')
                          else to_char(o.delivery_estimate_earliest, 'YYYY-MM-DD') || ' - ' || to_char(o.delivery_estimate_latest, 'YYYY-MM-DD') end,
    'buyer_name', o.buyer_name,
    'tracking_number', coalesce((select sh.tracking_number from public.marketplace_order_shipments sh where sh.order_id = o.id), ''),
    'hours_left', case p_event when 'receipt_disputed' then '48' else '' end);
  v_ar := jsonb_build_object('delivery_date', app.marketplace_date_range(o.delivery_estimate_earliest, o.delivery_estimate_latest, true), 'message', coalesce(p_vars ->> 'message_ar', ''),
                             'total', app.marketplace_money(o.total_egp, true));
  v_en := jsonb_build_object('delivery_date', app.marketplace_date_range(o.delivery_estimate_earliest, o.delivery_estimate_latest, false), 'message', coalesce(p_vars ->> 'message_en', ''),
                             'total', app.marketplace_money(o.total_egp, false));
  if p_event in ('placed', 'cancelled_by_buyer', 'receipt_resubmitted', 'reminder_seller_start') then
    perform app.marketplace_notify_order_managers(o.id, v_key, v_vars, v_ar, v_en);
  else
    perform app.notify_from_template(o.buyer_user_id, null, v_key, 'marketplace_order', o.id, '/market/orders/' || o.id, v_vars, v_ar, v_en);
  end if;
end;
$function$;

-- app.marketplace_return_actions(uuid,text)
CREATE OR REPLACE FUNCTION app.marketplace_return_actions(p_return uuid, p_for text)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  v_refund public.marketplace_order_refunds;
  v_out text[] := '{}';
  v_complain boolean;
begin
  select * into r from public.marketplace_return_requests where id = p_return;
  if not found then
    return v_out;
  end if;
  select * into v_refund from public.marketplace_order_refunds where return_id = r.id;
  v_complain := not r.in_admin_queue and r.status in ('rejected', 'approved', 'in_transit', 'received');
  if p_for = 'buyer' then
    if r.status = 'requested' then v_out := array_append(v_out, 'cancel'); end if;
    if r.status = 'approved' then v_out := array_append(v_out, 'mark_shipped'); end if;
    if v_refund.state = 'sent' then v_out := array_append(v_out, 'confirm_refund'); end if;
    if v_complain then v_out := array_append(v_out, 'file_complaint'); end if;
  elsif p_for = 'seller' then
    if r.status = 'requested' then
      v_out := v_out || array['approve', 'reject'];
      if r.remedy = 'refund' then v_out := array_append(v_out, 'propose_partial'); end if;
    elsif r.status in ('approved', 'in_transit') then v_out := array_append(v_out, 'receive');
    elsif r.status = 'received' and r.remedy = 'refund' and v_refund.id is null then v_out := array_append(v_out, 'record_refund');
    elsif r.status = 'received' and r.remedy = 'exchange' then v_out := array_append(v_out, 'fulfil_exchange');
    end if;
    if v_complain then v_out := array_append(v_out, 'file_complaint'); end if;
  elsif p_for = 'admin' and r.in_admin_queue then
    if r.status in ('requested', 'approved', 'in_transit', 'received') and r.escalated_reason is distinct from 'refund_unconfirmed' then v_out := array_append(v_out, 'remind_seller'); end if;
    if r.status in ('requested', 'rejected')
       or (r.status = 'approved' and r.partial_refund_egp is not null and r.escalated_reason = 'complaint') then
      v_out := v_out || array['approve', 'reject'];
    end if;
  end if;
  return v_out;
end;
$function$;

-- public.marketplace_buyer_return_cancel(uuid)
CREATE OR REPLACE FUNCTION public.marketplace_buyer_return_cancel(p_return_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
begin
  select * into r from public.marketplace_return_requests where id = p_return_id and buyer_user_id = (select auth.uid()) for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  if r.status = 'cancelled' then
    return app.marketplace_return_doc(r.id, 'buyer');
  end if;
  if r.status <> 'requested' then
    raise exception 'mp:invalid_transition' using errcode = '23514';
  end if;
  update public.marketplace_return_requests set status = 'cancelled', closed_at = now(), in_admin_queue = false where id = r.id;
  perform app.marketplace_timer_close('return', r.id, 'return_seller_response', 'cancel_by_buyer');
  perform app.marketplace_return_event(r.id, 'cancelled', r.status, 'cancelled', 'buyer', null);
  return app.marketplace_return_doc(r.id, 'buyer');
end;
$function$;

-- public.marketplace_return_complaint_file(uuid,text)
CREATE OR REPLACE FUNCTION public.marketplace_return_complaint_file(p_return_id uuid, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  v_role text := app.marketplace_return_role(p_return_id);
begin
  if v_role is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  if p_note is null or char_length(btrim(p_note)) not between 3 and 500 then
    raise exception 'mp:reason_required' using errcode = '22023';
  end if;
  select * into r from public.marketplace_return_requests where id = p_return_id for update;
  if r.in_admin_queue then
    return app.marketplace_return_doc(r.id, v_role);
  end if;
  if r.status not in ('rejected', 'approved', 'in_transit', 'received') then
    raise exception 'mp:invalid_transition' using errcode = '23514';
  end if;
  perform app.marketplace_return_event(r.id, 'complaint_filed', r.status, r.status, v_role, p_note);
  if app.marketplace_return_escalate(r.id, 'complaint', v_role) then
    -- the other side learns of it; the admins were told by the escalation
    perform app.marketplace_return_notify(r.id, 'complaint_filed', case v_role when 'buyer' then 'sellers' else 'buyer' end);
  end if;
  return app.marketplace_return_doc(r.id, v_role);
end;
$function$;

drop function if exists app.marketplace_return_decision_final(text, text, numeric);

alter table public.notifications drop constraint if exists ck_notifications_event_type_known;
alter table public.notifications add constraint ck_notifications_event_type_known CHECK ((event_type = ANY (ARRAY['job.application.accepted'::text, 'job.application.rejected'::text, 'job.assignment.cancelled'::text, 'job.assignment.completed'::text, 'job.assignment.ready'::text, 'job.review.received'::text, 'marketplace.order.cancelled_by_buyer'::text, 'marketplace.order.cancelled_by_seller'::text, 'marketplace.order.cancelled_timeout_receipt'::text, 'marketplace.order.cancelled_timeout_seller'::text, 'marketplace.order.delivered'::text, 'marketplace.order.payment_complaint_filed'::text, 'marketplace.order.payment_complaint_resolved'::text, 'marketplace.order.placed'::text, 'marketplace.order.preparing'::text, 'marketplace.order.ready_pickup'::text, 'marketplace.order.receipt_disputed'::text, 'marketplace.order.receipt_resubmitted'::text, 'marketplace.order.refund_check'::text, 'marketplace.order.refund_confirmed'::text, 'marketplace.order.refund_sent'::text, 'marketplace.order.reminder_receipt_resubmit'::text, 'marketplace.order.reminder_seller_start'::text, 'marketplace.order.shipped'::text, 'marketplace.product.rejected'::text, 'marketplace.return.admin_decided'::text, 'marketplace.return.admin_reminder'::text, 'marketplace.return.approved'::text, 'marketplace.return.complaint_filed'::text, 'marketplace.return.escalated'::text, 'marketplace.return.received'::text, 'marketplace.return.refund_confirm_reminder'::text, 'marketplace.return.refund_confirmed'::text, 'marketplace.return.refund_sent'::text, 'marketplace.return.rejected'::text, 'marketplace.return.requested'::text, 'marketplace.return.seller_reminder'::text, 'marketplace.return.shipped'::text, 'marketplace.seller.approved'::text, 'marketplace.seller.reinstated'::text, 'marketplace.seller.rejected'::text, 'marketplace.seller.revoked'::text, 'marketplace.seller.suspended'::text, 'marketplace.stock.low'::text, 'marketplace.stock.out'::text, 'message.sent'::text, 'order.cancelled'::text, 'order.completed'::text, 'order.created'::text, 'order.started'::text, 'project.activated'::text, 'project.completed'::text, 'project.created'::text, 'quotation.accepted'::text, 'quotation.rejected'::text, 'quotation.submitted'::text, 'rfq.cancelled'::text, 'rfq.submitted'::text, 'verification.approved'::text, 'verification.changes_requested'::text, 'verification.rejected'::text, 'whatsapp_otp.audit_unmatched'::text, 'whatsapp_otp.budget_critical'::text, 'whatsapp_otp.budget_exhausted'::text, 'whatsapp_otp.budget_warning'::text, 'whatsapp_otp.delivery_unmatched'::text, 'whatsapp_otp.failure_rate'::text])));

delete from public.notification_templates where key = 'marketplace.return.cancelled';

commit;
