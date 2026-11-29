-- ===========================================================================
-- Email change: the 'email.change' current-password receipt
--
-- The app confirms the account password in the database (public.account_password_confirm, operation 'email.change',
-- target = the new address: no CAPTCHA grant, one shared attempt budget) before it asks Auth to start a change.
-- What stops the account from being moved is Auth's "secure email change" (double_confirm_changes): a code from the
-- current address AND one from the new address. It must stay ON.
--
-- This migration deliberately puts nothing in the path of Auth's own writes to auth.users. Auth sends the message and
-- records the send time in the same request; a database refusal there rolls the send time back, so Auth's per-account
-- send interval would no longer apply. Owner decision 2026-11-29.
--
-- Consequence: the password step is the app's. A signed-in caller can ask Auth directly to START a change, as today;
-- completing it still needs the code sent to the current address.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 'email.change' receipts: same target rules as contact_email.set (a real lower-case address)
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
