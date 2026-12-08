-- migration-policy: destructive-reviewed - drops only the CHECK on public.upload_limit_events.action and re-adds it widened by one value ('gallery_limit_changed') in the same transaction (every existing row satisfies the new rule); the replaced functions keep their signatures and only add to their answers or change one literal bound into a setting.
-- Admin-set gallery size (ADR-0034 follow-up, owner request 2026-12-07).
--
-- The number of files a showroom keeps in its gallery was a constant (2000) in the gallery upload request. It is now one
-- of the admin's upload settings (public.upload_limit_settings.gallery_max_files, default 2000, between 10 and 20000),
-- changed by a Super Admin with media_limits.manage through admin_upload_gallery_limit_set, with a reason and a trail
-- entry like every other upload setting. A Super Admin exemption (app.upload_exempt) still lifts it. This is a
-- per-showroom file count: it is not the five media slots of one product.

alter table public.upload_limit_settings
  add column gallery_max_files integer not null default 2000 check (gallery_max_files between 10 and 20000);

do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.upload_limit_events'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%limits_changed%' loop
    execute format('alter table public.upload_limit_events drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.upload_limit_events add constraint upload_limit_events_action_ck
  check (action in ('limits_changed', 'exemption_added', 'exemption_removed', 'gallery_limit_changed'));

-- The read: the settings answer gains the gallery size (same signature).
create or replace function public.admin_upload_limits_get()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.upload_limits_assert(false);
  return jsonb_build_object(
    'settings', (select jsonb_build_object('hourly_uploads', s.hourly_uploads, 'hourly_attempts', s.hourly_attempts,
                   'storage_quota_mb', s.storage_quota_mb, 'gallery_max_files', s.gallery_max_files,
                   'updated_at', s.updated_at) from public.upload_limit_settings s),
    'exemptions', coalesce((select jsonb_agg(jsonb_build_object(
          'id', e.id,
          'subject_type', case when e.user_id is null then 'organization' else 'user' end,
          'subject_id', coalesce(e.user_id, e.organization_id),
          'label', coalesce(p.display_name, o.name, left(coalesce(e.user_id, e.organization_id)::text, 8)),
          'reason', e.reason, 'created_at', e.created_at) order by e.created_at desc)
        from public.upload_limit_exemptions e
        left join public.profiles p on p.user_id = e.user_id
        left join public.organizations o on o.id = e.organization_id
       where e.revoked_at is null), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(x.j order by x.id desc) from (
        select ev.id, jsonb_build_object('id', ev.id, 'at', ev.at, 'action', ev.action, 'detail', ev.detail,
                 'reason', ev.reason, 'actor_id', ev.actor_id) as j
          from public.upload_limit_events ev order by ev.id desc limit 30) x), '[]'::jsonb));
end;
$$;

create function public.admin_upload_gallery_limit_set(p_max_files integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := app.upload_limits_assert(true); s public.upload_limit_settings;
begin
  if p_reason is null or char_length(btrim(p_reason)) not between 3 and 500 then
    raise exception 'a reason of 3-500 characters is required' using errcode = '22023';
  end if;
  if p_max_files is null or p_max_files not between 10 and 20000 then
    raise exception 'the limits are outside the allowed range' using errcode = '22023';
  end if;
  select * into strict s from public.upload_limit_settings for update;
  if s.gallery_max_files = p_max_files then
    return jsonb_build_object('changed', false);
  end if;
  update public.upload_limit_settings set gallery_max_files = p_max_files, updated_at = now(), updated_by = v_actor where id;
  insert into public.upload_limit_events (action, detail, actor_id, reason)
  values ('gallery_limit_changed', jsonb_build_object('from', s.gallery_max_files, 'to', p_max_files), v_actor, btrim(p_reason));
  return jsonb_build_object('changed', true);
end;
$$;
revoke all on function public.admin_upload_gallery_limit_set(integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_upload_gallery_limit_set(integer, text) to authenticated;

-- The gallery upload request reads the setting instead of the constant (the only change to its body).
do $patch$
declare
  v_def text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.marketplace_gallery_file_request_upload(uuid,text)'::regprocedure);
  v_new := replace(v_def, 'if v_open >= 2000 and not app.upload_exempt(',
    'if v_open >= (select gallery_max_files from public.upload_limit_settings) and not app.upload_exempt(');
  if v_new = v_def then raise exception 'gallery limit patch failed (request_upload)'; end if;
  execute v_new;
end
$patch$;
