-- Forward-fix "marketplace-return-notes": restore what 20261130090001_marketplace_return_decision_notes.sql changed.
-- NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted database, through the Supabase migration path
-- as a NEW migration (never the SQL Editor), and only if the migration must be undone. Roll the frontend back with it: the newer build asks for ready
-- messages this restores away (the admin could still decide, without them).
--
-- Restores 6 functions to their previous definitions (pg_get_functiondef read on the scratch pre-state at 270; same signatures, so grants are unchanged),
-- the variables and DEFAULT texts of 11 notification templates, the preset CHECK constraint, and deletes the 6 ready messages the migration added.
-- SAFETY: RAISES (nothing is changed) after a later migration, once a ready message of the new kinds was added or edited, or once one of the 11 templates
-- was edited. Sent notifications keep their text. Idempotent. Proved by scripts/hosted-db/marketplace-return-notes-scratch-proof.mjs.
begin;

do $guard$
declare
  n bigint;
begin
  select count(*) into n from supabase_migrations.schema_migrations where version > '20261130090001';
  if n <> 0 then raise exception 'marketplace-return-notes forward-fix refused: % later migration(s) are applied', n; end if;
  select count(*) into n from public.marketplace_seller_message_presets p
   where p.action in ('return_admin_approve', 'return_admin_reject')
     and (p.updated_by is not null
          or exists (select 1 from public.marketplace_seller_preset_events e where e.preset_id = p.id));
  if n <> 0 then raise exception 'marketplace-return-notes forward-fix refused: % ready message(s) of the new kinds were added or edited', n; end if;
  -- an edit can also move a message to an older action; its audit event still names the new one
  select count(*) into n from public.marketplace_seller_preset_events e
   where e.old_content ->> 'action' in ('return_admin_approve', 'return_admin_reject')
      or e.new_content ->> 'action' in ('return_admin_approve', 'return_admin_reject');
  if n <> 0 then raise exception 'marketplace-return-notes forward-fix refused: % recorded edit(s) of ready messages of the new kinds', n; end if;
  select count(*) into n from public.notification_templates t
   where t.key in ('marketplace.return.requested', 'marketplace.return.approved', 'marketplace.return.rejected', 'marketplace.return.received', 'marketplace.return.cancelled', 'marketplace.return.shipped', 'marketplace.return.complaint_filed', 'marketplace.return.seller_reminder', 'marketplace.return.admin_reminder', 'marketplace.return.admin_decided', 'marketplace.return.escalated') and (t.version > 1 or t.updated_by is not null);
  if n <> 0 then raise exception 'marketplace-return-notes forward-fix refused: % of the changed notification templates were edited', n; end if;
end
$guard$;

-- app.marketplace_return_notify(uuid,text,text,text,text,integer)
CREATE OR REPLACE FUNCTION app.marketplace_return_notify(p_return uuid, p_event text, p_to text, p_msg_ar text DEFAULT NULL::text, p_msg_en text DEFAULT NULL::text, p_hours_left integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  o public.marketplace_orders;
  v_key text := 'marketplace.return.' || p_event;
  v_vars jsonb;
  v_ar jsonb;
  v_en jsonb;
  v_amount numeric;
  v_user uuid;
begin
  select * into r from public.marketplace_return_requests where id = p_return;
  select * into o from public.marketplace_orders where id = r.order_id;
  select coalesce(rf.amount_egp, app.marketplace_return_refund_cap(r.id)) into v_amount
    from (select 1) x left join public.marketplace_order_refunds rf on rf.return_id = r.id;
  v_vars := jsonb_build_object('order_number', o.order_number, 'request_number', r.request_number,
    'showroom_name', (select org.name from public.organizations org where org.id = r.seller_organization_id),
    'hours_left', coalesce(p_hours_left::text, ''));
  v_ar := jsonb_build_object('message', coalesce(p_msg_ar, ''), 'amount', app.marketplace_money(v_amount, true));
  v_en := jsonb_build_object('message', coalesce(p_msg_en, ''), 'amount', app.marketplace_money(v_amount, false));
  if p_to = 'buyer' then
    perform app.notify_from_template(r.buyer_user_id, null, v_key, 'marketplace_return', r.id, '/market/returns/' || r.id, v_vars, v_ar, v_en);
  elsif p_to = 'sellers' then
    for v_user in
      select distinct m.user_id from public.memberships m
        join public.membership_capabilities c on c.membership_id = m.id
       where m.organization_id = r.seller_organization_id and m.status = 'active' and c.capability_key in ('order.manage', 'org.manage')
    loop
      perform app.notify_from_template(v_user, r.seller_organization_id, v_key, 'marketplace_return', r.id,
        '/showroom/marketplace/returns/' || r.id, v_vars, v_ar, v_en);
    end loop;
  elsif p_to = 'admins' then
    perform app.marketplace_notify_admins('marketplace_returns.review', v_key, 'marketplace_return', r.id,
      '/admin/marketplace/returns', v_vars);
  end if;
end;
$function$;

-- app.marketplace_return_decide(uuid,text,text,uuid,text,text,numeric,text)
CREATE OR REPLACE FUNCTION app.marketplace_return_decide(p_return uuid, p_decision text, p_role text, p_preset uuid, p_message_ar text, p_message_en text, p_partial numeric, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  v_reason jsonb;
  v_to text;
  v_ar text;
  v_en text;
  v_partial_appeal boolean;
  v_head_ar text := '';
  v_head_en text := '';
begin
  select * into r from public.marketplace_return_requests where id = p_return for update;
  if p_decision not in ('approve', 'reject', 'propose_partial') then
    raise exception 'mp:invalid_payload' using errcode = '22023';
  end if;
  -- a complaint about a partial proposal: "approve" grants the full value, "reject" upholds the proposed amount
  v_partial_appeal := p_role = 'admin' and r.status = 'approved' and r.partial_refund_egp is not null and r.in_admin_queue
    and r.escalated_reason = 'complaint';
  v_to := case when p_decision = 'reject' and not v_partial_appeal then 'rejected' else 'approved' end;
  -- replay: the same decision already took effect
  if r.status = v_to and r.decided_by_role = p_role and (p_decision <> 'propose_partial' or r.partial_refund_egp = p_partial) then
    return;
  end if;
  if not (r.status = 'requested' or (p_role = 'admin' and r.status = 'rejected') or v_partial_appeal) then
    raise exception 'mp:invalid_transition' using errcode = '23514';
  end if;
  if p_decision = 'propose_partial' then
    if r.remedy <> 'refund' or p_partial is null or p_partial <= 0 or p_partial >= app.marketplace_return_value(r.id) then
      raise exception 'mp:invalid_payload' using errcode = '22023';
    end if;
  end if;
  -- reason: required for a rejection; optional message for an approval
  v_reason := app.marketplace_order_reason(jsonb_build_object('preset_id', p_preset, 'message_ar', p_message_ar, 'message_en', p_message_en),
    'return_reject', p_decision = 'reject' and p_role = 'seller');
  v_ar := v_reason ->> 'message_ar';
  v_en := v_reason ->> 'message_en';
  if p_role = 'admin' then
    if p_note is null or char_length(btrim(p_note)) not between 3 and 500 then
      raise exception 'mp:reason_required' using errcode = '22023';
    end if;
    -- the admin note is INTERNAL: never copied into the public message, the event log or a notification
    v_ar := coalesce(v_ar, 'قرار من فريق المنصة');
    v_en := coalesce(v_en, 'Decision by the platform team');
    -- the notification says what was decided, not only that something was
    v_head_ar := case when v_partial_appeal and p_decision = 'reject' then 'تم تثبيت الاسترداد الجزئي المقترح. '
                      when v_to = 'approved' then 'تمت الموافقة على طلب الإرجاع. ' else 'تم رفض طلب الإرجاع. ' end;
    v_head_en := case when v_partial_appeal and p_decision = 'reject' then 'The proposed partial refund was upheld. '
                      when v_to = 'approved' then 'The return was approved. ' else 'The return was rejected. ' end;
  end if;
  update public.marketplace_return_requests set status = v_to, decided_by_role = p_role, decision_message_ar = v_ar,
    decision_message_en = v_en, decision_internal_note = left(nullif(btrim(p_note), ''), 500),
    partial_refund_egp = case when p_decision = 'propose_partial' then p_partial
                              when v_partial_appeal and p_decision = 'reject' then r.partial_refund_egp else null end,
    in_admin_queue = false
   where id = r.id;
  perform app.marketplace_timer_close('return', r.id, 'return_seller_response', 'decided_by_' || p_role);
  perform app.marketplace_return_event(r.id, v_to, r.status, v_to, p_role,
    v_en);
  perform app.marketplace_return_notify(r.id, case when p_role = 'admin' then 'admin_decided' when p_decision = 'reject' then 'rejected' else 'approved' end,
    'buyer', v_head_ar || coalesce(v_ar, ''), v_head_en || coalesce(v_en, ''));
  if p_role = 'admin' then
    perform app.marketplace_return_notify(r.id, 'admin_decided', 'sellers', v_head_ar || v_ar, v_head_en || v_en);
  end if;
end;
$function$;

-- app.marketplace_return_actions(uuid,text)
CREATE OR REPLACE FUNCTION app.marketplace_return_actions(p_return uuid, p_for text)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  v_refund public.marketplace_order_refunds;
  v_out text[] := '{}';
  v_complain boolean;
begin
  select * into r from public.marketplace_return_requests where id = p_return;
  if not found then
    return v_out;
  end if;
  select * into v_refund from public.marketplace_order_refunds where return_id = r.id;
  v_complain := not r.in_admin_queue and r.status in ('rejected', 'approved', 'in_transit', 'received')
    and not app.marketplace_return_decision_final(r.decided_by_role, r.status, r.partial_refund_egp);
  if p_for = 'buyer' then
    if r.status = 'requested' then v_out := array_append(v_out, 'cancel'); end if;
    if r.status = 'approved' then v_out := array_append(v_out, 'mark_shipped'); end if;
    if v_refund.state = 'sent' then v_out := array_append(v_out, 'confirm_refund'); end if;
    if v_complain then v_out := array_append(v_out, 'file_complaint'); end if;
  elsif p_for = 'seller' then
    if r.status = 'requested' then
      v_out := v_out || array['approve', 'reject'];
      if r.remedy = 'refund' then v_out := array_append(v_out, 'propose_partial'); end if;
    elsif r.status in ('approved', 'in_transit') then v_out := array_append(v_out, 'receive');
    elsif r.status = 'received' and r.remedy = 'refund' and v_refund.id is null then v_out := array_append(v_out, 'record_refund');
    elsif r.status = 'received' and r.remedy = 'exchange' then v_out := array_append(v_out, 'fulfil_exchange');
    end if;
    if v_complain then v_out := array_append(v_out, 'file_complaint'); end if;
  elsif p_for = 'admin' and r.in_admin_queue then
    if r.status in ('requested', 'approved', 'in_transit', 'received') and r.escalated_reason is distinct from 'refund_unconfirmed' then v_out := array_append(v_out, 'remind_seller'); end if;
    if r.status in ('requested', 'rejected')
       or (r.status = 'approved' and r.partial_refund_egp is not null and r.escalated_reason = 'complaint') then
      v_out := v_out || array['approve', 'reject'];
    end if;
  end if;
  return v_out;
end;
$function$;

-- public.marketplace_return_complaint_file(uuid,text)
CREATE OR REPLACE FUNCTION public.marketplace_return_complaint_file(p_return_id uuid, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.marketplace_return_requests;
  v_role text := app.marketplace_return_role(p_return_id);
begin
  if v_role is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  if p_note is null or char_length(btrim(p_note)) not between 3 and 500 then
    raise exception 'mp:reason_required' using errcode = '22023';
  end if;
  select * into r from public.marketplace_return_requests where id = p_return_id for update;
  if r.in_admin_queue then
    return app.marketplace_return_doc(r.id, v_role);
  end if;
  if r.status not in ('rejected', 'approved', 'in_transit', 'received')
     or app.marketplace_return_decision_final(r.decided_by_role, r.status, r.partial_refund_egp) then
    raise exception 'mp:invalid_transition' using errcode = '23514';
  end if;
  perform app.marketplace_return_event(r.id, 'complaint_filed', r.status, r.status, v_role, p_note);
  if app.marketplace_return_escalate(r.id, 'complaint', v_role) then
    -- the other side learns of it; the admins were told by the escalation
    perform app.marketplace_return_notify(r.id, 'complaint_filed', case v_role when 'buyer' then 'sellers' else 'buyer' end);
  end if;
  return app.marketplace_return_doc(r.id, v_role);
end;
$function$;

-- public.marketplace_order_reason_presets(text)
CREATE OR REPLACE FUNCTION public.marketplace_order_reason_presets(p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('order_cancel_seller', 'order_cancel_buyer', 'payment_issue', 'return_reject') then
    raise exception 'mp:invalid_action' using errcode = '22023';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'label_ar', p.label_ar, 'label_en', p.label_en,
           'text_ar', p.text_ar, 'text_en', p.text_en) order by p.sort_order, p.created_at)
         from public.marketplace_seller_message_presets p where p.action = p_action and p.is_active), '[]'::jsonb);
end;
$function$;

-- public.admin_marketplace_seller_preset_save(uuid,text,text,text,text,text,boolean,integer,text)
CREATE OR REPLACE FUNCTION public.admin_marketplace_seller_preset_save(p_id uuid, p_action text, p_label_ar text, p_label_en text, p_text_ar text, p_text_en text, p_is_active boolean, p_sort_order integer, p_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := (select auth.uid());
  v_old   public.marketplace_seller_message_presets;
  v_id    uuid;
  v_new   jsonb;
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not app.has_admin_permission('notification_templates.manage') then
    raise exception 'permission notification_templates.manage is required' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 3 and 500 then
    raise exception 'a reason of 3-500 characters is required' using errcode = '22023';
  end if;
  if p_action is null or p_action not in ('approve', 'reject', 'suspend', 'reinstate', 'revoke', 'image_reject', 'order_cancel_seller', 'order_cancel_buyer', 'payment_issue', 'return_reason', 'return_reject') then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  p_label_ar := btrim(p_label_ar); p_label_en := btrim(p_label_en);
  p_text_ar := btrim(p_text_ar);   p_text_en := btrim(p_text_en);
  if coalesce(char_length(p_label_ar), 0) not between 1 and 80 or coalesce(char_length(p_label_en), 0) not between 1 and 80
     or coalesce(char_length(p_text_ar), 0) not between 1 and 300 or coalesce(char_length(p_text_en), 0) not between 1 and 300 then
    raise exception 'labels must be 1-80 characters and texts 1-300 characters, in both languages' using errcode = '22023';
  end if;
  v_new := jsonb_build_object('action', p_action, 'label_ar', p_label_ar, 'label_en', p_label_en, 'text_ar', p_text_ar,
                              'text_en', p_text_en, 'is_active', coalesce(p_is_active, true), 'sort_order', coalesce(p_sort_order, 0));
  if p_id is null then
    insert into public.marketplace_seller_message_presets
      (action, label_ar, label_en, text_ar, text_en, is_active, sort_order, updated_by)
    values (p_action, p_label_ar, p_label_en, p_text_ar, p_text_en, coalesce(p_is_active, true), coalesce(p_sort_order, 0), v_actor)
    returning id into v_id;
    insert into public.marketplace_seller_preset_events (preset_id, action, old_content, new_content, actor_id, reason)
    values (v_id, 'created', null, v_new, v_actor, btrim(p_reason));
    return v_id;
  end if;
  select * into v_old from public.marketplace_seller_message_presets where id = p_id for update;
  if not found then
    raise exception 'unknown preset' using errcode = '22023';
  end if;
  update public.marketplace_seller_message_presets set
    action = p_action, label_ar = p_label_ar, label_en = p_label_en, text_ar = p_text_ar, text_en = p_text_en,
    is_active = coalesce(p_is_active, true), sort_order = coalesce(p_sort_order, 0), updated_by = v_actor
   where id = p_id;
  insert into public.marketplace_seller_preset_events (preset_id, action, old_content, new_content, actor_id, reason)
  values (p_id, 'updated',
          jsonb_build_object('action', v_old.action, 'label_ar', v_old.label_ar, 'label_en', v_old.label_en, 'text_ar', v_old.text_ar,
                             'text_en', v_old.text_en, 'is_active', v_old.is_active, 'sort_order', v_old.sort_order),
          v_new, v_actor, btrim(p_reason));
  return p_id;
end;
$function$;

update public.notification_templates t
   set variables = v.variables, default_title_ar = v.title_ar, default_body_ar = v.body_ar, default_title_en = v.title_en, default_body_en = v.body_en
  from (values
    ('marketplace.return.admin_decided', '{order_number,request_number,message}'::text[], 'قرار الإدارة في المرتجع', 'أصدرت الإدارة قرارًا في المرتجع {request_number}. {message}', 'Administration decision on a return', 'The administration decided on return {request_number}. {message}'),
    ('marketplace.return.admin_reminder', '{order_number,request_number}'::text[], 'تذكير من الإدارة', 'تذكير من الإدارة: المرتجع {request_number} ينتظر إجراءك.', 'Reminder from the administration', 'Reminder from the administration: return {request_number} is waiting for your action.'),
    ('marketplace.return.approved', '{order_number,request_number,showroom_name,message}'::text[], 'تمت الموافقة على طلبك', 'وافق {showroom_name} على طلب الإرجاع {request_number}. {message}', 'Your request was approved', '{showroom_name} approved your return request {request_number}. {message}'),
    ('marketplace.return.cancelled', '{order_number,request_number}'::text[], 'المشتري ألغى طلب الإرجاع', 'ألغى المشتري طلب الإرجاع {request_number} (الطلب {order_number}). لا يلزمك أي إجراء.', 'The buyer cancelled a return', 'The buyer cancelled return {request_number} (order {order_number}). You have nothing to do.'),
    ('marketplace.return.complaint_filed', '{order_number,request_number}'::text[], 'شكوى على طلب إرجاع', 'قُدمت شكوى على طلب الإرجاع {request_number} (الطلب {order_number}). الطلب الآن قيد مراجعة المنصة.', 'Complaint on a return', 'A complaint was filed on return {request_number} (order {order_number}). The platform team is reviewing it.'),
    ('marketplace.return.escalated', '{order_number,request_number}'::text[], 'مرتجع يحتاج مراجعة', 'تم تحويل المرتجع {request_number} إلى قائمة مراجعة المرتجعات.', 'A return needs review', 'Return {request_number} was moved to the returns review queue.'),
    ('marketplace.return.received', '{order_number,request_number,showroom_name}'::text[], 'تم استلام المرتجع', 'استلم {showroom_name} المرتجع الخاص بالطلب {request_number}.', 'Your return was received', '{showroom_name} received the items of your return {request_number}.'),
    ('marketplace.return.rejected', '{order_number,request_number,showroom_name,message}'::text[], 'تم رفض طلبك', 'رفض {showroom_name} طلب الإرجاع {request_number}. {message}', 'Your request was rejected', '{showroom_name} rejected your return request {request_number}. {message}'),
    ('marketplace.return.requested', '{order_number,request_number,showroom_name}'::text[], 'طلب إرجاع جديد', 'وصلك طلب إرجاع أو استبدال {request_number} للطلب {order_number}. لديك 72 ساعة للرد.', 'New return request', 'A return or exchange request {request_number} arrived for order {order_number}. You have 72 hours to respond.'),
    ('marketplace.return.seller_reminder', '{order_number,request_number,hours_left}'::text[], 'تذكير بطلب إرجاع', 'طلب الإرجاع {request_number} ينتظر ردك. المتبقي {hours_left} ساعة.', 'Reminder: return request', 'Return request {request_number} is waiting for you. {hours_left} hours left.'),
    ('marketplace.return.shipped', '{order_number,request_number}'::text[], 'المنتج في الطريق إليك', 'شحن المشتري منتج طلب الإرجاع {request_number} (الطلب {order_number}). أكّد الاستلام عند وصوله.', 'The return is on its way', 'The buyer shipped the items of return {request_number} (order {order_number}). Mark them received when they arrive.')
  ) as v(key, variables, title_ar, body_ar, title_en, body_en)
 where t.key = v.key;

delete from public.marketplace_seller_message_presets where action in ('return_admin_approve', 'return_admin_reject');

alter table public.marketplace_seller_message_presets drop constraint if exists ck_marketplace_seller_presets_action;
alter table public.marketplace_seller_message_presets add constraint ck_marketplace_seller_presets_action CHECK ((action = ANY (ARRAY['approve'::text, 'image_reject'::text, 'order_cancel_buyer'::text, 'order_cancel_seller'::text, 'payment_issue'::text, 'reinstate'::text, 'reject'::text, 'return_reason'::text, 'return_reject'::text, 'revoke'::text, 'suspend'::text])));

commit;
