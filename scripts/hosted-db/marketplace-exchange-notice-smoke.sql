-- READ-ONLY. Facts for the plan "marketplace-exchange-notice" (Acceptance 269 -> 270). acceptance-apply.sh runs it before and after the push; marketplace-exchange-notice-smoke.mjs
-- judges the output. One row, one jsonb column `facts`. Only SELECTs. No user data: counts only.
select jsonb_build_object(
  'applied_migrations', (select count(*) from supabase_migrations.schema_migrations),
  'latest_migration', (select max(version) from supabase_migrations.schema_migrations),
  'templates', (select count(*) from public.notification_templates),
  'new_template', (select count(*) from public.notification_templates where key = 'marketplace.return.exchanged'),
  'event_allowed', (select count(*) from pg_constraint c where c.conrelid = 'public.notifications'::regclass and c.conname = 'ck_notifications_event_type_known'
     and position('marketplace.return.exchanged' in pg_get_constraintdef(c.oid)) > 0),
  'fulfil_notifies', (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'marketplace_seller_exchange_fulfil'
     and position('app.marketplace_return_notify(r.id, ''exchanged'', ''buyer'')' in p.prosrc) > 0),
  'notices', (select count(*) from public.notifications where event_type = 'marketplace.return.exchanged'),
  'exchanged_returns', (select count(*) from public.marketplace_return_requests where status = 'exchanged')
) as facts;
