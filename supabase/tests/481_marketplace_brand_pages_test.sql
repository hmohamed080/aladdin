-- pgTAP: brand pages (20261212100001_marketplace_brand_pages.sql)
--   A. SLUG   - the one definition of a brand's address.
--   B. SHAPE  - a single browse overload (a shorter one would make short calls ambiguous), public grants, no client grant on the slug helper.
--   C. READS  - the facets answer carries a brands list; browse accepts brands and an unknown brand matches nothing.
create extension if not exists pgtap;

begin;
select plan(11);

select is(app.marketplace_brand_slug('Mark'), 'mark', 'A1. lower case');
select is(app.marketplace_brand_slug('  MARK '), 'mark', 'A2. spelling and spaces do not make another brand');
select is(app.marketplace_brand_slug('Al-Ahram  Tiles!'), 'al-ahram-tiles', 'A3. runs of other characters become one hyphen');
select is(app.marketplace_brand_slug('--x--'), 'x', 'A4. hyphens at the ends are dropped');
select is(app.marketplace_brand_slug('الشركة'), null, 'A5. an Arabic-only brand has no address');
select is(app.marketplace_brand_slug(null), null, 'A6. no brand, no address');

select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'marketplace_public_browse'), 1,
  'B1. one browse function only');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'marketplace_public_browse' and p.prosecdef
             and exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""')
             and has_function_privilege('anon', p.oid, 'execute') and has_function_privilege('authenticated', p.oid, 'execute')
             and not has_function_privilege('service_role', p.oid, 'execute')), 1,
  'B2. browse is SECURITY DEFINER with an empty search_path, granted to anon + authenticated only');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'app' and p.proname = 'marketplace_brand_slug'
             and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute')
             and not has_function_privilege('service_role', p.oid, 'execute')), 1,
  'B3. the slug helper has no client grant');

select ok(jsonb_typeof(public.marketplace_public_facets() -> 'brands') = 'array', 'C1. the facets carry a brands list');
select is((public.marketplace_public_browse(p_brands => array['no-such-brand-zzz']) ->> 'total')::int, 0, 'C2. an unknown brand matches nothing');

select * from finish();
rollback;
