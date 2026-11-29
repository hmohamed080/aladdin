-- Forward-fix "backup-console": remove what 20261129130001_backup_console_controls.sql added.
-- NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted database, through the Supabase migration path
-- as a NEW migration (never the SQL Editor), and only if the migration must be undone.
-- ROLL THE FRONTEND BACK FIRST: the new Backups page calls these three functions, and SQL cannot see which frontend is deployed. The previous frontend
-- calls only functions the migration did not touch.
--
-- The migration is expand-only, so undoing it is three DROPs. NOT undone, because it is data: settings changed through the new functions and their audit
-- records stay.
-- SAFETY: RAISES (nothing is changed) after a later migration, or once another function uses one of the three. Idempotent.
-- Proved by scripts/hosted-db/backup-console-scratch-proof.mjs.
begin;

do $guard$
declare
  n bigint;
begin
  select count(*) into n from supabase_migrations.schema_migrations where version > '20261129130001';
  if n <> 0 then raise exception 'backup-console forward-fix refused: % later migration(s) are applied', n; end if;
  select count(*) into n from pg_proc p where p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
    and p.proname not in ('admin_backup_runs', 'admin_backup_set_production', 'admin_backup_save_schedule')
    and p.prosrc ~ '\m(admin_backup_runs|admin_backup_set_production|admin_backup_save_schedule)\M';
  if n <> 0 then raise exception 'backup-console forward-fix refused: % other function(s) use a function of this plan', n; end if;
end
$guard$;

drop function if exists public.admin_backup_runs(integer, text, text, boolean);
drop function if exists public.admin_backup_save_schedule(uuid, text, boolean, integer, jsonb);
drop function if exists public.admin_backup_set_production(uuid, boolean);

commit;
