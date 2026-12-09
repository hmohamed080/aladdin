-- Unified product, step 8: an engineer can keep a unified product in the personal "saved" collection (ADR-0042).
-- Additive: engineer_collection_change keeps its signature and every other rule; a 'product' entity is also accepted when it is a
-- unified product currently visible to the caller's audience (the same rule the engineer's catalog uses). The check is a guarded
-- text patch of the live definition: a missing text aborts the migration.

do $$
declare
  v_fn  regprocedure := 'public.engineer_collection_change(text,uuid,text,text,uuid)'::regprocedure;
  v_def text := pg_get_functiondef(v_fn);
  v_old text := $old$(p_entity_type = 'product' and exists(select 1 from public.catalog_products(null) where id = p_entity_id)) or$old$;
  v_new text := $new$(p_entity_type = 'product' and (exists(select 1 from public.catalog_products(null) where id = p_entity_id)
                                                or app.marketplace_product_b2b_visible_to_viewer(p_entity_id))) or$new$;
begin
  if position(v_old in v_def) = 0 then
    raise exception 'engineer collection patch: the product check text was not found';
  end if;
  execute replace(v_def, v_old, v_new);
end;
$$;
