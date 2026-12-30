-- Optional Supabase Schema for Cross-Device Sync (Row Level Security Enabled)
-- The core app runs 100% locally in Guest Mode without requiring Supabase.

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student',
  levels text not null default 'all',
  start_date date not null default current_date,
  daily_hours numeric not null default 8,
  exam_date date,
  theme text not null default 'light',
  updated_at timestamptz not null default now()
);

create table if not exists public.user_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schema_version int not null default 1,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
alter table public.user_backups enable row level security;

create policy "Users manage own profile" on public.user_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own backups" on public.user_backups
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
