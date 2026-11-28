-- ===========================================================================
-- Email change: a current-password receipt is required to START a change (guard on auth.users.email_change)
--
-- WHY. The wanted flow (owner decision 2026-11-28) is: new address + current password, one code to the NEW address,
-- the old address stays the account email until that code is confirmed, then Auth notifies the old address. For that,
-- Auth's "secure email change" (double_confirm_changes) has to be OFF - and it is what stops a stolen session today:
-- a signed-in caller can reach GoTrue directly (PUT /auth/v1/user), past any password check the app makes. Verified on
-- a local GoTrue with it off: a session token alone moved the account to another address.
--
-- GoTrue records a requested change with a plain UPDATE of auth.users.email_change, so the authorization goes where
-- that write lands. The app server first calls public.account_password_confirm(password, 'email.change', new address)
-- as the user (database check, no CAPTCHA grant, one shared attempt budget). It issues the existing single-use
-- 60-second receipt, and the guard below spends it when GoTrue stores the pending address.
--
-- SCOPE. The guard acts only when email_change CHANGES to a non-empty address. Not intercepted: GoTrue rewriting the
-- same pending address (resend), clearing it on confirmation, sign-up, sign-in, password changes, and Admin API writes
-- of auth.users.email (they do not use email_change). Phone-login alias accounts keep their own guard on
-- auth.users.email (20261024090005).
--
-- LIMITS (observed locally). On a refusal GoTrue answers HTTP 500, and it has already mailed a code to the requested
-- address; that code is dead (nothing was stored). The guard also does not cover GoTrue writing auth.users.email
-- directly, which it would do with e-mail auto-confirm on: "Confirm email" must stay ON.
--
-- RELEASE ORDER. Turn secure email change off ONLY after this migration is applied and the app is promoted.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. 'email.change' receipts: same target rules as contact_email.set (a real lower-case address)
-- ---------------------------------------------------------------------------
create or replace function app.reauth_target_normalize(p_operation text, p_target text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_operation in ('secondary_phone.reserve', 'secondary_phone.change', 'secondary_phone.convert', 'primary_phone.change') then
    return app.require_canonical_phone(p_target);
  elsif p_operation in ('contact_email.set', 'email.change') then
    if p_target is null or p_target <> lower(btrim(p_target)) or char_length(p_target) > 254
       or p_target !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
       or right(p_target, 32) = '@craftsman-login.aladdin.invalid' then
      raise exception 'invalid email address' using errcode = '22023';
    end if;
    return p_target;
  elsif p_operation in ('password.change', 'contact_email.remove') then
    if p_target is distinct from 'self' then
      raise exception 'this operation takes no target' using errcode = '22023';
    end if;
    return p_target;
  elsif p_operation in ('backup.execute', 'backup.restore_test', 'backup.schedule_manage') then
    if p_target is distinct from 'acceptance' and p_target is distinct from 'production' then
      raise exception 'invalid backup environment' using errcode = '22023';
    end if;
    return p_target;
  end if;
  raise exception 'unsupported operation' using errcode = '22023';
end;
$$;
revoke all on function app.reauth_target_normalize(text, text) from public, anon, authenticated, service_role;

comment on function public.account_password_confirm(text, text, text) is
  'Checks the caller''s CURRENT password against their own Auth hash and returns {ok, receipt} (single-use, 60 s, bound to user + operation + target) or {ok:false, reason: wrong_password|locked|no_password}. Operations: secondary_phone.reserve|change|convert and primary_phone.change (target = canonical E.164), contact_email.set and email.change (target = lower-case address), password.change and contact_email.remove (target = ''self''), backup.execute|restore_test|schedule_manage (target = acceptance|production). ONE budget per account across every operation: 5 wrong passwords in 15 minutes lock confirmation for 15 minutes. Returns a status instead of raising so a failure is always counted.';

-- ---------------------------------------------------------------------------
-- 2. The guard
-- ---------------------------------------------------------------------------
create function app.email_change_password_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Nothing is being started: return BEFORE any application table is touched.
  if coalesce(new.email_change, '') = '' or new.email_change is not distinct from old.email_change then
    return new;
  end if;

  update app.reauth_receipts r
     set used_at = clock_timestamp()
   where r.user_id = new.id
     and r.operation = 'email.change'
     and r.target = lower(new.email_change)
     and r.used_at is null
     and r.expires_at > clock_timestamp();
  if found then
    return new;
  end if;

  raise exception 'email change is not authorized' using errcode = '42501';
end;
$$;
comment on function app.email_change_password_guard() is
  'BEFORE UPDATE OF email_change ON auth.users. Starting an email change (a new non-empty pending address) spends an unexpired email.change password receipt for exactly this user and address; otherwise raises 42501 and GoTrue rolls the request back. No bypass switch.';
revoke all on function app.email_change_password_guard() from public, anon, authenticated, service_role;

create trigger email_change_password_guard
  before update of email_change on auth.users
  for each row execute function app.email_change_password_guard();
