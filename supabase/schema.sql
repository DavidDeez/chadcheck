-- ChadCheck Supabase Database Schema
-- Run this entire script once in your Supabase Dashboard -> SQL Editor -> New Query

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  gender text not null default 'male' check (gender in ('male', 'female')),
  age integer not null check (age >= 13 and age <= 110),
  height_cm numeric(5,1) not null check (height_cm >= 120 and height_cm <= 240),
  weight_kg numeric(5,1),
  shoulder_circumference_cm numeric(5,1),
  chest_circumference_cm numeric(5,1),
  waist_circumference_cm numeric(5,1),
  hip_circumference_cm numeric(5,1),
  bust_circumference_cm numeric(5,1),
  underbust_circumference_cm numeric(5,1),
  cup_size text,
  arm_circumference_cm numeric(5,1),
  arm_span_cm numeric(5,1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Facial Scans
create table if not exists public.facial_scans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  angles_captured text[] not null default '{}',
  completeness_pct integer not null default 0,
  average_quality integer not null default 0,
  average_lighting integer not null default 0,
  scores jsonb not null,
  metrics jsonb not null,
  angle_details jsonb not null default '{}'::jsonb,
  vision_review jsonb
);

-- 3. Physique Scans
create table if not exists public.physique_scans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  height_cm_at_scan numeric(5,1) not null,
  angles_captured text[] not null default '{}',
  completeness_pct integer not null default 0,
  average_quality integer not null default 0,
  average_lighting integer not null default 0,
  scores jsonb not null,
  metrics jsonb not null,
  posture_metrics jsonb not null default '[]'::jsonb,
  height_normalized_metrics jsonb not null default '[]'::jsonb,
  angle_details jsonb not null default '{}'::jsonb
);

-- 4. Manual Measurement Snapshots
create table if not exists public.manual_measurements (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  height_cm numeric(5,1) not null,
  weight_kg numeric(5,1),
  shoulder_circumference_cm numeric(5,1),
  chest_circumference_cm numeric(5,1),
  waist_circumference_cm numeric(5,1),
  arm_circumference_cm numeric(5,1),
  arm_span_cm numeric(5,1),
  notes text
);

-- Indexes
create index if not exists idx_facial_scans_user_date on public.facial_scans (user_id, created_at desc);
create index if not exists idx_physique_scans_user_date on public.physique_scans (user_id, created_at desc);
create index if not exists idx_manual_measurements_user_date on public.manual_measurements (user_id, recorded_at desc);

-- Enable Row Level Security (users can only read/write their own rows)
alter table public.profiles enable row level security;
alter table public.facial_scans enable row level security;
alter table public.physique_scans enable row level security;
alter table public.manual_measurements enable row level security;

-- Grant authenticated role table access (enforced by RLS policies below)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.facial_scans, public.physique_scans, public.manual_measurements to authenticated;

-- RLS Policies: profiles
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id);
drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
drop policy if exists "Users delete own profile" on public.profiles;
create policy "Users delete own profile" on public.profiles for delete using (auth.uid() = id);

-- RLS Policies: facial_scans
drop policy if exists "Users manage own facial scans" on public.facial_scans;
create policy "Users manage own facial scans" on public.facial_scans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- RLS Policies: physique_scans
drop policy if exists "Users manage own physique scans" on public.physique_scans;
create policy "Users manage own physique scans" on public.physique_scans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- RLS Policies: manual_measurements
drop policy if exists "Users manage own measurements" on public.manual_measurements;
create policy "Users manage own measurements" on public.manual_measurements for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
