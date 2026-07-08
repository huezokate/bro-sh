create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  external_user_id text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.device_connections (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null,
  reference_id text not null,
  status text not null default 'pending',
  connected_at timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_id, provider, reference_id)
);

create table if not exists public.terra_events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  raw_payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_wellness (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  summary_date date not null,
  source text not null,
  sleep_score numeric,
  readiness_score numeric,
  resting_hr numeric,
  hrv numeric,
  sleep_hours numeric,
  created_at timestamptz not null default now(),
  unique (profile_id, summary_date, source)
);

create index if not exists idx_daily_wellness_profile_date
  on public.daily_wellness (profile_id, summary_date desc);
