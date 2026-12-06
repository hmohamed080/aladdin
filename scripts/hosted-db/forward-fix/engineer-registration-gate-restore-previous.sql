-- Forward-fix "engineer-registration-gate": undo 20261206150007 (open Engineer registration).
-- NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted database, through the Supabase
-- migration path as a NEW migration (never the SQL Editor).
-- Function-only: re-creates app.coming_soon_account_types() exactly as 20260924090013 defined it, so 'engineer' is closed for fresh
-- selection again. It touches no table, row, policy or grant (replace keeps the comment and the ACL). Accounts created while it was
-- open stay.
-- Follow with a frontend rollback or a fixed build: the Engineer app still shows the account as open.
-- NOT yet rehearsed on any database.
begin;

create or replace function app.coming_soon_account_types()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['end_consumer', 'engineer', 'contractor']::text[];  -- COMING_SOON_ACCOUNT_TYPES
$$;

commit;
