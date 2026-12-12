-- Marketplace: the public shop may show a seller's business logo.
--
-- The organization image (20261015090043) is a members-only object, and that migration left showing it publicly as
-- "a later, separately approved decision". The owner approved it on 2026-12-12 for ONE place: the seller row on the
-- product page and the storefront. Nothing about the storage rules changes: the bucket stays private, no policy is
-- added, no object is made public. The application reads the object with the backend credential and proxies the
-- bytes (the same shape as /market/media/<imageId>), and this function is the ONLY authority that decides it may.
--
-- It answers only while EVERY condition holds: the Marketplace is open, the slug belongs to a live organization that
-- is an enabled public seller (the storefront's own test), and the organization has a current 'ready' image.
-- A pending, superseded or removed image never matches. Service role only: it returns a storage key.
create or replace function public.marketplace_public_seller_logo_ref(p_slug text)
returns table (object_key text, content_type text, provider text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) > 120 or not app.marketplace_is_open() then
    return;
  end if;
  return query
    select i.object_key, i.content_type, coalesce(l.provider, 'supabase')::text
      from public.organizations o
      join public.organization_images i on i.id = o.logo_media_id and i.organization_id = o.id and i.state = 'ready'
      left join public.media_storage_locations l on l.namespace = 'organization' and l.object_key = i.object_key
     where o.slug = p_slug and o.deleted_at is null and app.marketplace_seller_is_public(o.id);
end;
$$;

comment on function public.marketplace_public_seller_logo_ref(text) is
  'Storage reference of a public seller''s current business logo, or no row. Service role only (the application proxies the bytes); every public-seller condition is re-checked on each call.';

revoke all on function public.marketplace_public_seller_logo_ref(text) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_public_seller_logo_ref(text) to service_role;
