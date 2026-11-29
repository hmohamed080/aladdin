-- migration-policy: destructive-reviewed - only re-creates a CHECK constraint with one more allowed value; no data is touched.
-- Marketplace: notes from the Acceptance tests of 2026-11-29 (docs/operations/MARKETPLACE_ACCEPTANCE_TEST_LOG.md).
--   F31: the shipping notification labels the tracking number in each language (nothing is added when there is none);
--   F35: the showroom is told when the buyer cancels a return request;
--   F37: after an admin decision that the admin queue could reopen (a rejection, or a decided partial amount) no complaint
--        can be filed, so a decision presented as final stays final.
-- No table, column or grant changes; one notification template and one internal helper are added. Notifications already sent never change.

-- ---------------------------------------------------------------------------
-- 1. F31: tracking number with its label
-- ---------------------------------------------------------------------------
--
-- The current definition is patched (earlier migrations patch the same function); every replacement must match.
do $do$
declare
  v_oid regprocedure := 'app.marketplace_order_notify(uuid, text, jsonb)'::regprocedure;
  v_number constant text := '(select sh.tracking_number from public.marketplace_order_shipments sh where sh.order_id = o.id)';
  v_def text := pg_get_functiondef(v_oid);
  v_pair text[];
begin
  foreach v_pair slice 1 in array array[
    -- the shared variables no longer carry the bare number
    array['''tracking_number'', coalesce(' || v_number || ', ''''),', ''],
    -- each language carries it with its label
    array['app.marketplace_money(o.total_egp, true)',
          'app.marketplace_money(o.total_egp, true), ''tracking_number'', coalesce(''رقم التتبع: '' || ' || v_number || ', '''')'],
    array['app.marketplace_money(o.total_egp, false)',
          'app.marketplace_money(o.total_egp, false), ''tracking_number'', coalesce(''Tracking number: '' || ' || v_number || ', '''')']
  ] loop
    if (length(v_def) - length(replace(v_def, v_pair[1], ''))) <> length(v_pair[1]) then
      raise exception 'tracking label patch: expected exactly one match for %', v_pair[1];
    end if;
    v_def := replace(v_def, v_pair[1], v_pair[2]);
  end loop;
  execute v_def;
end;
$do$;

-- ---------------------------------------------------------------------------
-- 2. F35: the template the cancellation uses
-- ---------------------------------------------------------------------------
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
  array['marketplace.return.cancelled']);

insert into public.notification_templates
  (key, event_type, variables, default_title_ar, default_body_ar, default_title_en, default_body_en) values
  ('marketplace.return.cancelled', 'marketplace.return.cancelled', array['order_number', 'request_number'],
   'المشتري ألغى طلب الإرجاع', 'ألغى المشتري طلب الإرجاع {request_number} (الطلب {order_number}). لا يلزمك أي إجراء.',
   'The buyer cancelled a return', 'The buyer cancelled return {request_number} (order {order_number}). You have nothing to do.');

-- ---------------------------------------------------------------------------
-- 3. F37 rule, written once: true when the admin has decided and the queue would offer the decision buttons again.
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_return_decision_final(p_decided_by text, p_status text, p_partial numeric)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_decided_by = 'admin' and (p_status = 'rejected' or (p_status = 'approved' and p_partial is not null)), false);
$$;
revoke all on function app.marketplace_return_decision_final(text, text, numeric) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. F35 and F37: patches of the current definitions; every patch must match exactly once.
-- ---------------------------------------------------------------------------
do $do$
declare
  v_patch record;
  v_def text;
begin
  for v_patch in
    select * from (values
      -- F35: after the cancellation event (a repeated cancel returns earlier, so the notice is sent once)
      ('public.marketplace_buyer_return_cancel(uuid)',
       'perform app.marketplace_return_event(r.id, ''cancelled'', r.status, ''cancelled'', ''buyer'', null);',
       'perform app.marketplace_return_event(r.id, ''cancelled'', r.status, ''cancelled'', ''buyer'', null);
  perform app.marketplace_return_notify(r.id, ''cancelled'', ''sellers'');'),
      -- F37: the action is not offered ...
      ('app.marketplace_return_actions(uuid, text)',
       'v_complain := not r.in_admin_queue and r.status in (''rejected'', ''approved'', ''in_transit'', ''received'');',
       'v_complain := not r.in_admin_queue and r.status in (''rejected'', ''approved'', ''in_transit'', ''received'')
    and not app.marketplace_return_decision_final(r.decided_by_role, r.status, r.partial_refund_egp);'),
      -- ... and refused
      ('public.marketplace_return_complaint_file(uuid, text)',
       'if r.status not in (''rejected'', ''approved'', ''in_transit'', ''received'') then',
       'if r.status not in (''rejected'', ''approved'', ''in_transit'', ''received'')
     or app.marketplace_return_decision_final(r.decided_by_role, r.status, r.partial_refund_egp) then')
    ) as p(signature, old_text, new_text)
  loop
    v_def := replace(pg_get_functiondef(v_patch.signature::regprocedure), chr(13), '');
    if (length(v_def) - length(replace(v_def, replace(v_patch.old_text, chr(13), ''), ''))) <> length(replace(v_patch.old_text, chr(13), '')) then
      raise exception 'return patch: expected exactly one match in %', v_patch.signature;
    end if;
    execute replace(v_def, replace(v_patch.old_text, chr(13), ''), replace(v_patch.new_text, chr(13), ''));
  end loop;
end;
$do$;
