-- READ-ONLY. Facts for the plan "backup-console" (Acceptance 268 -> 269). acceptance-apply.sh runs it before and after the push; backup-console-smoke.mjs
-- judges the output. One row, one jsonb column `facts`. Only SELECTs; the functions that do not exist before the plan are looked up by name. No user data: counts only.
with fn as (
  select p.oid, n.nspname as schema, p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'app')
), added as (
  select oid, name, has_function_privilege('anon', oid, 'execute') as anon_x, has_function_privilege('authenticated', oid, 'execute') as user_x,
         has_function_privilege('service_role', oid, 'execute') as service_x
  from fn where schema = 'public' and name in ('admin_backup_runs', 'admin_backup_set_production', 'admin_backup_save_schedule')
)
select jsonb_build_object(
  'applied_migrations', (select count(*) from supabase_migrations.schema_migrations),
  'latest_migration', (select max(version) from supabase_migrations.schema_migrations),
  'environment', (select environment from app.backup_environment where singleton),
  'settings_rows', (select count(*) from app.backup_settings),
  'helpers', (select count(distinct name) from fn where schema = 'app'
     and name in ('admin_require', 'backup_actor', 'backup_environment_value', 'backup_settings_valid', 'record_audit_event')),
  'previous_functions', (select count(distinct name) from fn where schema = 'public'
     and name in ('admin_backup_status', 'admin_backup_activate', 'admin_backup_update_schedule')),
  'new_functions', (select count(*) from added),
  'reader_grant', (select count(*) from added where name = 'admin_backup_runs' and user_x and not anon_x),
  'writer_grants', (select count(*) from added where name <> 'admin_backup_runs' and service_x and not user_x and not anon_x),
  'runs_total', (select count(*) from app.backup_runs),
  'runs_skipped', (select count(*) from app.backup_runs where status = 'skipped')
) as facts;
