-- Faculty sign in with their own email.
--
-- Before: approval assigned an @wellthyfy.in mail id and the faculty account
-- had to be created on it. Now the account uses the faculty member's own
-- address (by default the contact email they applied with; an admin may pick
-- another). Becoming faculty still needs an approved application AND its
-- private invite token, so nobody can make themselves faculty.
--
-- If that address already has a Wellthyfy (student) account, the faculty
-- member signs in and accepts the invitation: claim_faculty_invite() upgrades
-- the existing account instead of creating a second one.

-- ── Approve: any address, default the contact email ─────────────────────────
create or replace function public.approve_faculty_application(p_id uuid, p_email text default null, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a       public.faculty_applications;
  v_email text;
  v_token text;
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  select * into a from public.faculty_applications where id = p_id for update;
  if not found then raise exception 'Application not found'; end if;
  if a.status <> 'pending' then
    raise exception 'This application has already been %', a.status;
  end if;

  v_email := lower(trim(coalesce(nullif(trim(p_email), ''), a.contact_email)));
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then
    raise exception 'Enter a valid email address for the faculty account';
  end if;
  if exists (select 1 from public.faculty_applications where lower(assigned_email) = v_email and id <> p_id) then
    raise exception 'That email is already used by another faculty application';
  end if;
  if exists (select 1 from public.profiles where lower(email) = v_email and (role = 'faculty' or is_admin)) then
    raise exception 'That email already belongs to a faculty or admin account';
  end if;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  update public.faculty_applications
     set status = 'approved', assigned_email = v_email, invite_token = v_token,
         admin_note = nullif(trim(p_note), ''), reviewed_at = now(), reviewed_by = auth.uid()
   where id = p_id;

  return jsonb_build_object('token', v_token, 'email', v_email);
end $$;

-- ── Admin edit: same rule for the account email ─────────────────────────────
create or replace function public.admin_update_faculty_application(
  p_id uuid, p_full_name text, p_contact_email text, p_phone text, p_whatsapp text,
  p_address text, p_qualification text, p_experience text, p_assigned_email text
)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  a          public.faculty_applications;
  v_assigned text := nullif(lower(trim(coalesce(p_assigned_email, ''))), '');
  v_token    text;
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  select * into a from public.faculty_applications where id = p_id for update;
  if not found then raise exception 'Application not found'; end if;

  v_token := a.invite_token;

  -- Account email: only while an approved invitation is still open.
  if v_assigned is not null and v_assigned is distinct from lower(a.assigned_email) then
    if a.status <> 'approved' then
      raise exception 'The account email is set when the application is approved.';
    end if;
    if a.faculty_user_id is not null then
      raise exception 'The faculty account already exists, so its email can no longer be changed here.';
    end if;
    if v_assigned !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then
      raise exception 'Enter a valid email address for the faculty account';
    end if;
    if exists (
      select 1 from public.faculty_applications
      where lower(assigned_email) = v_assigned and id <> p_id
    ) then
      raise exception 'That email is already used by another faculty application';
    end if;
    if exists (select 1 from public.profiles where lower(email) = v_assigned and (role = 'faculty' or is_admin)) then
      raise exception 'That email already belongs to a faculty or admin account';
    end if;
    v_token := encode(gen_random_bytes(24), 'hex');
  else
    v_assigned := a.assigned_email;
  end if;

  update public.faculty_applications
     set full_name      = trim(p_full_name),
         contact_email  = lower(trim(p_contact_email)),
         phone          = trim(p_phone),
         whatsapp       = nullif(trim(coalesce(p_whatsapp, '')), ''),
         address        = trim(p_address),
         qualification  = nullif(trim(coalesce(p_qualification, '')), ''),
         experience     = nullif(trim(coalesce(p_experience, '')), ''),
         assigned_email = v_assigned,
         invite_token   = v_token
   where id = p_id;

  return case when a.status = 'approved' and a.faculty_user_id is null then v_token end;
end $$;

-- ── Invite lookup: also say whether the email already has an account ────────
drop function if exists public.get_faculty_invite(text);

create function public.get_faculty_invite(p_token text)
returns table (email text, full_name text, has_account boolean)
language sql
stable
security definer
set search_path = public
as $$
  select a.assigned_email, a.full_name,
         exists (select 1 from public.profiles p where lower(p.email) = lower(a.assigned_email))
  from public.faculty_applications a
  where a.invite_token = p_token
    and a.status = 'approved'
    and a.faculty_user_id is null
  limit 1
$$;

revoke all on function public.get_faculty_invite(text) from public;
grant execute on function public.get_faculty_invite(text) to anon, authenticated;

-- ── Accept an invitation with an existing account ───────────────────────────
-- The signed-in user's confirmed email must be the invited one, and the token
-- must match: the same proof handle_new_user() asks of a new sign-up.
create or replace function public.claim_faculty_invite(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_ok    boolean;
  app     public.faculty_applications;
begin
  if v_uid is null then
    raise exception 'Please sign in first.' using errcode = '42501';
  end if;

  select lower(u.email), u.email_confirmed_at is not null into v_email, v_ok
  from auth.users u where u.id = v_uid;
  if not coalesce(v_ok, false) then
    raise exception 'Confirm your email address first.' using errcode = '42501';
  end if;

  select * into app from public.faculty_applications
   where invite_token = p_token
     and status = 'approved'
     and faculty_user_id is null
   for update;
  if not found then
    raise exception 'This invitation is not valid or has already been used.' using errcode = '22023';
  end if;
  if lower(app.assigned_email) <> v_email then
    raise exception 'This invitation is for %. Sign in with that email to accept it.', app.assigned_email
      using errcode = '42501';
  end if;

  update public.profiles p set
    role              = 'faculty',
    full_name         = coalesce(nullif(p.full_name, ''), app.full_name),
    phone             = coalesce(nullif(p.phone, ''), app.phone),
    whatsapp          = coalesce(nullif(p.whatsapp, ''), app.whatsapp),
    address           = coalesce(nullif(p.address, ''), app.address),
    profile_completed = true
  where p.id = v_uid;

  update public.faculty_applications set faculty_user_id = v_uid where id = app.id;
  update public.courses set faculty_id = v_uid
   where application_id = app.id and faculty_id is null;
  update public.orders set faculty_id = v_uid
   where faculty_id is null
     and course_id in (select id from public.courses where application_id = app.id);
end $$;

revoke all on function public.claim_faculty_invite(text) from public, anon;
grant execute on function public.claim_faculty_invite(text) to authenticated;
