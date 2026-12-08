-- Discount coupons.
--
-- Admins create codes (percent or flat ₹, optionally for one course, with an
-- optional usage cap and validity window). Students apply a code at checkout;
-- the price is always worked out here in the database, never trusted from the
-- browser:
--   * coupon_quote()           previews the price for the signed-in student;
--   * orders_coupon_guard      re-checks the code on every UPI / free order and
--                              locks the coupon row so the usage cap holds;
--   * record_razorpay_payment  stores the coupon on paid Razorpay orders (the
--                              code was checked when the Razorpay order was
--                              created, and the amount comes from Razorpay);
--   * enrol_free_with_coupon() enrols straight away when a code makes the
--                              course free.
-- A code counts as used by pending and verified orders; a rejected order frees
-- its use again. Each student may use a given code once.

-- ── Coupons ─────────────────────────────────────────────────────────────────
create table if not exists public.coupons (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),
  description text check (description is null or char_length(description) <= 200),
  kind        text not null check (kind in ('percent', 'flat')),
  value       integer not null check (
                (kind = 'percent' and value between 1 and 100) or (kind = 'flat' and value >= 1)
              ),
  -- null = every course
  course_id   uuid references public.courses (id) on delete cascade,
  max_uses    integer check (max_uses is null or max_uses >= 1),
  starts_at   timestamptz,
  expires_at  timestamptz,
  active      boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  check (starts_at is null or expires_at is null or starts_at < expires_at)
);

alter table public.coupons enable row level security;

-- Only admins can see or manage codes, so they can't be listed by students.
drop policy if exists coupons_admin_all on public.coupons;
create policy coupons_admin_all on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());

-- ── Orders remember the coupon ──────────────────────────────────────────────
alter table public.orders add column if not exists coupon_id    uuid references public.coupons (id) on delete set null;
alter table public.orders add column if not exists coupon_code  text;
alter table public.orders add column if not exists discount_inr integer not null default 0 check (discount_inr >= 0);
create index if not exists orders_coupon_idx on public.orders (coupon_id) where coupon_id is not null;

-- Free enrolments made with a 100% coupon.
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check
  check (payment_method in ('upi', 'razorpay', 'coupon'));

-- ── Checking a code ─────────────────────────────────────────────────────────
-- Internal: never granted to clients. Returns the discount for this student on
-- this course, or an error message. p_lock takes a row lock on the coupon so
-- two orders can't both take the last use.
create or replace function public.coupon_evaluate(
  p_code    text,
  p_course  uuid,
  p_student uuid,
  p_lock    boolean default false
)
returns table (coupon_id uuid, code text, list_inr integer, discount_inr integer, final_inr integer, error text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon public.coupons%rowtype;
  v_price  integer;
  v_used   integer;
  v_off    integer;
begin
  select c.price_inr into v_price from public.courses c where c.id = p_course;
  if not found then
    return query select null::uuid, null::text, null::integer, 0, null::integer, 'That course is no longer available.'::text;
    return;
  end if;

  if p_lock then
    select * into v_coupon from public.coupons k where k.code = upper(btrim(coalesce(p_code, ''))) for update;
  else
    select * into v_coupon from public.coupons k where k.code = upper(btrim(coalesce(p_code, '')));
  end if;

  if not found or not v_coupon.active then
    return query select null::uuid, null::text, v_price, 0, v_price, 'That coupon code isn''t valid.'::text;
    return;
  end if;
  if v_coupon.starts_at is not null and v_coupon.starts_at > now() then
    return query select null::uuid, null::text, v_price, 0, v_price, 'That coupon isn''t active yet.'::text;
    return;
  end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then
    return query select null::uuid, null::text, v_price, 0, v_price, 'That coupon has expired.'::text;
    return;
  end if;
  if v_coupon.course_id is not null and v_coupon.course_id <> p_course then
    return query select null::uuid, null::text, v_price, 0, v_price, 'That coupon can''t be used on this course.'::text;
    return;
  end if;
  if v_price <= 0 then
    return query select null::uuid, null::text, v_price, 0, v_price, 'This course is already free.'::text;
    return;
  end if;

  if v_coupon.max_uses is not null then
    select count(*) into v_used from public.orders o
    where o.coupon_id = v_coupon.id and o.status in ('pending', 'verified');
    if v_used >= v_coupon.max_uses then
      return query select null::uuid, null::text, v_price, 0, v_price, 'That coupon has been fully used.'::text;
      return;
    end if;
  end if;

  if p_student is not null and exists (
    select 1 from public.orders o
    where o.coupon_id = v_coupon.id and o.student_id = p_student and o.status in ('pending', 'verified')
  ) then
    return query select null::uuid, null::text, v_price, 0, v_price, 'You have already used this coupon.'::text;
    return;
  end if;

  v_off := case
    when v_coupon.kind = 'percent' then floor(v_price * v_coupon.value / 100.0)::integer
    else least(v_coupon.value, v_price)
  end;

  return query select v_coupon.id, v_coupon.code, v_price, v_off, v_price - v_off, null::text;
end $$;

revoke all on function public.coupon_evaluate(text, uuid, uuid, boolean) from public, anon, authenticated;

-- Public preview for the signed-in student (used by the checkout box and by
-- the Razorpay create-order route).
create or replace function public.coupon_quote(p_course uuid, p_code text)
returns table (coupon_id uuid, code text, list_inr integer, discount_inr integer, final_inr integer, error text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return query select null::uuid, null::text, null::integer, 0, null::integer, 'Please sign in to use a coupon.'::text;
    return;
  end if;
  if not exists (select 1 from public.courses c where c.id = p_course and c.status = 'published') then
    return query select null::uuid, null::text, null::integer, 0, null::integer, 'That course is not open for enrolment.'::text;
    return;
  end if;
  return query select * from public.coupon_evaluate(p_code, p_course, auth.uid(), false);
end $$;

revoke all on function public.coupon_quote(uuid, text) from public, anon;
grant execute on function public.coupon_quote(uuid, text) to authenticated;

-- ── Guard on orders ─────────────────────────────────────────────────────────
-- UPI and free orders come from the student, so the code is checked again and
-- the amount must match. Razorpay orders are only written by
-- record_razorpay_payment (token-gated); there the coupon was checked when the
-- Razorpay order was created and the amount is what Razorpay charged.
create or replace function public.orders_coupon_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q record;
begin
  if tg_op = 'UPDATE' and new.coupon_id is not distinct from old.coupon_id then
    return new;
  end if;

  if new.coupon_id is null then
    new.coupon_code := null;
    new.discount_inr := 0;
    return new;
  end if;

  select k.code into new.coupon_code from public.coupons k where k.id = new.coupon_id;
  if not found then
    raise exception 'That coupon code isn''t valid.' using errcode = '23514';
  end if;

  if new.payment_method = 'razorpay' then
    return new;
  end if;

  select * into v_q from public.coupon_evaluate(new.coupon_code, new.course_id, new.student_id, true);
  if v_q.error is not null then
    raise exception '%', v_q.error using errcode = '23514';
  end if;
  if v_q.coupon_id <> new.coupon_id
     or v_q.discount_inr <> new.discount_inr
     or v_q.final_inr <> new.amount_inr then
    raise exception 'The price changed. Please apply the coupon again.' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists orders_coupon_guard on public.orders;
create trigger orders_coupon_guard
  before insert or update of coupon_id on public.orders
  for each row execute function public.orders_coupon_guard();

-- Students may now insert a UPI order at list price minus a coupon discount;
-- the guard above checks that discount is genuine.
drop policy if exists orders_insert_student on public.orders;
create policy orders_insert_student on public.orders
  for insert with check (
    student_id = auth.uid()
    and status = 'pending'
    and reviewed_at is null
    and payment_method = 'upi'
    and razorpay_order_id is null
    and razorpay_payment_id is null
    and (coupon_id is not null or discount_inr = 0)
    and exists (
      select 1 from public.courses c
      where c.id = orders.course_id
        and c.status = 'published'
        and c.price_inr = orders.amount_inr + orders.discount_inr
        and c.title = orders.course_title
        and not (c.faculty_id is distinct from orders.faculty_id)
        and c.faculty_id is distinct from auth.uid()
    )
    and (
      batch_id is null
      or exists (select 1 from public.batches b where b.id = orders.batch_id and b.course_id = orders.course_id)
    )
  );

-- ── Free enrolment with a 100% coupon ───────────────────────────────────────
create or replace function public.enrol_free_with_coupon(p_course uuid, p_code text, p_batch uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_course  public.courses%rowtype;
  v_profile public.profiles%rowtype;
  v_q       record;
  v_status  public.order_status;
  v_id      uuid;
begin
  if v_uid is null then
    raise exception 'Please sign in to enrol.' using errcode = '42501';
  end if;
  select * into v_profile from public.profiles p where p.id = v_uid;
  if not found or not v_profile.profile_completed then
    raise exception 'Finish your profile before enrolling.' using errcode = '42501';
  end if;
  select * into v_course from public.courses c where c.id = p_course;
  if not found or v_course.status <> 'published' then
    raise exception 'That course is not open for enrolment.' using errcode = '22023';
  end if;
  if v_course.faculty_id is not distinct from v_uid then
    raise exception 'You cannot enrol in your own course.' using errcode = '42501';
  end if;

  select o.status into v_status from public.orders o where o.course_id = p_course and o.student_id = v_uid;
  if v_status = 'verified' then
    raise exception 'You are already enrolled in this course.' using errcode = '23505';
  elsif v_status = 'pending' then
    raise exception 'Your payment for this course is already waiting to be verified.' using errcode = '23505';
  elsif v_status = 'rejected' then
    -- One order row per student and course; the team reopens rejected ones.
    raise exception 'Your earlier enrolment for this course was not approved. Please contact us.' using errcode = '23505';
  end if;

  select * into v_q from public.coupon_evaluate(p_code, p_course, v_uid, false);
  if v_q.error is not null then
    raise exception '%', v_q.error using errcode = '23514';
  end if;
  if v_q.final_inr <> 0 then
    raise exception 'This coupon doesn''t make the course free. Pay the reduced price instead.' using errcode = '23514';
  end if;

  -- orders_coupon_guard re-checks (with a lock) and orders_batch_guard checks seats.
  insert into public.orders (
    course_id, student_id, faculty_id, course_title, amount_inr, discount_inr, coupon_id,
    student_name, student_email, student_whatsapp,
    utr, batch_id, status, reviewed_at, payment_method
  ) values (
    v_course.id, v_uid, v_course.faculty_id, v_course.title, 0, v_q.discount_inr, v_q.coupon_id,
    v_profile.full_name, v_profile.email, v_profile.whatsapp,
    'COUPON-' || v_q.code, p_batch, 'verified', now(), 'coupon'
  )
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.enrol_free_with_coupon(uuid, text, uuid) from public, anon;
grant execute on function public.enrol_free_with_coupon(uuid, text, uuid) to authenticated;

-- ── Razorpay: remember the coupon ───────────────────────────────────────────
-- Same as 0010, plus p_coupon (stamped on the Razorpay order's notes). The old
-- 7-argument version is dropped so named-argument calls stay unambiguous; the
-- default keeps older callers working.
drop function if exists public.record_razorpay_payment(text, uuid, uuid, uuid, integer, text, text);

create or replace function public.record_razorpay_payment(
  p_token       text,
  p_student     uuid,
  p_course      uuid,
  p_batch       uuid,
  p_amount_inr  integer,
  p_rzp_order   text,
  p_rzp_payment text,
  p_coupon      uuid default null
)
returns table (
  id               uuid,
  course_id        uuid,
  faculty_id       uuid,
  batch_id         uuid,
  course_title     text,
  amount_inr       integer,
  utr              text,
  student_name     text,
  student_email    text,
  student_whatsapp text,
  faculty_email    text,
  faculty_name     text,
  course_slug      text,
  already_recorded boolean
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_course   public.courses%rowtype;
  v_profile  public.profiles%rowtype;
  v_order    public.orders%rowtype;
  v_again    boolean := false;
  v_coupon   uuid;
  v_discount integer := 0;
begin
  if not exists (
    select 1 from public.cron_tokens t
    where t.name = 'payments'
      and t.token_hash = encode(extensions.digest(convert_to(coalesce(p_token, ''), 'UTF8'), 'sha256'), 'hex')
  ) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if p_student is null then
    raise exception 'Missing student.' using errcode = '22023';
  end if;
  if auth.uid() is not null and auth.uid() <> p_student then
    raise exception 'This payment belongs to a different account.' using errcode = '42501';
  end if;
  if coalesce(p_rzp_order, '') = '' or coalesce(p_rzp_payment, '') = '' or p_amount_inr is null then
    raise exception 'Missing payment details.' using errcode = '22023';
  end if;

  select * into v_order from public.orders o where o.razorpay_payment_id = p_rzp_payment;
  if found then
    v_again := true;
  else
    select * into v_course from public.courses c where c.id = p_course;
    if not found then
      raise exception 'That course no longer exists.' using errcode = '22023';
    end if;
    if v_course.faculty_id is not distinct from p_student then
      raise exception 'You cannot enrol in your own course.' using errcode = '42501';
    end if;
    select * into v_profile from public.profiles p where p.id = p_student;
    if not found then
      raise exception 'Missing student.' using errcode = '22023';
    end if;

    if p_coupon is not null and exists (select 1 from public.coupons k where k.id = p_coupon) then
      v_coupon := p_coupon;
      v_discount := greatest(v_course.price_inr - p_amount_inr, 0);
    end if;

    select * into v_order from public.orders o
    where o.course_id = p_course and o.student_id = p_student
    for update;

    if found then
      if v_order.status = 'verified' then
        raise exception 'You are already enrolled in this course.' using errcode = '23505';
      end if;
      update public.orders o set
        status              = 'verified',
        reviewed_at         = now(),
        batch_id            = coalesce(p_batch, o.batch_id),
        amount_inr          = p_amount_inr,
        utr                 = p_rzp_payment,
        payment_method      = 'razorpay',
        razorpay_order_id   = p_rzp_order,
        razorpay_payment_id = p_rzp_payment,
        coupon_id           = v_coupon,
        discount_inr        = v_discount
      where o.id = v_order.id
      returning * into v_order;
    else
      begin
        insert into public.orders (
          course_id, student_id, faculty_id, course_title, amount_inr,
          student_name, student_email, student_whatsapp,
          utr, batch_id, status, reviewed_at,
          payment_method, razorpay_order_id, razorpay_payment_id,
          coupon_id, discount_inr
        ) values (
          v_course.id, p_student, v_course.faculty_id, v_course.title, p_amount_inr,
          v_profile.full_name, v_profile.email, v_profile.whatsapp,
          p_rzp_payment, p_batch, 'verified', now(),
          'razorpay', p_rzp_order, p_rzp_payment,
          v_coupon, v_discount
        )
        returning * into v_order;
      exception when unique_violation then
        -- The webhook and the verify route raced; the other one won.
        select * into v_order from public.orders o where o.razorpay_payment_id = p_rzp_payment;
        if not found then
          raise exception 'You are already enrolled in this course.' using errcode = '23505';
        end if;
        v_again := true;
      end;
    end if;
  end if;

  return query
  select v_order.id, v_order.course_id, v_order.faculty_id, v_order.batch_id,
         v_order.course_title, v_order.amount_inr, v_order.utr,
         v_order.student_name, v_order.student_email, v_order.student_whatsapp,
         f.email, f.full_name, c.slug, v_again
  from public.courses c
  left join public.profiles f on f.id = v_order.faculty_id
  where c.id = v_order.course_id;
end $$;

revoke all on function public.record_razorpay_payment(text, uuid, uuid, uuid, integer, text, text, uuid) from public;
grant execute on function public.record_razorpay_payment(text, uuid, uuid, uuid, integer, text, text, uuid) to anon, authenticated;
