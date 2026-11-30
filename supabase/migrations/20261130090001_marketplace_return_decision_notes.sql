-- migration-policy: destructive-reviewed - re-creates one CHECK constraint with two more allowed values and rewrites the
-- DEFAULT texts of 11 seeded notification templates; no admin edit, no sent notification and no other row is touched.
-- Marketplace test log F30, F34, F41 (docs/operations/MARKETPLACE_ACCEPTANCE_TEST_LOG.md), owner decisions 2026-11-30.
-- No table, column, function or grant is added.
--
-- F41: every return notice called an exchange a return. The templates take {request_kind} ("إرجاع"/"استبدال",
--      "return"/"exchange"). The refund notices exist only for refunds and keep their text; the escalation notice goes through
--      the admin fan-out (one set of values for both languages), so its text names no kind. Sent notifications never change.
-- F34: the showroom was offered a complaint about its own rejection. It is no longer offered or accepted; the buyer keeps it.
-- F30: ready messages an admin can pick (and edit) when deciding a return; they live in the one preset system.

-- ---------------------------------------------------------------------------
-- 1. F41: the template texts
-- ---------------------------------------------------------------------------
update public.notification_templates t
   set variables = case when v.kind then t.variables || array['request_kind'] else t.variables end,
       default_title_ar = v.title_ar, default_body_ar = v.body_ar, default_title_en = v.title_en, default_body_en = v.body_en
  from (values
    ('marketplace.return.requested', true,
     'طلب {request_kind} جديد', 'وصلك طلب {request_kind} {request_number} للطلب {order_number}. لديك 72 ساعة للرد.',
     'New {request_kind} request', 'New {request_kind} request {request_number} for order {order_number}. You have 72 hours to respond.'),
    ('marketplace.return.approved', true,
     'تمت الموافقة على طلبك', 'وافق {showroom_name} على طلب ال{request_kind} {request_number}. {message}',
     'Your request was approved', '{showroom_name} approved your {request_kind} request {request_number}. {message}'),
    ('marketplace.return.rejected', true,
     'تم رفض طلبك', 'رفض {showroom_name} طلب ال{request_kind} {request_number}. {message}',
     'Your request was rejected', '{showroom_name} rejected your {request_kind} request {request_number}. {message}'),
    ('marketplace.return.received', true,
     'تم استلام المنتج', 'استلم {showroom_name} منتجات طلب ال{request_kind} {request_number}.',
     'Your items were received', '{showroom_name} received the items of your {request_kind} request {request_number}.'),
    ('marketplace.return.cancelled', true,
     'المشتري ألغى طلب ال{request_kind}', 'ألغى المشتري طلب ال{request_kind} {request_number} (الطلب {order_number}). لا يلزمك أي إجراء.',
     'Request cancelled by the buyer', 'The buyer cancelled {request_kind} request {request_number} (order {order_number}). You have nothing to do.'),
    ('marketplace.return.shipped', true,
     'المنتج في الطريق إليك', 'شحن المشتري منتج طلب ال{request_kind} {request_number} (الطلب {order_number}). أكّد الاستلام عند وصوله.',
     'The items are on their way', 'The buyer shipped the items of {request_kind} request {request_number} (order {order_number}). Mark them received when they arrive.'),
    ('marketplace.return.complaint_filed', true,
     'شكوى على طلب {request_kind}', 'قُدمت شكوى على طلب ال{request_kind} {request_number} (الطلب {order_number}). الطلب الآن قيد مراجعة المنصة.',
     'Complaint on your request', 'A complaint was filed on {request_kind} request {request_number} (order {order_number}). The platform team is reviewing it.'),
    ('marketplace.return.seller_reminder', true,
     'تذكير بطلب {request_kind}', 'طلب ال{request_kind} {request_number} ينتظر ردك. المتبقي {hours_left} ساعة.',
     'Reminder: {request_kind} request', 'The {request_kind} request {request_number} is waiting for you. {hours_left} hours left.'),
    ('marketplace.return.admin_reminder', true,
     'تذكير من الإدارة', 'تذكير من الإدارة: طلب ال{request_kind} {request_number} ينتظر إجراءك.',
     'Reminder from the administration', 'Reminder from the administration: {request_kind} request {request_number} is waiting for your action.'),
    ('marketplace.return.admin_decided', true,
     'قرار الإدارة في طلب ال{request_kind}', 'أصدرت الإدارة قرارًا في طلب ال{request_kind} {request_number}. {message}',
     'Administration decision on your request', 'The administration decided on {request_kind} request {request_number}. {message}'),
    ('marketplace.return.escalated', false,
     'طلب يحتاج مراجعة', 'تم تحويل الطلب {request_number} إلى قائمة مراجعة المرتجعات.',
     'A request needs review', 'Request {request_number} was moved to the returns review queue.')
  ) as v(key, kind, title_ar, body_ar, title_en, body_en)
 where t.key = v.key;

-- ---------------------------------------------------------------------------
-- 2. F30: the two preset actions (admin approve / admin reject) and their first messages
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

select pg_temp.extend_in_check('public.marketplace_seller_message_presets'::regclass, 'ck_marketplace_seller_presets_action', 'action',
  array['return_admin_approve', 'return_admin_reject']);

insert into public.marketplace_seller_message_presets (action, label_ar, label_en, text_ar, text_en, sort_order) values
  ('return_admin_approve', 'الصور تثبت العيب', 'Photos show the defect',
   'راجعنا الصور المرفقة وهي توضح العيب.', 'We reviewed the attached photos and they show the defect.', 10),
  ('return_admin_approve', 'المعرض لم يرد في المدة', 'The showroom did not reply in time',
   'انتهت مدة رد المعرض دون رد.', 'The showroom did not reply within the allowed time.', 20),
  ('return_admin_approve', 'الطلب مطابق للشروط', 'The request meets the conditions',
   'بعد المراجعة تبيّن أن الطلب مطابق لشروط الإرجاع والاستبدال.', 'After review, the request meets the return and exchange conditions.', 30),
  ('return_admin_reject', 'الصور لا تثبت العيب', 'Photos do not show a defect',
   'الصور المرفقة لا توضح وجود عيب.', 'The attached photos do not show a defect.', 10),
  ('return_admin_reject', 'المنتج مستخدم', 'The product was used',
   'تبيّن أن المنتج مستخدم ولا يستوفي الشروط.', 'The product was used and does not meet the conditions.', 20),
  ('return_admin_reject', 'خارج المدة المسموحة', 'Outside the allowed period',
   'الطلب قُدم بعد انتهاء المدة المسموحة.', 'The request was made after the allowed period.', 30);

-- ---------------------------------------------------------------------------
-- 3. Patches of the current definitions; every patch must match exactly once.
-- ---------------------------------------------------------------------------
do $do$
declare
  v_patch record;
  v_def text;
  v_old text;
begin
  for v_patch in
    select * from (values
      -- F41: the kind, in both languages
      ('app.marketplace_return_notify(uuid, text, text, text, text, integer)',
       'if p_to = ''buyer'' then',
       'v_ar := v_ar || jsonb_build_object(''request_kind'', case r.remedy when ''exchange'' then ''استبدال'' else ''إرجاع'' end);
  v_en := v_en || jsonb_build_object(''request_kind'', case r.remedy when ''exchange'' then ''exchange'' else ''return'' end);
  if p_to = ''buyer'' then'),
      -- F41: the headings of an admin decision
      ('app.marketplace_return_decide(uuid, text, text, uuid, text, text, numeric, text)',
       '''تمت الموافقة على طلب الإرجاع. ''',
       'case r.remedy when ''exchange'' then ''تمت الموافقة على طلب الاستبدال. '' else ''تمت الموافقة على طلب الإرجاع. '' end'),
      ('app.marketplace_return_decide(uuid, text, text, uuid, text, text, numeric, text)',
       'else ''تم رفض طلب الإرجاع. '' end;',
       'else case r.remedy when ''exchange'' then ''تم رفض طلب الاستبدال. '' else ''تم رفض طلب الإرجاع. '' end end;'),
      ('app.marketplace_return_decide(uuid, text, text, uuid, text, text, numeric, text)',
       '''The return was approved. ''',
       'case r.remedy when ''exchange'' then ''The exchange was approved. '' else ''The return was approved. '' end'),
      ('app.marketplace_return_decide(uuid, text, text, uuid, text, text, numeric, text)',
       'else ''The return was rejected. '' end;',
       'else case r.remedy when ''exchange'' then ''The exchange was rejected. '' else ''The return was rejected. '' end end;'),
      -- F34: not offered to the showroom after its own rejection ...
      ('app.marketplace_return_actions(uuid, text)',
       'elsif p_for = ''seller'' then',
       'elsif p_for = ''seller'' then
    v_complain := v_complain and not (r.status = ''rejected'' and r.decided_by_role is not distinct from ''seller'');'),
      -- ... and refused
      ('public.marketplace_return_complaint_file(uuid, text)',
       'if r.status not in (''rejected'', ''approved'', ''in_transit'', ''received'')',
       'if (v_role = ''seller'' and r.status = ''rejected'' and r.decided_by_role is not distinct from ''seller'')
     or r.status not in (''rejected'', ''approved'', ''in_transit'', ''received'')'),
      -- F30: the new actions can be listed and edited
      ('public.marketplace_order_reason_presets(text)',
       '''payment_issue'', ''return_reject'')',
       '''payment_issue'', ''return_reject'', ''return_admin_approve'', ''return_admin_reject'')'),
      ('public.admin_marketplace_seller_preset_save(uuid, text, text, text, text, text, boolean, integer, text)',
       '''return_reason'', ''return_reject'')',
       '''return_reason'', ''return_reject'', ''return_admin_approve'', ''return_admin_reject'')')
    ) as p(signature, old_text, new_text)
  loop
    v_def := replace(pg_get_functiondef(v_patch.signature::regprocedure), chr(13), '');
    v_old := replace(v_patch.old_text, chr(13), '');
    if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then
      raise exception 'return notes patch: expected exactly one match in %', v_patch.signature;
    end if;
    execute replace(v_def, v_old, replace(v_patch.new_text, chr(13), ''));
  end loop;
end;
$do$;
