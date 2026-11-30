-- migration-policy: destructive-reviewed - only re-creates a CHECK constraint with one more allowed value; no data is touched.
-- Marketplace F40 (docs/operations/MARKETPLACE_ACCEPTANCE_TEST_LOG.md): the buyer is told when the showroom records that the
-- replacement of an exchange was handed over. One notification template is added and one function patched; no table, column or
-- grant changes. Exchanges recorded before this migration get no notification.

create or replace function pg_temp.extend_in_check(p_table regclass, p_constraint text, p_column text, p_new text[])
returns void language plpgsql as $f$
declare
  v_def  text;
  v_vals text[];
begin
  select pg_get_constraintdef(c.oid) into v_def from pg_constraint c where c.conrelid = p_table and c.conname = p_constraint;
  if v_def is null then raise exception 'constraint % not found', p_constraint; end if;
  select coalesce(array_agg(distinct m[1]), '{}') into v_vals from regexp_matches(v_def, '''([^'']+)''::text', 'g') as m;
  v_vals := (select array_agg(distinct x order by x) from unnest(v_vals || p_new) x);
  execute format('alter table %s drop constraint %I', p_table, p_constraint);
  execute format('alter table %s add constraint %I check (%I in (%s))', p_table, p_constraint, p_column,
                 (select string_agg(quote_literal(x), ', ' order by x) from unnest(v_vals) x));
end;
$f$;

select pg_temp.extend_in_check('public.notifications'::regclass, 'ck_notifications_event_type_known', 'event_type',
  array['marketplace.return.exchanged']);

insert into public.notification_templates
  (key, event_type, variables, default_title_ar, default_body_ar, default_title_en, default_body_en) values
  ('marketplace.return.exchanged', 'marketplace.return.exchanged', array['order_number', 'request_number', 'showroom_name'],
   'تم تسليم البديل', 'سجّل {showroom_name} تسليم البديل لطلب الاستبدال {request_number} (الطلب {order_number}).',
   'Your replacement was handed over', '{showroom_name} recorded that the replacement for {request_number} (order {order_number}) was handed over.');

-- After the exchange event (a repeated call returns earlier, so the notice is sent once). The patch must match exactly once.
do $do$
declare
  v_oid regprocedure := 'public.marketplace_seller_exchange_fulfil(uuid, text)'::regprocedure;
  v_old constant text := 'perform app.marketplace_return_event(r.id, ''exchanged'', r.status, ''exchanged'', ''seller'', p_note);';
  v_def text := replace(pg_get_functiondef(v_oid), chr(13), '');
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then
    raise exception 'exchange notice patch: expected exactly one match';
  end if;
  execute replace(v_def, v_old, v_old || chr(10) || '  perform app.marketplace_return_notify(r.id, ''exchanged'', ''buyer'');');
end;
$do$;
