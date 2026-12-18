-- Jalankan sekali di Supabase Dashboard > SQL Editor.
-- Semua akses arsip melewati Edge Function; tabel dan bucket tidak dibuka ke anon.
create table if not exists public.archive_stories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
alter table public.archive_stories enable row level security;
revoke all on public.archive_stories from anon, authenticated;
grant all on public.archive_stories to service_role;

create table if not exists public.archive_pin_attempts (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  failed_attempts integer not null default 0
);
alter table public.archive_pin_attempts enable row level security;
revoke all on public.archive_pin_attempts from anon, authenticated;
grant all on public.archive_pin_attempts to service_role;

create or replace function public.archive_ip_is_blocked(p_ip_hash text)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select coalesce((
    select failed_attempts >= 5 and window_started_at > now() - interval '15 minutes'
    from public.archive_pin_attempts
    where ip_hash = p_ip_hash
  ), false);
$$;

create or replace function public.archive_record_pin_failure(p_ip_hash text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.archive_pin_attempts (ip_hash, window_started_at, failed_attempts)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set failed_attempts = case
        when public.archive_pin_attempts.window_started_at <= now() - interval '15 minutes' then 1
        else public.archive_pin_attempts.failed_attempts + 1
      end,
      window_started_at = case
        when public.archive_pin_attempts.window_started_at <= now() - interval '15 minutes' then now()
        else public.archive_pin_attempts.window_started_at
      end;
end;
$$;

create or replace function public.archive_clear_pin_failures(p_ip_hash text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.archive_pin_attempts where ip_hash = p_ip_hash;
$$;

revoke all on function public.archive_ip_is_blocked(text) from public, anon, authenticated;
revoke all on function public.archive_record_pin_failure(text) from public, anon, authenticated;
revoke all on function public.archive_clear_pin_failures(text) from public, anon, authenticated;
grant execute on function public.archive_ip_is_blocked(text) to service_role;
grant execute on function public.archive_record_pin_failure(text) to service_role;
grant execute on function public.archive_clear_pin_failures(text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kenangan', 'kenangan', false, 8388608, array['image/jpeg'])
on conflict (id) do update
set public = false, file_size_limit = 8388608, allowed_mime_types = array['image/jpeg'];
