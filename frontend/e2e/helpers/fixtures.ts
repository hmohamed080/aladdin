import { randomUUID } from "node:crypto";
import { psql } from "../global-setup";
import { E2E_PASSWORD } from "./auth";

/**
 * Direct LOCAL-DB fixtures for specs whose subject is NOT registration itself
 * (the legacy onboarding steps, the passwordless → password migration). The
 * canonical `/auth/sign-up` is password + Turnstile and applies the account
 * type at sign-up, so it can no longer produce these
 * intermediate states. Seeding them directly — the same way the product
 * seeds and pgTAP fixtures create identities — keeps those specs about their
 * own subject. LOCAL TEST DB ONLY (docker exec psql); never production.
 */

type FixtureOptions = {
  /** Stamp the known E2E password (default). `false` → a genuinely passwordless account. */
  password?: boolean;
  /** Record the three required consents the way `record_consent` does after sign-up (default true). */
  consented?: boolean;
  locale?: "en" | "ar";
};

/** A confirmed account with NO account type yet. Returns its user id. */
export function createConfirmedAccount(
  email: string,
  { password = true, consented = true, locale = "en" }: FixtureOptions = {},
): string {
  const id = randomUUID();
  const passwordSql = password ? `extensions.crypt('${E2E_PASSWORD}', extensions.gen_salt('bf'))` : "null";
  psql(`
begin;
-- GoTrue scans its token columns as non-null strings: they must be '' (as
-- GoTrue itself writes them), never NULL, or every login for the row fails.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data,
                        raw_user_meta_data, email_confirmed_at, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change,
                        email_change_token_current, reauthentication_token, phone_change, phone_change_token)
values ('${id}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '${email}',
        ${passwordSql}, '{"provider":"email","providers":["email"]}'::jsonb,
        '{"display_name":"E2E Fixture","locale":"${locale}"}'::jsonb, now(), now(), now(),
        '', '', '', '', '', '', '', '');
${
  consented
    ? `set local role authenticated;
set local request.jwt.claims = '{"sub":"${id}","role":"authenticated"}';
select public.record_consent(array['terms','privacy','pilot']::public.consent_type[], '${locale}');`
    : ""
}
commit;
`);
  return id;
}

const ALEXGLASS_ORG = "91000001-1111-4111-8111-000000000001";
const ALEXGLASS_OWNER = "71000001-0000-4000-8000-000000000001";

/**
 * An approved, B2B-shown UNIFIED product (ADR-0042) of another business, written the way a seller writes one (the save RPC as
 * the owner) and then approved as the platform would. With `savedBy`, it is also on that organization's shortlist. The seeds
 * hold no unified products on purpose: pgTAP counts them.
 */
export function createUnifiedProduct(nameEn: string, savedBy?: { orgId: string; email: string }): string {
  const id = randomUUID().slice(0, 8);
  const slug = `e2e-unified-${id}`;
  psql(`
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"${ALEXGLASS_OWNER}","role":"authenticated"}';
select public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', '${ALEXGLASS_ORG}', 'product_type_key', 'wallpaper', 'name_ar', '${nameEn}', 'name_en', '${nameEn}',
  'slug', '${slug}', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', '${slug}', 'selling_unit', 'roll',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000)))));
reset role;
insert into public.marketplace_product_audiences (product_id, audience)
  select p.id, a.code from public.marketplace_products p cross join public.product_audience_types a where p.slug = '${slug}'
  on conflict do nothing;
update public.marketplace_products set review_status = 'approved', reviewed_at = now() where slug = '${slug}';
${
  savedBy
    ? `insert into public.marketplace_saved_products (organization_id, marketplace_product_id, saved_by)
  select '${savedBy.orgId}', p.id, u.id from public.marketplace_products p, auth.users u
   where p.slug = '${slug}' and u.email = '${savedBy.email}';`
    : ""
}
commit;
`);
  return slug;
}

/** Take the fixtures out of every catalog and shortlist again. */
export function archiveUnifiedProducts(slugs: string[]): void {
  if (!slugs.length) return;
  const list = slugs.map((s) => `'${s}'`).join(",");
  psql(`
delete from public.marketplace_saved_products where marketplace_product_id in (select id from public.marketplace_products where slug in (${list}));
update public.marketplace_products set status = 'archived' where slug in (${list});
`);
}
