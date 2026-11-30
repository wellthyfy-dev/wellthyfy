-- Recorded courses: modules (lessons), student progress and certificates.
--
-- A course is a list of modules. Each module can carry an article (Markdown
-- with images), a video link and a PDF. Faculty write them from their
-- dashboard; students with a verified order read them at /learn/<slug>.
-- Completing every module unlocks a certificate with a public verify page.
--
-- Access rule everywhere: can_access_course() — admin, the course's faculty,
-- or a student with a VERIFIED order for the course.

-- ── Access helper ────────────────────────────────────────────────────────────
create or replace function public.can_access_course(p_course uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = p_course and c.faculty_id = auth.uid())
    or exists (
      select 1 from public.orders o
      where o.course_id = p_course and o.student_id = auth.uid() and o.status = 'verified'
    )
  )
$$;
revoke all on function public.can_access_course(uuid) from public;
grant execute on function public.can_access_course(uuid) to anon, authenticated;

-- Faculty (or admin) who may edit a course's modules.
create or replace function public.can_edit_course(p_course uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (
      select 1 from public.courses c
      join public.profiles p on p.id = c.faculty_id
      where c.id = p_course and c.faculty_id = auth.uid() and p.role = 'faculty'
    )
  )
$$;
revoke all on function public.can_edit_course(uuid) from public;
grant execute on function public.can_edit_course(uuid) to authenticated;

-- ── Modules ──────────────────────────────────────────────────────────────────
create table if not exists public.course_lessons (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  position    integer not null default 0,
  title       text not null check (char_length(title) between 2 and 160),
  body_md     text check (body_md is null or char_length(body_md) <= 100000),
  video_url   text check (video_url is null or (char_length(video_url) <= 500 and video_url ~ '^https://[^\s]{4,}$')),
  pdf_path    text check (pdf_path is null or pdf_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200}\.pdf$'),
  pdf_name    text check (pdf_name is null or char_length(pdf_name) <= 200),
  is_preview  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists course_lessons_course_idx on public.course_lessons (course_id, position);

drop trigger if exists course_lessons_touch on public.course_lessons;
create trigger course_lessons_touch before update on public.course_lessons
  for each row execute function public.touch_updated_at();

alter table public.course_lessons enable row level security;

-- Full content: enrolled students, the faculty, admins — or anyone for a free
-- preview module of a published course.
drop policy if exists course_lessons_select on public.course_lessons;
create policy course_lessons_select on public.course_lessons
  for select using (
    public.can_access_course(course_id)
    or (is_preview and exists (
      select 1 from public.courses c where c.id = course_id and c.status = 'published'
    ))
  );

drop policy if exists course_lessons_write on public.course_lessons;
create policy course_lessons_write on public.course_lessons
  for all to authenticated
  using (public.can_edit_course(course_id))
  with check (public.can_edit_course(course_id));

-- Public outline for the course page: titles and what each module contains,
-- never the content itself.
create or replace function public.course_outline(p_course uuid)
returns table (id uuid, "position" integer, title text, has_text boolean,
               has_video boolean, has_pdf boolean, is_preview boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.position, l.title,
         coalesce(char_length(trim(l.body_md)), 0) > 0,
         l.video_url is not null, l.pdf_path is not null, l.is_preview
  from public.course_lessons l
  join public.courses c on c.id = l.course_id
  where l.course_id = p_course
    and (c.status = 'published' or public.can_access_course(p_course))
  order by l.position, l.created_at
$$;
revoke all on function public.course_outline(uuid) from public;
grant execute on function public.course_outline(uuid) to anon, authenticated;

-- ── Progress ─────────────────────────────────────────────────────────────────
create table if not exists public.lesson_progress (
  student_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lesson_id    uuid not null references public.course_lessons (id) on delete cascade,
  course_id    uuid not null references public.courses (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
create index if not exists lesson_progress_course_idx on public.lesson_progress (student_id, course_id);

alter table public.lesson_progress enable row level security;

drop policy if exists lesson_progress_select on public.lesson_progress;
create policy lesson_progress_select on public.lesson_progress
  for select using (student_id = auth.uid() or public.can_edit_course(course_id));

drop policy if exists lesson_progress_insert on public.lesson_progress;
create policy lesson_progress_insert on public.lesson_progress
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.can_access_course(course_id)
    and exists (select 1 from public.course_lessons l where l.id = lesson_id and l.course_id = course_id)
  );

drop policy if exists lesson_progress_delete on public.lesson_progress;
create policy lesson_progress_delete on public.lesson_progress
  for delete to authenticated using (student_id = auth.uid());

revoke update on public.lesson_progress from anon, authenticated;

-- ── Certificates ─────────────────────────────────────────────────────────────
create table if not exists public.certificates (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  student_id   uuid not null references public.profiles (id) on delete cascade,
  course_id    uuid not null references public.courses (id) on delete cascade,
  -- Frozen at issue time so the certificate never changes later.
  student_name text not null,
  course_title text not null,
  faculty_name text,
  issued_at    timestamptz not null default now(),
  revoked_at   timestamptz,
  unique (student_id, course_id)
);

alter table public.certificates enable row level security;

drop policy if exists certificates_select on public.certificates;
create policy certificates_select on public.certificates
  for select using (student_id = auth.uid() or public.is_admin());

drop policy if exists certificates_admin_update on public.certificates;
create policy certificates_admin_update on public.certificates
  for update using (public.is_admin()) with check (public.is_admin());

revoke insert, delete on public.certificates from anon, authenticated;

-- Issue (or return the existing) certificate once every module is complete.
create or replace function public.claim_certificate(p_course uuid)
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid     uuid := auth.uid();
  v_course  public.courses%rowtype;
  v_total   integer;
  v_done    integer;
  v_name    text;
  v_code    text;
begin
  if v_uid is null then
    raise exception 'Please sign in.' using errcode = '42501';
  end if;

  select code into v_code from public.certificates where student_id = v_uid and course_id = p_course;
  if found then return v_code; end if;

  if not exists (
    select 1 from public.orders o
    where o.course_id = p_course and o.student_id = v_uid and o.status = 'verified'
  ) then
    raise exception 'Certificates are for enrolled students.' using errcode = '42501';
  end if;

  select * into v_course from public.courses where id = p_course;
  select count(*) into v_total from public.course_lessons where course_id = p_course;
  select count(*) into v_done from public.lesson_progress p
    join public.course_lessons l on l.id = p.lesson_id
   where p.student_id = v_uid and l.course_id = p_course;

  if v_total = 0 or v_done < v_total then
    raise exception 'Complete every module to unlock your certificate.' using errcode = '23514';
  end if;

  select coalesce(nullif(trim(full_name), ''), email) into v_name from public.profiles where id = v_uid;

  v_code := 'WF-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4)) || '-'
                  || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4)) || '-'
                  || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 4));

  insert into public.certificates (code, student_id, course_id, student_name, course_title, faculty_name)
  values (v_code, v_uid, p_course, v_name, v_course.title, v_course.faculty_name)
  on conflict (student_id, course_id) do nothing;

  select code into v_code from public.certificates where student_id = v_uid and course_id = p_course;
  return v_code;
end $$;
revoke all on function public.claim_certificate(uuid) from public, anon;
grant execute on function public.claim_certificate(uuid) to authenticated;

-- Public verification by code (no personal data beyond what is printed).
create or replace function public.get_certificate(p_code text)
returns table (code text, student_name text, course_title text, faculty_name text,
               issued_at timestamptz, revoked boolean, course_slug text)
language sql stable security definer set search_path = public as $$
  select c.code, c.student_name, c.course_title, c.faculty_name, c.issued_at,
         c.revoked_at is not null, co.slug
  from public.certificates c
  left join public.courses co on co.id = c.course_id
  where c.code = upper(trim(p_code))
$$;
revoke all on function public.get_certificate(text) from public;
grant execute on function public.get_certificate(text) to anon, authenticated;

-- ── Storage ──────────────────────────────────────────────────────────────────
-- Module PDFs: PRIVATE, <course_id>/<anything>.pdf, read via signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-files', 'lesson-files', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;

-- Article images: public (they are embedded in module text), <uid>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-images', 'lesson-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

-- First folder of a storage path as a course id, or null if it is not a uuid.
create or replace function public.path_course_id(p_name text)
returns uuid language sql immutable as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', 1)::uuid end
$$;

drop policy if exists lesson_files_read on storage.objects;
create policy lesson_files_read on storage.objects
  for select to authenticated
  using (bucket_id = 'lesson-files' and public.can_access_course(public.path_course_id(name)));

drop policy if exists lesson_files_write on storage.objects;
create policy lesson_files_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'lesson-files' and public.can_edit_course(public.path_course_id(name)));

drop policy if exists lesson_files_delete on storage.objects;
create policy lesson_files_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'lesson-files' and public.can_edit_course(public.path_course_id(name)));

drop policy if exists lesson_images_write on storage.objects;
create policy lesson_images_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lesson-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.profiles p where p.id = auth.uid() and (p.role = 'faculty' or p.is_admin))
  );

drop policy if exists lesson_images_delete on storage.objects;
create policy lesson_images_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'lesson-images' and (storage.foldername(name))[1] = auth.uid()::text);
