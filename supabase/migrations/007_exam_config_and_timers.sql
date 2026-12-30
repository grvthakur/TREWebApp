-- TRE English Academy — Non-Destructive Examination Configuration & Centralized Timer Migration
-- Preserves all existing accounts, UUIDs, roles, academic content, student progress & guest records.

create table if not exists public.exam_configurations (
  id text primary key,
  exam_name text not null default 'BPSC TRE 4.0',
  exam_cycle text not null default 'TRE-4',
  exam_year integer not null default 2026,
  title text not null default 'BPSC TRE 4.0 English Teacher Recruitment',
  description text,
  subject text not null default 'English',
  teaching_level text not null default 'all' check (teaching_level in ('all', '6-8', '9-10', '11-12')),
  exam_date date,
  start_time time,
  end_time time,
  duration_minutes integer,
  reporting_time time,
  shift_label text,
  timezone text not null default 'Asia/Kolkata',
  total_questions integer,
  max_marks integer,
  negative_marking text,
  exam_pattern text,
  application_open_date date,
  application_close_date date,
  admit_card_date date,
  result_date date,
  official_notification_url text,
  official_syllabus_url text,
  important_instructions text,
  announcement_status text not null default 'awaiting_announcement'
    check (announcement_status in ('awaiting_announcement', 'tentative', 'officially_confirmed', 'postponed', 'rescheduled', 'completed', 'cancelled')),
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'archived')),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_configuration_history (
  id uuid primary key default gen_random_uuid(),
  config_id text not null references public.exam_configurations(id) on delete cascade,
  snapshot jsonb not null,
  action text not null,
  actor uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.timer_sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('study', 'pomodoro', 'practice_stopwatch', 'timed_practice')),
  subject text not null default 'General',
  topic text,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at timestamptz not null default now()
);

-- Profile timer & clock preferences (nullable/defaulted, non-destructive)
alter table public.profiles
  add column if not exists clock_format text not null default '12h' check (clock_format in ('12h', '24h')),
  add column if not exists show_live_clock boolean not null default true;

-- RLS
alter table public.exam_configurations enable row level security;
alter table public.exam_configuration_history enable row level security;
alter table public.timer_sessions enable row level security;

drop policy if exists "Read published exam configs" on public.exam_configurations;
create policy "Read published exam configs" on public.exam_configurations
  for select using (publication_status = 'published' or public.is_admin());

drop policy if exists "Admin write exam configs" on public.exam_configurations;
create policy "Admin write exam configs" on public.exam_configurations
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin read exam config history" on public.exam_configuration_history;
create policy "Admin read exam config history" on public.exam_configuration_history
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users manage own timer sessions" on public.timer_sessions;
create policy "Users manage own timer sessions" on public.timer_sessions
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Explicit safe grants
grant select on public.exam_configurations to anon, authenticated;
grant insert, update, delete on public.exam_configurations to authenticated;
grant select, insert, update, delete on public.exam_configuration_history to authenticated;
grant select, insert, update, delete on public.timer_sessions to authenticated;

-- Seed default configuration (NO invented date/time/marking scheme!)
insert into public.exam_configurations (
  id, exam_name, exam_cycle, exam_year, title, subject, teaching_level,
  timezone, announcement_status, publication_status, description
)
values (
  'default-tre4-2026',
  'BPSC TRE 4.0',
  'TRE-4',
  2026,
  'BPSC TRE 4.0 English Teacher Recruitment Examination',
  'English',
  'all',
  'Asia/Kolkata',
  'awaiting_announcement',
  'published',
  'Default configurable examination cycle. No official exam date or time has been announced yet.'
)
on conflict (id) do nothing;
