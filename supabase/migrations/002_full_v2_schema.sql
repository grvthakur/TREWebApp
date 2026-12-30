-- TRE English Academy V2 — Complete Normalized Supabase Schema & Strict Row Level Security
-- Safe, non-destructive migration (idempotent IF NOT EXISTS).
-- Bootstrap first admin safely via SQL Editor:
--   insert into public.user_roles (user_id, role) values ('<YOUR-AUTH-USER-UUID>', 'admin')
--   on conflict (user_id) do update set role = 'admin';

create extension if not exists pgcrypto;

-- 1. Roles (NEVER writable by students — prevents self-promotion!)
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('student', 'admin')) default 'student',
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

-- 2. Profiles & Preferences
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student',
  levels text not null default 'all',
  start_date date not null default current_date,
  daily_hours numeric not null default 8,
  reading_lang text not null default 'en-hi',
  exam_date date,
  theme text not null check (theme in ('light','dark','sepia','system')) default 'light',
  font_size int not null default 16,
  updated_at timestamptz not null default now()
);

-- 3. Student Private Progress Tables (scoped strictly to auth.uid())
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null,
  status text not null default 'completed',
  reading_position numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists public.planner_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id text not null,
  completed boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  duration_minutes int not null check (duration_minutes > 0),
  session_date date not null default current_date,
  client_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create table if not exists public.vocabulary_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  vocab_id text not null,
  state text not null check (state in ('new','learning','difficult','familiar','mastered')),
  interval_days numeric not null default 0,
  ease numeric not null default 2.5,
  reps int not null default 0,
  next_review timestamptz not null default now(),
  favourite boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, vocab_id)
);

create table if not exists public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  item_type text not null,
  title text not null,
  route text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.personal_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  note_id text not null,
  target_id text not null,
  title text not null,
  content text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, note_id)
);

create table if not exists public.mock_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  mock_id text not null,
  mock_version int not null default 1,
  mock_title text not null,
  level text not null,
  status text not null check (status in ('in_progress','submitted')) default 'in_progress',
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  time_taken_seconds int not null default 0,
  responses jsonb not null default '{}'::jsonb,
  review_marks jsonb not null default '[]'::jsonb,
  score_snapshot jsonb,
  question_snapshot jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

-- 4. Shared Dynamic Academic Content (Readable by all ONLY when status = 'published'; writable ONLY by admin!)
create table if not exists public.questions (
  id text primary key,
  section text not null,
  subtopic text not null,
  levels text[] not null default array['6-8','9-10','11-12'],
  difficulty text not null default 'Moderate',
  stem text not null,
  options jsonb not null,
  correct_answer text not null check (correct_answer in ('A','B','C','D','E')),
  explanation text not null default '',
  hindi_explanation text,
  source text,
  is_pyq boolean not null default false,
  exam_cycle text,
  exam_year int,
  status text not null check (status in ('draft','validated','published','archived')) default 'draft',
  version int not null default 1,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.mock_tests (
  id text primary key,
  title text not null,
  description text,
  level text not null,
  duration_minutes int not null default 150,
  total_questions int not null default 150,
  max_marks numeric not null default 150,
  negative_mark numeric not null default 0.3333,
  published_version int not null default 1,
  status text not null check (status in ('draft','validated','published','archived')) default 'draft',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.mock_test_versions (
  mock_id text not null references public.mock_tests(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  published_by uuid references auth.users(id),
  published_at timestamptz not null default now(),
  change_summary text,
  primary key (mock_id, version)
);

create table if not exists public.lessons (
  id text primary key,
  module_slug text not null,
  title text not null,
  levels text[] not null default array['6-8','9-10','11-12'],
  blocks jsonb not null default '[]'::jsonb,
  status text not null check (status in ('draft','validated','published','archived')) default 'draft',
  version int not null default 1,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.vocabulary_entries (
  id text primary key,
  word text not null,
  category text not null default 'High-Frequency',
  meaning text not null,
  hindi text not null default '',
  synonyms text not null default '',
  antonyms text not null default '',
  example text not null default '',
  status text not null check (status in ('draft','validated','published','archived')) default 'draft',
  updated_at timestamptz not null default now()
);

create table if not exists public.current_affairs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  event_date date not null default current_date,
  explanation text not null,
  exam_relevance text,
  source_url text,
  status text not null check (status in ('draft','validated','published','archived')) default 'draft',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_import_jobs (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  filename text not null,
  total_rows int not null default 0,
  valid_rows int not null default 0,
  invalid_rows int not null default 0,
  duplicate_rows int not null default 0,
  errors jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  entity text not null,
  entity_id text not null,
  summary text,
  actor uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_questions_section_status on public.questions (section, status);
create index if not exists idx_mock_attempts_user on public.mock_attempts (user_id, submitted_at desc);
create index if not exists idx_lessons_module_status on public.lessons (module_slug, status);
create index if not exists idx_ca_event_date on public.current_affairs (event_date desc, status);

-- Enable RLS on ALL tables
alter table public.user_roles enable row level security;
alter table public.profiles enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.planner_progress enable row level security;
alter table public.study_sessions enable row level security;
alter table public.vocabulary_progress enable row level security;
alter table public.bookmarks enable row level security;
alter table public.personal_notes enable row level security;
alter table public.mock_attempts enable row level security;
alter table public.questions enable row level security;
alter table public.mock_tests enable row level security;
alter table public.mock_test_versions enable row level security;
alter table public.lessons enable row level security;
alter table public.vocabulary_entries enable row level security;
alter table public.current_affairs enable row level security;
alter table public.content_import_jobs enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Role policies (read own role; only admins modify roles)
drop policy if exists "Read own role" on public.user_roles;
create policy "Read own role" on public.user_roles for select using (auth.uid() = user_id or public.is_admin());
drop policy if exists "Admins manage roles" on public.user_roles;
create policy "Admins manage roles" on public.user_roles for all using (public.is_admin()) with check (public.is_admin());

-- Private student progress policies
do $$
declare tbl text;
begin
  foreach tbl in array array['profiles','lesson_progress','planner_progress','study_sessions','vocabulary_progress','bookmarks','personal_notes','mock_attempts']
  loop
    execute format('drop policy if exists "Owner access %I" on public.%I', tbl, tbl);
    execute format('create policy "Owner access %I" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl, tbl);
  end loop;
end $$;

-- Shared academic content policies (published = public read; admin = full CRUD)
do $$
declare tbl text;
begin
  foreach tbl in array array['questions','mock_tests','lessons','vocabulary_entries','current_affairs']
  loop
    execute format('drop policy if exists "Read published %I" on public.%I', tbl, tbl);
    execute format('create policy "Read published %I" on public.%I for select using (status = ''published'' or public.is_admin())', tbl, tbl);
    execute format('drop policy if exists "Admin write %I" on public.%I', tbl, tbl);
    execute format('create policy "Admin write %I" on public.%I for all using (public.is_admin()) with check (public.is_admin())', tbl, tbl);
  end loop;
end $$;

drop policy if exists "Read published mock versions" on public.mock_test_versions;
create policy "Read published mock versions" on public.mock_test_versions for select using (true);
drop policy if exists "Admin write mock versions" on public.mock_test_versions;
create policy "Admin write mock versions" on public.mock_test_versions for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin import jobs" on public.content_import_jobs;
create policy "Admin import jobs" on public.content_import_jobs for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin audit logs" on public.admin_audit_logs;
create policy "Admin audit logs" on public.admin_audit_logs for all using (public.is_admin()) with check (public.is_admin());
