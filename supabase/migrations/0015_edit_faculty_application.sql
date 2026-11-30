-- Admin edit of a faculty application's details.
--
-- Applicants' contact and background details can be corrected at any stage.
-- For an APPROVED application whose account does not exist yet, the assigned
-- @wellthyfy.in mail id can be changed too; doing so rotates the invite token
-- so any earlier invitation link stops working.
--
-- Returns the application's current invite token (new if it was rotated), or
-- null when there is no open invitation.

drop function if exists public.change_faculty_invite(uuid, text, text);

create or replace function public.admin_update_faculty_application(
  p_id            uuid,
  p_full_name     text,
  p_contact_email text,
  p_phone         text,
  p_whatsapp      text,
  p_address       text,
  p_qualification text,
  p_experience    text,
  p_assigned_email text
) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  a         public.faculty_applications;
  v_assigned text := nullif(lower(trim(coalesce(p_assigned_email, ''))), '');
  v_token   text;
begin
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  select * into a from public.faculty_applications where id = p_id for update;
  if not found then raise exception 'Application not found'; end if;

  v_token := a.invite_token;

  -- Mail id: only while an approved invitation is still open.
  if v_assigned is not null and v_assigned is distinct from lower(a.assigned_email) then
    if a.status <> 'approved' then
      raise exception 'The mail id is assigned when the application is approved.';
    end if;
    if a.faculty_user_id is not null then
      raise exception 'The faculty account already exists, so its mail id can no longer be changed here.';
    end if;
    if v_assigned !~ '^[a-z0-9._%+-]+@wellthyfy\.in$' then
      raise exception 'The faculty mail id must be an @wellthyfy.in address';
    end if;
    if exists (
      select 1 from public.faculty_applications
      where lower(assigned_email) = v_assigned and id <> p_id
    ) then
      raise exception 'That mail id is already assigned to another applicant';
    end if;
    if exists (select 1 from public.profiles where lower(email) = v_assigned) then
      raise exception 'That mail id already has an account';
    end if;
    v_token := encode(gen_random_bytes(24), 'hex');
  else
    v_assigned := a.assigned_email;
  end if;

  -- Column CHECK constraints validate lengths and the contact email format.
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

revoke all on function public.admin_update_faculty_application(uuid, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.admin_update_faculty_application(uuid, text, text, text, text, text, text, text, text) to authenticated;
