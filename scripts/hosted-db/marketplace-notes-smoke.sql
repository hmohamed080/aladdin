-- READ-ONLY. Facts for the plan "marketplace-notes" (Acceptance 267 -> 268). acceptance-apply.sh runs it before and after the push; marketplace-notes-smoke.mjs
-- judges the output. One row, one jsonb column `facts`. Only SELECTs; objects that may not exist before the plan are looked up by name. No user data: counts only.
select jsonb_build_object(
  'applied_migrations', (select count(*) from supabase_migrations.schema_migrations),
  'latest_migration', (select max(version) from supabase_migrations.schema_migrations),
  'templates', (select count(*) from public.notification_templates),
  'new_template', (select count(*) from public.notification_templates where key = 'marketplace.return.cancelled'),
  'event_allowed', (select count(*) from pg_constraint c where c.conrelid = 'public.notifications'::regclass and c.conname = 'ck_notifications_event_type_known'
     and position('marketplace.return.cancelled' in pg_get_constraintdef(c.oid)) > 0),
  'decision_helper', (select count(*) from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = 'marketplace_return_decision_final'),
  'complaint_guards', (select count(*) from pg_proc p where p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
     and p.proname in ('marketplace_return_actions', 'marketplace_return_complaint_file') and position('app.marketplace_return_decision_final(' in p.prosrc) > 0),
  'cancel_notifies', (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'marketplace_buyer_return_cancel'
     and position('app.marketplace_return_notify(' in p.prosrc) > 0),
  'tracking_labels', (select count(*) from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = 'marketplace_order_notify'
     and position('Tracking number: ' in p.prosrc) > 0),
  'final_returns_in_queue', (select count(*) from public.marketplace_return_requests where decided_by_role = 'admin'
     and (status = 'rejected' or (status = 'approved' and partial_refund_egp is not null)) and in_admin_queue),
  'final_returns_closed', (select count(*) from public.marketplace_return_requests where decided_by_role = 'admin'
     and (status = 'rejected' or (status = 'approved' and partial_refund_egp is not null)) and not in_admin_queue)
) as facts;
