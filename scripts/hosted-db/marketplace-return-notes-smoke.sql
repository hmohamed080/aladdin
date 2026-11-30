-- READ-ONLY. Facts for the plan "marketplace-return-notes" (Acceptance 270 -> 271). acceptance-apply.sh runs it before and after the push;
-- marketplace-return-notes-smoke.mjs judges the output. One row, one jsonb column `facts`. Only SELECTs. No user data: counts only.
with changed(key) as (select unnest(array['marketplace.return.requested', 'marketplace.return.approved', 'marketplace.return.rejected', 'marketplace.return.received', 'marketplace.return.cancelled', 'marketplace.return.shipped', 'marketplace.return.complaint_filed', 'marketplace.return.seller_reminder', 'marketplace.return.admin_reminder', 'marketplace.return.admin_decided', 'marketplace.return.escalated'])),
     patched(name, marker) as (values
       ('app.marketplace_return_notify', 'request_kind'),
       ('app.marketplace_return_decide', 'The exchange was approved'),
       ('app.marketplace_return_actions', 'v_complain and not (r.status'),
       ('public.marketplace_return_complaint_file', 'r.decided_by_role is not distinct from'),
       ('public.marketplace_order_reason_presets', 'return_admin_reject'),
       ('public.admin_marketplace_seller_preset_save', 'return_admin_reject'))
select jsonb_build_object(
  'applied_migrations', (select count(*) from supabase_migrations.schema_migrations),
  'latest_migration', (select max(version) from supabase_migrations.schema_migrations),
  'templates', (select count(*) from public.notification_templates),
  'kind_templates', (select count(*) from public.notification_templates t join changed c on c.key = t.key where 'request_kind' = any(t.variables)),
  'edited_templates', (select count(*) from public.notification_templates t join changed c on c.key = t.key where t.version > 1 or t.updated_by is not null),
  'new_presets', (select count(*) from public.marketplace_seller_message_presets where action in ('return_admin_approve', 'return_admin_reject')),
  'actions_allowed', (select count(*) from pg_constraint c where c.conrelid = 'public.marketplace_seller_message_presets'::regclass
     and c.conname = 'ck_marketplace_seller_presets_action' and position('return_admin_reject' in pg_get_constraintdef(c.oid)) > 0),
  'patched_functions', (select count(*) from patched x join pg_proc p on p.pronamespace::regnamespace::text || '.' || p.proname = x.name
     where position(x.marker in p.prosrc) > 0),
  'presets', (select count(*) from public.marketplace_seller_message_presets),
  'rejected_by_seller', (select count(*) from public.marketplace_return_requests where status = 'rejected' and decided_by_role = 'seller')
) as facts;
