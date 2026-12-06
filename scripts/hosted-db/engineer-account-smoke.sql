-- READ-ONLY facts for the Acceptance plan "engineer-account" (273 -> 281); valid before and after the push. Counts and names only.
select jsonb_build_object(
 'applied_migrations', (select count(*) from supabase_migrations.schema_migrations),
 'latest_migration', (select max(version) from supabase_migrations.schema_migrations),
 'engineer_closed', case when 'engineer' = any(app.coming_soon_account_types()) then 1 else 0 end,
 'new_tables', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
                   and c.relname in ('engineer_collections', 'engineer_collection_entries', 'engineer_request_context', 'known_devices', 'profile_unavailable_periods')),
 'gender_column', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'gender'),
 'route_view', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v' and c.relname = 'profile_public_routes'),
 'completion_wrapper', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and p.proname = 'profile_completion_before_engineer_steps')
) as facts;
