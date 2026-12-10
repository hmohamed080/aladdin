-- pgTAP: product ratings and reviews (20261209210001_marketplace_product_reviews.sql)
--
--   A. SHAPE    RLS on, no client write grant, function privileges.
--   B. PENDING  only the caller's own DELIVERED orders ask for a review.
--   C. SUBMIT   delivered buyers only, validation, one review per buyer and product, editable.
--   D. PUBLIC   summary, distribution, first name only, paging, card rating, products that are not public.
--   E. RLS      a buyer reads only their own rows and cannot write the table.
--   F. HIDE     admin permission only; a hidden review leaves the public page and the card and stays hidden after an edit.
--
-- Orders are inserted directly in the state under test (the state machine is tested in 300).
-- Fixtures (seed-pilot): showroom A 9c000000-…001 (owner 70000001), buyers 70000009 and 70000003, super admin 55555555.
create extension if not exists pgtap;

begin;
select no_plan();

update auth.users set email_confirmed_at = now()
  where id in ('70000001-0000-4000-8000-000000000001', '55555555-5555-4555-8555-555555555555');
select set_config('t.a', '9c000000-cccc-4ccc-8ccc-000000000001', true);
select set_config('t.seller', '70000001-0000-4000-8000-000000000001', true);
select set_config('t.buyer', '70000009-0000-4000-8000-000000000009', true);
select set_config('t.buyer2', '70000003-0000-4000-8000-000000000003', true);
select set_config('t.admin', '55555555-5555-4555-8555-555555555555', true);

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (current_setting('t.a')::uuid, 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

create function pg_temp.as_user(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
$$;

-- two in-stock published products and one draft
select pg_temp.as_user(current_setting('t.seller'));
select set_config('t.p1', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper', 'name_ar', 'ورق تقييم أول', 'name_en', 'Rvw first paper',
  'slug', 'rvw-first', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'RVW-1', 'selling_unit', 'roll', 'price_egp', 100,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
select set_config('t.p2', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper', 'name_ar', 'ورق تقييم ثان', 'name_en', 'Rvw second paper',
  'slug', 'rvw-second', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'RVW-2', 'selling_unit', 'roll', 'price_egp', 250,
    'attributes', jsonb_build_object('color', 'cream', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
select set_config('t.draft', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper', 'name_ar', 'مسودة تقييم', 'name_en', 'Rvw draft', 'slug', 'rvw-draft',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'RVW-D', 'selling_unit', 'roll', 'price_egp', 1)))) ->> 'id'), true);
select set_config('t.loc', public.marketplace_seller_default_location(current_setting('t.a')::uuid)::text, true);
select public.marketplace_seller_stock_adjust((select id from public.marketplace_product_variants where sku = 'RVW-1'),
  current_setting('t.loc')::uuid, 25, 'rvw-stock-0001');
select public.marketplace_seller_stock_adjust((select id from public.marketplace_product_variants where sku = 'RVW-2'),
  current_setting('t.loc')::uuid, 25, 'rvw-stock-0002');
-- publication is gated by the media pipeline; for THIS fixture only, the publication trigger is bypassed
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now()
 where id in (current_setting('t.p1')::uuid, current_setting('t.p2')::uuid);
set local session_replication_role = origin;

-- one cash-on-delivery order with one line per given SKU; returns its id
create function pg_temp.mk_order(p_label text, p_status text, p_buyer text, p_name text, p_skus text[]) returns uuid language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into public.marketplace_orders (id, checkout_id, idempotency_key, buyer_user_id, seller_organization_id, status,
    payment_method, payment_status, fulfilment, governorate_key, address_text, buyer_name, buyer_phone,
    subtotal_egp, delivery_fee_egp, total_egp, delivery_estimate_earliest, delivery_estimate_latest, placed_at,
    paid_now_egp, balance_due_egp, stock_state, source, latitude, longitude)
  values (v_id, gen_random_uuid(), 'rvw-' || p_label || '-' || v_id, p_buyer::uuid, current_setting('t.a')::uuid, p_status,
    'cod', case when p_status = 'delivered' then 'collected' else 'pending' end, 'delivery', 'cairo', '12 Example Street, Maadi',
    p_name, '+201999000009', 450, 0, 450, current_date + 2, current_date + 4, now(),
    0, 450, case when p_status = 'new' then 'pending' else 'deducted' end, 'v2', 30.0, 31.2);
  insert into public.marketplace_order_items (order_id, product_id, variant_id, location_id, sku, name_ar, name_en, selling_unit,
    unit_price_egp, quantity, product_slug)
  select v_id, p.id, v.id, current_setting('t.loc')::uuid, v.sku, p.name_ar, p.name_en, 'roll', v.price_egp, 1, p.slug
    from public.marketplace_product_variants v join public.marketplace_products p on p.id = v.product_id
   where v.sku = any (p_skus);
  return v_id;
end;
$$;

-- buyer: both products delivered. buyer2: the first delivered, the second only shipped.
select set_config('t.o1', pg_temp.mk_order('done', 'delivered', current_setting('t.buyer'), 'Mona Adel', array['RVW-1', 'RVW-2'])::text, true);
select set_config('t.o2', pg_temp.mk_order('done2', 'delivered', current_setting('t.buyer2'), 'Karim Samy', array['RVW-1'])::text, true);
select set_config('t.o3', pg_temp.mk_order('way', 'shipped', current_setting('t.buyer2'), 'Karim Samy', array['RVW-2'])::text, true);

-- ---------------------------------------------------------------------------
-- A. SHAPE
-- ---------------------------------------------------------------------------
select has_table('public', 'marketplace_product_reviews', 'A1 reviews table exists');
select ok((select relrowsecurity from pg_class where oid = 'public.marketplace_product_reviews'::regclass), 'A2 RLS on');
select ok(has_table_privilege('authenticated', 'public.marketplace_product_reviews', 'select')
      and not has_table_privilege('authenticated', 'public.marketplace_product_reviews', 'insert')
      and not has_table_privilege('authenticated', 'public.marketplace_product_reviews', 'update')
      and not has_table_privilege('authenticated', 'public.marketplace_product_reviews', 'delete'), 'A3 clients may only select');
select ok(not has_table_privilege('anon', 'public.marketplace_product_reviews', 'select')
      and not has_table_privilege('service_role', 'public.marketplace_product_reviews', 'select'), 'A4 no anon or service grant');
select ok(has_function_privilege('anon', 'public.marketplace_public_reviews(text, integer, integer)', 'execute'), 'A5 anon reads public reviews');
select ok(not has_function_privilege('anon', 'public.marketplace_review_pending(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.marketplace_review_submit(text, integer, text, text)', 'execute')
      and not has_function_privilege('anon', 'public.admin_marketplace_review_set_hidden(uuid, boolean, text)', 'execute'), 'A6 anon cannot ask, rate or hide');
select ok(not has_function_privilege('anon', 'app.marketplace_product_is_public(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'app.marketplace_product_is_public(uuid)', 'execute'), 'A7 the visibility helper is internal');

-- ---------------------------------------------------------------------------
-- B. PENDING
-- ---------------------------------------------------------------------------
select pg_temp.as_user(current_setting('t.buyer'));
select is(jsonb_array_length(public.marketplace_review_pending()), 2, 'B1 both delivered products wait for a review');
select is(jsonb_array_length(public.marketplace_review_pending(current_setting('t.o1')::uuid)), 2, 'B2 ...also when asked for that order');
select is(jsonb_array_length(public.marketplace_review_pending(current_setting('t.o2')::uuid)), 0, 'B3 another buyer''s order gives nothing');
select pg_temp.as_user(current_setting('t.buyer2'));
select is(public.marketplace_review_pending() #>> '{0,slug}', 'rvw-first', 'B4 the delivered product is asked for');
select is(jsonb_array_length(public.marketplace_review_pending()), 1, 'B5 the shipped one is not');
select pg_temp.as_anon();
select throws_ok($$select public.marketplace_review_pending()$$, '42501', 'authentication required', 'B6 anonymous refused');

-- ---------------------------------------------------------------------------
-- C. SUBMIT
-- ---------------------------------------------------------------------------
select throws_ok($$select public.marketplace_review_submit('rvw-first', 5)$$, '42501', 'authentication required', 'C1 anonymous refused');
select pg_temp.as_user(current_setting('t.seller'));
select throws_ok($$select public.marketplace_review_submit('rvw-first', 5)$$, '42501', 'mp:review_not_allowed', 'C2 someone who never bought it cannot rate it');
select pg_temp.as_user(current_setting('t.buyer2'));
select throws_ok($$select public.marketplace_review_submit('rvw-second', 5)$$, '42501', 'mp:review_not_allowed', 'C3 a shipped, not yet delivered, order cannot rate');
select pg_temp.as_user(current_setting('t.buyer'));
select throws_ok($$select public.marketplace_review_submit('rvw-first', 0)$$, '22023', 'mp:rating_invalid', 'C4 zero stars refused');
select throws_ok($$select public.marketplace_review_submit('rvw-first', 6)$$, '22023', 'mp:rating_invalid', 'C5 six stars refused');
select throws_ok($$select public.marketplace_review_submit('rvw-first', null)$$, '22023', 'mp:rating_invalid', 'C6 a rating is required');
select throws_ok($$select public.marketplace_review_submit('rvw-first', 5, repeat('a', 121))$$, '22023', 'mp:review_title_too_long', 'C7 title limit');
select throws_ok($$select public.marketplace_review_submit('rvw-first', 5, null, repeat('a', 2001))$$, '22023', 'mp:review_body_too_long', 'C8 comment limit');
select throws_ok($$select public.marketplace_review_submit('rvw-nothing', 5)$$, 'P0002', 'mp:product_not_found', 'C9 unknown product');
select is(public.marketplace_review_submit('rvw-first', 5, '  Great  ', '   ') ->> 'status', 'published', 'C10 a delivered buyer''s review is published at once');
select is((select title || '|' || coalesce(body, 'null') from public.marketplace_product_reviews
           where buyer_user_id = current_setting('t.buyer')::uuid and product_id = current_setting('t.p1')::uuid),
  'Great|null', 'C11 text is trimmed and an empty comment is stored as null');
select is(jsonb_array_length(public.marketplace_review_pending()), 1, 'C12 a reviewed product is not asked for again');
select is(public.marketplace_review_submit('rvw-first', 4, 'Good', 'Easy to hang') ->> 'status', 'published', 'C13 the buyer can edit');
select is((select count(*)::int || '/' || max(rating)::int from public.marketplace_product_reviews
           where buyer_user_id = current_setting('t.buyer')::uuid and product_id = current_setting('t.p1')::uuid),
  '1/4', 'C14 ...and still has one review, with the new rating');
select pg_temp.as_user(current_setting('t.buyer2'));
select is(public.marketplace_review_submit('rvw-first', 5) ->> 'status', 'published', 'C15 a rating without text is enough');

-- ---------------------------------------------------------------------------
-- D. PUBLIC
-- ---------------------------------------------------------------------------
select pg_temp.as_anon();
set local role anon;
select set_config('t.pub', public.marketplace_public_reviews('rvw-first')::text, true);
select set_config('t.page', public.marketplace_public_reviews('rvw-first', 1, 1)::text, true);
select set_config('t.none', public.marketplace_public_reviews('rvw-second')::text, true);
select set_config('t.card', (select i::text from jsonb_array_elements(public.marketplace_public_browse(p_query => 'rvw first') -> 'items') i limit 1), true);
select set_config('t.card2', (select i::text from jsonb_array_elements(public.marketplace_public_browse(p_query => 'rvw second') -> 'items') i limit 1), true);
reset role;
select is((current_setting('t.pub')::jsonb ->> 'count')::int, 2, 'D1 two published reviews');
select is((current_setting('t.pub')::jsonb ->> 'average')::numeric, 4.5, 'D2 average of 4 and 5');
select is(current_setting('t.pub')::jsonb -> 'distribution', '{"1": 0, "2": 0, "3": 0, "4": 1, "5": 1}'::jsonb, 'D3 distribution per star');
select ok(current_setting('t.pub')::jsonb -> 'items' @> '[{"buyer":"Mona","verified":true}]'::jsonb, 'D4 the reviewer is shown by first name');
select ok(position('Adel' in current_setting('t.pub')) = 0
      and position(current_setting('t.buyer') in current_setting('t.pub')) = 0
      and position(current_setting('t.o1') in current_setting('t.pub')) = 0
      and position('+2019990' in current_setting('t.pub')) = 0, 'D5 no family name, user id, order id or phone leaves the database');
select is(jsonb_array_length(current_setting('t.page')::jsonb -> 'items') || '/' || (current_setting('t.page')::jsonb ->> 'count'), '1/2',
  'D6 a page is limited while the count covers all reviews');
select ok((current_setting('t.none')::jsonb ->> 'count')::int = 0 and current_setting('t.none')::jsonb -> 'average' = 'null'::jsonb
      and current_setting('t.none')::jsonb -> 'items' = '[]'::jsonb, 'D7 no reviews yet: empty summary');
select is((current_setting('t.card')::jsonb ->> 'rating_avg') || '/' || (current_setting('t.card')::jsonb ->> 'rating_count'), '4.5/2', 'D8 the card carries the rating');
select ok(current_setting('t.card2')::jsonb -> 'rating_avg' = 'null'::jsonb and (current_setting('t.card2')::jsonb ->> 'rating_count')::int = 0,
  'D9 an unrated card: null and 0');
select is(public.marketplace_public_reviews('rvw-draft'), null, 'D10 a product that is not public has no review page');
select is(public.marketplace_public_reviews('rvw-nothing'), null, 'D11 nor does an unknown one');

-- ---------------------------------------------------------------------------
-- E. RLS
-- ---------------------------------------------------------------------------
select pg_temp.as_user(current_setting('t.buyer2'));
set local role authenticated;
select set_config('t.mine', (select count(*)::text from public.marketplace_product_reviews), true);
select throws_ok($$update public.marketplace_product_reviews set rating = 1$$, '42501', null, 'E1 a buyer cannot write the table');
reset role;
select is(current_setting('t.mine'), '1', 'E2 a buyer reads only their own review');

-- ---------------------------------------------------------------------------
-- F. HIDE
-- ---------------------------------------------------------------------------
select set_config('t.r1', (select id::text from public.marketplace_product_reviews
  where buyer_user_id = current_setting('t.buyer')::uuid and product_id = current_setting('t.p1')::uuid), true);
select pg_temp.as_user(current_setting('t.buyer2'));
select throws_ok(format($$select public.admin_marketplace_review_set_hidden(%L, true)$$, current_setting('t.r1')), '42501', 'mp:not_permitted', 'F1 a buyer cannot hide a review');
select pg_temp.as_user(current_setting('t.seller'));
select throws_ok(format($$select public.admin_marketplace_review_set_hidden(%L, true)$$, current_setting('t.r1')), '42501', 'mp:not_permitted', 'F2 nor can the seller');
select pg_temp.as_user(current_setting('t.admin'));
select is(public.admin_marketplace_review_set_hidden(current_setting('t.r1')::uuid, true, ' abuse ') ->> 'status', 'hidden', 'F3 an admin hides it');
select is((select hidden_reason || '|' || (hidden_by::text = current_setting('t.admin'))::text from public.marketplace_product_reviews where id = current_setting('t.r1')::uuid),
  'abuse|true', 'F4 the reason and the admin are kept');
select is((public.marketplace_public_reviews('rvw-first') ->> 'count')::int, 1, 'F5 a hidden review leaves the public page');
select is((select i ->> 'rating_count' from jsonb_array_elements(public.marketplace_public_browse(p_query => 'rvw first') -> 'items') i limit 1), '1', 'F6 ...and the card');
select pg_temp.as_user(current_setting('t.buyer'));
select is(public.marketplace_review_submit('rvw-first', 5) ->> 'status', 'hidden', 'F7 editing does not publish a hidden review again');
select pg_temp.as_user(current_setting('t.admin'));
select is(public.admin_marketplace_review_set_hidden(current_setting('t.r1')::uuid, false) ->> 'status', 'published', 'F8 an admin shows it again');
select ok((select hidden_reason is null and hidden_by is null and hidden_at is null from public.marketplace_product_reviews where id = current_setting('t.r1')::uuid),
  'F9 the hide details are cleared');
select throws_ok(format($$select public.admin_marketplace_review_set_hidden(%L, true)$$, gen_random_uuid()), 'P0002', 'mp:review_not_found', 'F10 unknown review');

select * from finish();
rollback;
