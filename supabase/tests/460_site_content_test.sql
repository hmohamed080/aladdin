-- pgTAP: site content (docs/database/site-content.md; 20261206090001_site_content.sql).
--
--   A. SHAPE       three closed tables; the migration publishes nothing; only the public read is open to anon.
--   B. ACCESS      a non-admin reads and writes nothing; an Administrator reads but cannot write; Super Admin writes.
--   C. DRAFT       content shape and allowed section types are enforced; a stale draft is refused.
--   D. PUBLISH     publish, restore, unpublish and discard; versions and events are append-only.
--
-- Fixtures (seed): 55555555 (Administrator), 11111111 (made Super Admin HERE), 70000001 (not an admin).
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

select set_config('t.content', '{"schema":1,"sections":[{"id":"deals","data":{"type":"deals_bar","href":"/market","text":{"ar":"أ","en":"A"}}}]}', true);

-- A. SHAPE
select is((select count(*)::int from public.site_pages), 7, 'seven pages are seeded');
select is((select count(*)::int from public.site_page_versions), 0, 'the migration publishes nothing');
select ok(not has_table_privilege('anon', 'public.site_pages', 'SELECT') and not has_table_privilege('authenticated', 'public.site_pages', 'SELECT'), 'pages are not readable directly');
select ok(not has_table_privilege('authenticated', 'public.site_page_versions', 'INSERT'), 'versions cannot be written directly');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.site_pages'::regclass, 'public.site_page_versions'::regclass, 'public.site_page_events'::regclass)), 'RLS is on');
select ok(has_function_privilege('anon', 'public.site_published_page(text)', 'EXECUTE'), 'the public read is open to anon');
select ok(not has_function_privilege('anon', 'public.admin_site_page_publish(text,integer,text)', 'EXECUTE'), 'anon cannot publish');
select ok(not has_function_privilege('authenticated', 'app.site_page_lock(text,integer)', 'EXECUTE'), 'internal helpers are closed');
select is(public.site_published_page('marketplace_home'), null, 'an unpublished page returns null');

-- B. ACCESS
select pg_temp.act_as('70000001-0000-4000-8000-000000000001');
select throws_ok($$ select * from public.admin_site_pages() $$, '42501', null, 'a non-admin cannot list pages');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', current_setting('t.content')::jsonb, 0) $$, '42501', null, 'a non-admin cannot save');
select pg_temp.back();

select pg_temp.act_as('55555555-5555-4555-8555-555555555555');
select is((select count(*)::int from public.admin_site_pages()), 7, 'an Administrator lists the pages');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', current_setting('t.content')::jsonb, 0) $$, '42501', null, 'an Administrator cannot save');
select pg_temp.back();

-- C. DRAFT
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$ select public.admin_site_page_save_draft('nope', current_setting('t.content')::jsonb, 0) $$, '22023', 'unknown page', 'an unknown page is refused');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', '{"sections":[]}'::jsonb, 0) $$, '22023', 'invalid page content', 'a missing schema is refused');
select throws_ok($$ select public.admin_site_page_save_draft('landing', current_setting('t.content')::jsonb, 0) $$, '22023', 'section type is not allowed on this page', 'a Marketplace section is refused on the landing page');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', '{"schema":1,"sections":[{"id":"a","data":{"type":"newsletter"}},{"id":"a","data":{"type":"newsletter"}}]}'::jsonb, 0) $$, '22023', 'invalid or duplicate section id', 'a duplicate id is refused');
select throws_ok($$ select public.admin_site_page_publish('marketplace_home', 0, 'nothing yet') $$, '22023', 'there is no draft to publish', 'publishing without a draft is refused');
select is(public.admin_site_page_save_draft('marketplace_home', current_setting('t.content')::jsonb, 0), 1, 'a draft is saved');
select throws_ok($$ select public.admin_site_page_save_draft('marketplace_home', current_setting('t.content')::jsonb, 0) $$, '22023', 'stale draft', 'a stale draft is refused');
select is(public.site_published_page('marketplace_home'), null, 'a draft is not public');

-- D. PUBLISH
select throws_ok($$ select public.admin_site_page_publish('marketplace_home', 1, ' ') $$, '22023', null, 'a reason is required');
select is(public.admin_site_page_publish('marketplace_home', 1, 'first publish'), 1, 'publish creates version 1');
select is(public.site_published_page('marketplace_home') -> 'content', current_setting('t.content')::jsonb, 'the published content is public');
select is(public.admin_site_page('marketplace_home') -> 'draft', 'null'::jsonb, 'publishing clears the draft');
select is(public.admin_site_page_restore('marketplace_home', 1, 2, 'bring it back'), 3, 'restore copies a version into the draft');
select throws_ok($$ select public.admin_site_page_restore('marketplace_home', 9, 3, 'missing') $$, '22023', 'unknown version', 'an unknown version is refused');
select is(public.admin_site_page_discard_draft('marketplace_home', 3, 'not needed'), 4, 'a draft is discarded');
select is(public.admin_site_page_unpublish('marketplace_home', 'back to the shipped design'), true, 'unpublish');
select is(public.site_published_page('marketplace_home'), null, 'an unpublished page returns null again');
select is(public.admin_site_page_unpublish('marketplace_home', 'again'), false, 'unpublishing twice does nothing');
select is(jsonb_array_length(public.admin_site_page('marketplace_home') -> 'events'), 4, 'publish, restore, discard and unpublish are recorded');
select pg_temp.back();

select throws_ok($$ update public.site_page_versions set number = 2 $$, '23514', null, 'versions are append-only');
select throws_ok($$ delete from public.site_page_events $$, '23514', null, 'events are append-only');

select * from finish();
rollback;
