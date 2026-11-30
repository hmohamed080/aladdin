-- Forward-fix "marketplace-exchange-notice-with-return-notes": marketplace-exchange-notice-restore-previous.sql for a database that took 20261129170001 AND
-- 20261130090001 in one push (plan prod-return-notes). NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted
-- database, through the Supabase migration path as a NEW migration (never the SQL Editor).
--
-- The ONLY difference from the Acceptance file is the first guard line: the return notes migration does not count as "later" (the two replace no common
-- function or constraint and change different template rows). Everything else, including the other refusals, is the same. A unit test keeps the two files in step.
-- To undo BOTH migrations, put marketplace-return-notes-restore-previous.sql first and this file second in ONE new migration: once a recovery migration is
-- recorded in the history, this file refuses. Proved by scripts/hosted-db/return-notes-prod-scratch-proof.mjs.
begin;

do $guard$
declare
  n bigint;
begin
  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129170001' and version <> '20261130090001';
  if n <> 0 then raise exception 'marketplace-exchange-notice forward-fix refused: % later migration(s) are applied', n; end if;
  select count(*) into n from public.notifications where event_type = 'marketplace.return.exchanged';
  if n <> 0 then raise exception 'marketplace-exchange-notice forward-fix refused: % notification(s) of the new kind were written', n; end if;
  select count(*) into n from public.notification_templates where key = 'marketplace.return.exchanged' and (version > 1 or updated_by is not null);
  if n <> 0 then raise exception 'marketplace-exchange-notice forward-fix refused: the new notification template was edited'; end if;
end
$guard$;

-- public.marketplace_seller_exchange_fulfil(uuid,text)
CREATE OR REPLACE FUNCTION public.marketplace_seller_exchange_fulfil(p_return_id uuid, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  o public.marketplace_orders;
  v_it record;
begin
  select * into r from public.marketplace_return_requests where id = p_return_id for update;
  if not found or not app.marketplace_can_manage_orders(r.seller_organization_id) then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  if r.status = 'exchanged' then
    return app.marketplace_return_doc(r.id, 'seller');
  end if;
  if r.status <> 'received' or r.remedy <> 'exchange' then
    raise exception 'mp:invalid_transition' using errcode = '23514';
  end if;
  if p_note is not null and char_length(p_note) > 300 then
    raise exception 'mp:invalid_payload' using errcode = '22023';
  end if;
  select * into o from public.marketplace_orders where id = r.order_id for update;
  for v_it in
    select ri.quantity, i.id as item_id, i.variant_id, i.location_id from public.marketplace_return_items ri
      join public.marketplace_order_items i on i.id = ri.order_item_id
     where ri.return_id = r.id order by i.variant_id, i.location_id
  loop
    if coalesce((select l.available from public.marketplace_inventory_levels l
                  where l.variant_id = v_it.variant_id and l.location_id = v_it.location_id), 0) < v_it.quantity then
      raise exception 'mp:insufficient_stock' using errcode = '23514';
    end if;
    perform 1 from public.marketplace_stock_apply(r.seller_organization_id, v_it.variant_id, v_it.location_id, 'reserve', v_it.quantity,
      'return:' || r.id || ':xr:' || v_it.item_id, 'Marketplace exchange ' || r.request_number, 'order', 'marketplace_return', r.id::text,
      (select auth.uid()));
    perform 1 from public.marketplace_stock_apply(r.seller_organization_id, v_it.variant_id, v_it.location_id, 'deduct', v_it.quantity,
      'return:' || r.id || ':xd:' || v_it.item_id, 'Marketplace exchange ' || r.request_number, 'order', 'marketplace_return', r.id::text,
      (select auth.uid()));
  end loop;
  update public.marketplace_return_requests set status = 'exchanged', closed_at = now(), in_admin_queue = false where id = r.id;
  perform app.marketplace_return_event(r.id, 'exchanged', r.status, 'exchanged', 'seller', p_note);
  perform app.marketplace_order_event(o.id, 'return_closed', o.status, o.status, o.payment_status, o.payment_status, 'seller', r.request_number);
  return app.marketplace_return_doc(r.id, 'seller');
end;
$function$;

alter table public.notifications drop constraint if exists ck_notifications_event_type_known;
alter table public.notifications add constraint ck_notifications_event_type_known CHECK ((event_type = ANY (ARRAY['job.application.accepted'::text, 'job.application.rejected'::text, 'job.assignment.cancelled'::text, 'job.assignment.completed'::text, 'job.assignment.ready'::text, 'job.review.received'::text, 'marketplace.order.cancelled_by_buyer'::text, 'marketplace.order.cancelled_by_seller'::text, 'marketplace.order.cancelled_timeout_receipt'::text, 'marketplace.order.cancelled_timeout_seller'::text, 'marketplace.order.delivered'::text, 'marketplace.order.payment_complaint_filed'::text, 'marketplace.order.payment_complaint_resolved'::text, 'marketplace.order.placed'::text, 'marketplace.order.preparing'::text, 'marketplace.order.ready_pickup'::text, 'marketplace.order.receipt_disputed'::text, 'marketplace.order.receipt_resubmitted'::text, 'marketplace.order.refund_check'::text, 'marketplace.order.refund_confirmed'::text, 'marketplace.order.refund_sent'::text, 'marketplace.order.reminder_receipt_resubmit'::text, 'marketplace.order.reminder_seller_start'::text, 'marketplace.order.shipped'::text, 'marketplace.product.rejected'::text, 'marketplace.return.admin_decided'::text, 'marketplace.return.admin_reminder'::text, 'marketplace.return.approved'::text, 'marketplace.return.cancelled'::text, 'marketplace.return.complaint_filed'::text, 'marketplace.return.escalated'::text, 'marketplace.return.received'::text, 'marketplace.return.refund_confirm_reminder'::text, 'marketplace.return.refund_confirmed'::text, 'marketplace.return.refund_sent'::text, 'marketplace.return.rejected'::text, 'marketplace.return.requested'::text, 'marketplace.return.seller_reminder'::text, 'marketplace.return.shipped'::text, 'marketplace.seller.approved'::text, 'marketplace.seller.reinstated'::text, 'marketplace.seller.rejected'::text, 'marketplace.seller.revoked'::text, 'marketplace.seller.suspended'::text, 'marketplace.stock.low'::text, 'marketplace.stock.out'::text, 'message.sent'::text, 'order.cancelled'::text, 'order.completed'::text, 'order.created'::text, 'order.started'::text, 'project.activated'::text, 'project.completed'::text, 'project.created'::text, 'quotation.accepted'::text, 'quotation.rejected'::text, 'quotation.submitted'::text, 'rfq.cancelled'::text, 'rfq.submitted'::text, 'verification.approved'::text, 'verification.changes_requested'::text, 'verification.rejected'::text, 'whatsapp_otp.audit_unmatched'::text, 'whatsapp_otp.budget_critical'::text, 'whatsapp_otp.budget_exhausted'::text, 'whatsapp_otp.budget_warning'::text, 'whatsapp_otp.delivery_unmatched'::text, 'whatsapp_otp.failure_rate'::text])));

delete from public.notification_templates where key = 'marketplace.return.exchanged';

commit;
