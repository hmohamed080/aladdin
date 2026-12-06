-- Forward-fix "engineer-completion": undo 20261206150005 (Engineer profile completion steps).
-- NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted database, through the Supabase
-- migration path as a NEW migration (never the SQL Editor).
-- Function-only: drops the Engineer wrapper app.profile_completion(uuid) and renames the original function back; the rename keeps its
-- body and ACL. It touches no table, row or policy. Without CASCADE: if anything has come to depend on the wrapper, the drop fails and
-- the transaction changes nothing.
-- It changes the function permission inventory, so run it against the permission gate before any hosted use.
-- NOT yet rehearsed on any database.
begin;

drop function app.profile_completion(uuid);
alter function app.profile_completion_before_engineer_steps(uuid) rename to profile_completion;

commit;
