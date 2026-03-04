-- ============================================================
--  DataMind Platform  ·  Supabase Database Schema
--
--  HOW TO RUN:
--  1. Go to your Supabase project dashboard
--  2. Navigate to SQL Editor
--  3. Paste this entire file and click Run
-- ============================================================

-- ── Extensions ───────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ── Profiles (extends auth.users) ────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  email       text not null,
  role        text not null default 'analyst'
                check (role in ('admin', 'analyst', 'engineer', 'viewer')),
  avatar      text,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can read all profiles"
  on public.profiles for select using (true);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role, avatar)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'analyst'),
    upper(left(coalesce(new.raw_user_meta_data->>'name', new.email), 2))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Data Sources ──────────────────────────────────────────
-- Stores metadata about connected data sources per user
create table if not exists public.data_sources (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  name          text not null,
  type          text not null check (type in ('csv', 'excel', 'database')),
  db_type       text,           -- postgresql, mysql, sqlite, etc.
  icon          text,
  row_count     integer default 0,
  col_count     integer default 0,
  file_size     bigint,         -- bytes
  storage_path  text,           -- Supabase Storage path (for CSV/Excel files)
  metadata      jsonb default '{}'::jsonb,  -- columns, types summary, etc.
  status        text default 'Connected' check (status in ('Connected', 'Warning', 'Error', 'Disconnected')),
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

alter table public.data_sources enable row level security;

create policy "Users can manage own data sources"
  on public.data_sources for all using (auth.uid() = user_id);

-- ── Saved Visualizations ──────────────────────────────────
create table if not exists public.visualizations (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  source_id     uuid references public.data_sources(id) on delete set null,
  name          text not null,
  chart_type    text not null,  -- bar, line, pie, scatter, area, radar
  config        jsonb not null default '{}'::jsonb,  -- x_col, y_col, agg_type, etc.
  thumbnail_url text,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

alter table public.visualizations enable row level security;

create policy "Users can manage own visualizations"
  on public.visualizations for all using (auth.uid() = user_id);

-- ── Saved Reports ─────────────────────────────────────────
create table if not exists public.reports (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  name          text not null,
  description   text,
  source_ids    uuid[] default '{}',
  viz_ids       uuid[] default '{}',
  content       jsonb default '{}'::jsonb,
  status        text default 'Draft' check (status in ('Draft', 'Published')),
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

alter table public.reports enable row level security;

create policy "Users can manage own reports"
  on public.reports for all using (auth.uid() = user_id);

-- ── Activity Log ──────────────────────────────────────────
create table if not exists public.activity_log (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references public.profiles(id) on delete cascade,
  action      text not null,   -- 'upload', 'connect_db', 'create_viz', 'export'
  details     jsonb default '{}'::jsonb,
  created_at  timestamptz default now()
);

alter table public.activity_log enable row level security;

create policy "Users can read own activity"
  on public.activity_log for select using (auth.uid() = user_id);

create policy "Users can insert own activity"
  on public.activity_log for insert with check (auth.uid() = user_id);

-- ── Storage Bucket for uploaded files ────────────────────
-- Run this in the Supabase dashboard: Storage → New Bucket
-- Name: "datasets"  |  Public: false
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'datasets',
  'datasets',
  false,
  52428800,  -- 50MB limit
  array['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/plain']
)
on conflict (id) do nothing;

create policy "Users can upload own datasets"
  on storage.objects for insert
  with check (bucket_id = 'datasets' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can read own datasets"
  on storage.objects for select
  using (bucket_id = 'datasets' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own datasets"
  on storage.objects for delete
  using (bucket_id = 'datasets' and auth.uid()::text = (storage.foldername(name))[1]);

-- ── Seed demo users (optional) ────────────────────────────
-- These are created via Supabase Auth — the trigger above
-- will auto-create their profiles. You can use the Supabase
-- dashboard (Authentication → Users → Add user) to create:
--
--   admin@datamind.io    /  admin123   (role: admin)
--   analyst@datamind.io  /  ana123     (role: analyst)
--   engineer@datamind.io /  eng123     (role: engineer)
