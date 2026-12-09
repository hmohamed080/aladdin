-- Unified product, step 6c: the Home "saved products" figure counts the unified shortlist too (ADR-0042). Additive:
-- showroom_home_metrics keeps its signature, grants and every other figure; only the saved_products expression changes
-- (legacy shortlist + unified shortlist). The patch aborts the migration if the expected text is not there.

create or replace function pg_temp.patch_home_metrics(p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  r record;
  v_def text;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'showroom_home_metrics' loop
    v_def := pg_get_functiondef(r.oid);
    if position(p_old in v_def) = 0 then
      raise exception 'home metrics patch: showroom_home_metrics does not contain %', p_old;
    end if;
    execute replace(v_def, p_old, p_new);
  end loop;
end;
$$;

select pg_temp.patch_home_metrics(
  '(select count(*) from public.saved_products_for(p_org_id))',
  '((select count(*) from public.saved_products_for(p_org_id)) + (select count(*) from public.saved_marketplace_products_for(p_org_id)))');
