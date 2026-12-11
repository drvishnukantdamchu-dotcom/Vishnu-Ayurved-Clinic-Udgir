-- ============================================================
-- Vishnu Ayurved OPD  ·  Supabase setup (run once in SQL Editor)
-- Safe to run again: it never deletes patient data.
-- ============================================================

-- 1. Tables ---------------------------------------------------
-- Every record is one row. The full record lives in "data" (JSON),
-- so new fields in the app never need a database change.

create table if not exists public.patients (
  id                uuid primary key,
  owner_id          uuid not null default auth.uid() references auth.users(id),
  reg_no            bigint,
  data              jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now(),
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.visits (
  id                uuid primary key,
  owner_id          uuid not null default auth.uid() references auth.users(id),
  patient_id        uuid not null,
  visit_date        date not null,
  data              jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now(),
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.pk_sessions (
  id                uuid primary key,
  owner_id          uuid not null default auth.uid() references auth.users(id),
  patient_id        uuid not null,
  session_date      date not null,
  data              jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now(),
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table if not exists public.clinic_kv (
  owner_id          uuid not null default auth.uid() references auth.users(id),
  id                text not null,
  data              jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now(),
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

create table if not exists public.clinic_counters (
  owner_id uuid primary key references auth.users(id),
  last_reg bigint not null default 0
);

create index if not exists patients_sync_idx on public.patients    (owner_id, server_updated_at);
create index if not exists visits_sync_idx   on public.visits      (owner_id, server_updated_at);
create index if not exists pk_sync_idx       on public.pk_sessions (owner_id, server_updated_at);
create index if not exists kv_sync_idx       on public.clinic_kv   (owner_id, server_updated_at);
create index if not exists visits_date_idx   on public.visits      (owner_id, visit_date);
create index if not exists visits_pat_idx    on public.visits      (patient_id);
create index if not exists pk_pat_idx        on public.pk_sessions (patient_id);

-- 2. Triggers -------------------------------------------------
-- a) server_updated_at is always the server's clock (used for sync).
-- b) If an older copy of a record arrives after a newer one, the newer one is kept.
create or replace function public.va_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;                         -- keep the newer saved version
  end if;
  new.server_updated_at := now();
  return new;
end $$;

-- c) Patients get a permanent registration number from the server,
--    so two devices can never hand out the same number.
create or replace function public.va_patient_touch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare existing bigint;
begin
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then return old; end if;
    if old.reg_no is not null then new.reg_no := old.reg_no; end if;   -- never changes
  else
    select reg_no into existing from public.patients where id = new.id;
    if found then
      new.reg_no := coalesce(existing, new.reg_no);
    elsif new.reg_no is null then
      insert into public.clinic_counters (owner_id, last_reg) values (new.owner_id, 1)
      on conflict (owner_id) do update set last_reg = public.clinic_counters.last_reg + 1
      returning last_reg into new.reg_no;
    end if;
  end if;
  new.server_updated_at := now();
  return new;
end $$;

drop trigger if exists va_touch on public.visits;
create trigger va_touch before insert or update on public.visits
  for each row execute function public.va_touch();
drop trigger if exists va_touch on public.pk_sessions;
create trigger va_touch before insert or update on public.pk_sessions
  for each row execute function public.va_touch();
drop trigger if exists va_touch on public.clinic_kv;
create trigger va_touch before insert or update on public.clinic_kv
  for each row execute function public.va_touch();
drop trigger if exists va_patient_touch on public.patients;
create trigger va_patient_touch before insert or update on public.patients
  for each row execute function public.va_patient_touch();

-- 3. Security -------------------------------------------------
-- Row Level Security: a signed-in user sees and changes only their own rows.
-- Nobody without a login can read anything.
alter table public.patients        enable row level security;
alter table public.visits          enable row level security;
alter table public.pk_sessions     enable row level security;
alter table public.clinic_kv       enable row level security;
alter table public.clinic_counters enable row level security;   -- no policy: app cannot touch it directly

drop policy if exists own_rows on public.patients;
create policy own_rows on public.patients    for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists own_rows on public.visits;
create policy own_rows on public.visits      for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists own_rows on public.pk_sessions;
create policy own_rows on public.pk_sessions for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists own_rows on public.clinic_kv;
create policy own_rows on public.clinic_kv   for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

revoke all on public.patients, public.visits, public.pk_sessions, public.clinic_kv, public.clinic_counters from anon;
grant select, insert, update on public.patients, public.visits, public.pk_sessions, public.clinic_kv to authenticated;

-- Trigger functions are never called directly, so nobody needs permission to run them.
revoke execute on function public.va_touch() from public, anon, authenticated;
revoke execute on function public.va_patient_touch() from public, anon, authenticated;

-- 4. One clinic account ------------------------------------------
-- The first sign-up becomes the clinic's account and is confirmed at once.
-- Every later sign-up is refused, so nobody else can create an account on the app's public address.
create or replace function public.va_first_user_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'Sign-ups are closed for this clinic';
  end if;
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  return new;
end $$;
drop trigger if exists va_first_user_only on auth.users;
create trigger va_first_user_only before insert on auth.users
  for each row execute function public.va_first_user_only();
revoke execute on function public.va_first_user_only() from public, anon, authenticated;

-- Optional: start registration numbers after your old register, e.g. from 2500:
-- insert into public.clinic_counters (owner_id, last_reg)
--   select id, 2500 from auth.users where email = 'YOUR-LOGIN-EMAIL'
--   on conflict (owner_id) do update set last_reg = excluded.last_reg;
