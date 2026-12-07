-- pgTAP: site media (docs/decisions/ADR-0033-site-media-upload.md; 20261206120001_site_media.sql).
--
--   A. SHAPE     the table is closed; only the public read is open to anon.
--   B. ACCESS    a non-admin and an Administrator write nothing; an Administrator may list; Super Admin writes.
--   C. UPLOAD    prepare, finalize and abandon: type and name checks, pending is never public, ready is.
--   D. USE       a page may only point at a ready picture; a picture used by a draft cannot be deleted.
--   E. DELETE    a reason is required; the row stays with who deleted it; a deleted picture is gone for good.
--
-- Fixtures (seed): 55555555 (Administrator), 11111111 (made Super Admin HERE), 70000001 (not an admin).
-- Every row is created INSIDE this transaction; the file rolls back.
create extension if not exists pgtap;

begin;
select plan(34);

update auth.users set email_confirmed_at = now()
  where id in ('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555555', '70000001-0000-4000-8000-000000000001');
insert into public.admin_role_assignments (user_id, role_id, scope_type, assigned_by)
select '11111111-1111-4111-8111-111111111111', r.id, 'platform', '55555555-5555-4555-8555-555555555555'
from public.admin_roles r where r.key = 'super_admin';

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function pg_temp.back() returns void language plpgsql as $$
begin
  reset role;
end;
$$;

-- A. SHAPE
select ok((select relrowsecurity from pg_class where oid = 'public.site_media'::regclass), 'RLS is on for site_media');
select ok(not has_table_privilege('authenticated', 'public.site_media', 'SELECT') and not has_table_privilege('anon', 'public.site_media', 'SELECT')
          and not has_table_privilege('authenticated', 'public.site_media', 'INSERT'), 'the table cannot be read or written directly');
select ok(not has_function_privilege('anon', 'public.admin_site_media_prepare(text,text)', 'EXECUTE'), 'anon cannot reserve a picture');
select ok(has_function_privilege('anon', 'public.site_media_public(uuid)', 'EXECUTE'), 'the public read is open to anon');

-- B. ACCESS
select pg_temp.act_as('70000001-0000-4000-8000-000000000001');
select throws_ok($$ select public.admin_site_media_prepare('image/webp', 'x') $$, '42501', null, 'a non-admin cannot reserve a picture');
select throws_ok($$ select * from public.admin_site_media_list() $$, '42501', null, 'a non-admin cannot list pictures');
select pg_temp.back();

select pg_temp.act_as('55555555-5555-4555-8555-555555555555');
select is((select count(*)::int from public.admin_site_media_list()), 0, 'an Administrator lists the pictures (none yet)');
select throws_ok($$ select public.admin_site_media_prepare('image/webp', 'x') $$, '42501', null, 'an Administrator cannot reserve a picture');
select throws_ok($$ select public.admin_site_media_delete(gen_random_uuid(), 'no longer needed') $$, '42501', null, 'an Administrator cannot delete a picture');
select pg_temp.back();

-- C. UPLOAD
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$ select public.admin_site_media_prepare('image/gif', 'x') $$, '22023', 'unsupported picture type', 'a type other than png, jpeg or webp is refused');
select throws_ok($$ select public.admin_site_media_prepare('image/webp', repeat('a', 81)) $$, '22023', 'the name is too long', 'a name over 80 characters is refused');
select set_config('t.pic', public.admin_site_media_prepare('image/webp', '  Hero  ') ->> 'id', true);
select pg_temp.back();
select is((select status || '/' || label from public.site_media where id = current_setting('t.pic')::uuid), 'pending/Hero', 'a reserved picture is pending and its name is trimmed');
select is((select storage_key from public.site_media where id = current_setting('t.pic')::uuid), 'site/shared/' || current_setting('t.pic') || '/original.webp', 'the key is built from the id and the type');
select is(public.site_media_public(current_setting('t.pic')::uuid), null, 'a pending picture is not public');

select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$ select public.admin_site_media_finalize(gen_random_uuid(), 10, repeat('a', 64)) $$, '22023', 'unknown or finished picture', 'an unknown picture cannot be finished');
select is(public.admin_site_media_finalize(current_setting('t.pic')::uuid, 10, repeat('a', 64)), true, 'finalize makes the picture ready');
select throws_ok($$ select public.admin_site_media_finalize(current_setting('t.pic')::uuid, 10, repeat('a', 64)) $$, '22023', 'unknown or finished picture', 'a finished picture cannot be finished again');
select is(public.site_media_public(current_setting('t.pic')::uuid) ->> 'content_type', 'image/webp', 'a ready picture is public');
select is((select in_use from public.admin_site_media_list() where id = current_setting('t.pic')::uuid), false, 'the list shows the picture, not yet used');
select set_config('t.pic2', public.admin_site_media_prepare('image/png', null) ->> 'id', true);
select is(public.admin_site_media_abandon(current_setting('t.pic2')::uuid), true, 'a pending picture is given back');
select is(public.admin_site_media_abandon(current_setting('t.pic')::uuid), false, 'a ready picture is not removed by abandon');
select pg_temp.back();
select is((select count(*)::int from public.site_media where id = current_setting('t.pic2')::uuid), 0, 'the abandoned picture left no row');

-- D. USE
select set_config('t.with', format('{"schema":1,"sections":[{"id":"deals","data":{"type":"deals_bar","image":"/site-media/%s.webp"}}]}', current_setting('t.pic')), true);
select set_config('t.ghost', '{"schema":1,"sections":[{"id":"deals","data":{"type":"deals_bar","image":"/site-media/00000000-0000-4000-8000-000000000000.webp"}}]}', true);
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', current_setting('t.ghost')::jsonb, 0) $$, '22023', 'a picture used on the page is not available', 'a page cannot point at a picture that does not exist');
select is(public.admin_site_page_save_draft('marketplace_home', current_setting('t.with')::jsonb, 0), 1, 'a page can use a ready picture');
select is((select in_use from public.admin_site_media_list() where id = current_setting('t.pic')::uuid), true, 'the list shows the picture as used');
select throws_ok($$ select public.admin_site_media_delete(current_setting('t.pic')::uuid, 'no longer needed') $$, '23503', 'the picture is used by a page', 'a picture used by a draft is not deleted');
select is(public.admin_site_page_discard_draft('marketplace_home', 1, 'not needed'), 2, 'the draft is discarded');

-- E. DELETE
select throws_ok($$ select public.admin_site_media_delete(current_setting('t.pic')::uuid, ' ') $$, '22023', null, 'a reason is required');
select is(public.admin_site_media_delete(current_setting('t.pic')::uuid, 'no longer needed'), 'site/shared/' || current_setting('t.pic') || '/original.webp', 'an unused picture is deleted and its key returned');
select throws_ok($$ select public.admin_site_media_delete(current_setting('t.pic')::uuid, 'again please') $$, '22023', 'unknown picture', 'a deleted picture cannot be deleted again');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', current_setting('t.with')::jsonb, 2) $$, '22023', 'a picture used on the page is not available', 'a deleted picture can no longer be used');
select pg_temp.back();
select is((select status || '/' || deleted_by::text || '/' || delete_reason from public.site_media where id = current_setting('t.pic')::uuid),
          'deleted/11111111-1111-4111-8111-111111111111/no longer needed', 'the row stays, with who deleted it and why');
select is(public.site_media_public(current_setting('t.pic')::uuid), null, 'a deleted picture is not public');
select throws_ok($$ delete from public.site_media where id = current_setting('t.pic')::uuid $$, '23514', 'a recorded picture is never deleted; mark it deleted', 'a recorded picture cannot be hard-deleted');

select * from finish();
rollback;
