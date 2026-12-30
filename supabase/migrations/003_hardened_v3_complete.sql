-- TRE English Academy V3 — Hardened Non-Destructive Migration
-- Addresses every security, immutability, sync, and dynamic-content audit item.
-- Idempotent & safe to run repeatedly on project dxcpkrzziheksltobika.

create extension if not exists pgcrypto;

-- 1. Ensure missing recovery fields on mock_attempts (non-destructive)
alter table public.mock_attempts
  add column if not exists current_index int not null default 0,
  add column if not exists visited jsonb not null default '[1]'::jsonb;

-- 2. Dedicated practice_sessions table (full cross-device practice recovery)
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  section_slug text not null,
  mode text not null check (mode in ('learning','test')) default 'learning',
  status text not null check (status in ('in_progress','submitted')) default 'in_progress',
  current_index int not null default 0,
  question_ids jsonb not null default '[]'::jsonb,
  responses jsonb not null default '{}'::jsonb,
  revealed jsonb not null default '{}'::jsonb,
  elapsed_seconds int not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

-- 3. Dedicated mistake_notebook table (syncs wrong answers + mastery status)
create table if not exists public.mistake_notebook (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  section text not null default 'general',
  subtopic text not null default '',
  last_selected text,
  correct_answer text not null,
  wrong_count int not null default 1,
  mastered boolean not null default false,
  personal_note text not null default '',
  last_attempted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- 4. Dynamic Daily Quizzes & Weekly Tests management
create table if not exists public.quizzes (
  id text primary key,
  kind text not null check (kind in ('daily','weekly')),
  day_or_week int not null check (day_or_week > 0),
  title text not null,
  question_ids jsonb not null default '[]'::jsonb,
  questions_snapshot jsonb not null default '[]'::jsonb,
  status text not null check (status in ('draft','validated','published','archived')) default 'draft',
  version int not null default 1,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- 5. Fix mock_test_versions RLS (NO unrestricted public read!)
drop policy if exists "Read published mock versions" on public.mock_test_versions;
create policy "Read published mock versions" on public.mock_test_versions
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.mock_tests mt
      where mt.id = mock_test_versions.mock_id
        and mt.status = 'published'
    )
  );

-- 6. Database-enforced IMMUTABLE published mock_test_versions trigger
create or replace function public.prevent_mock_version_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Published mock_test_versions are immutable. Create a new version instead.';
end;
$$;

drop trigger if exists trg_immutable_mock_versions on public.mock_test_versions;
create trigger trg_immutable_mock_versions
  before update or delete on public.mock_test_versions
  for each row execute function public.prevent_mock_version_mutation();

-- 7. Auto-create profile & strictly 'student' role on new signup (prevents self-promotion)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id) do nothing;

  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), 'Student'))
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 8. Safe migration from legacy user_profiles (if present) into V2 profiles (non-destructive)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'user_profiles'
  ) then
    insert into public.profiles (user_id, display_name, levels, start_date, daily_hours, exam_date, theme, updated_at)
    select user_id, display_name, levels, start_date, daily_hours, exam_date,
           case when theme in ('light','dark','sepia','system') then theme else 'light' end,
           updated_at
    from public.user_profiles
    on conflict (user_id) do nothing;
  end if;
end $$;

-- 9. Enable RLS & policies on new tables
alter table public.practice_sessions enable row level security;
alter table public.mistake_notebook enable row level security;
alter table public.quizzes enable row level security;

drop policy if exists "Owner access practice_sessions" on public.practice_sessions;
create policy "Owner access practice_sessions" on public.practice_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Owner access mistake_notebook" on public.mistake_notebook;
create policy "Owner access mistake_notebook" on public.mistake_notebook
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Read published quizzes" on public.quizzes;
create policy "Read published quizzes" on public.quizzes
  for select using (status = 'published' or public.is_admin());

drop policy if exists "Admin write quizzes" on public.quizzes;
create policy "Admin write quizzes" on public.quizzes
  for all using (public.is_admin()) with check (public.is_admin());

-- 10. Explicit indexes & grants
create index if not exists idx_practice_sessions_user on public.practice_sessions (user_id, updated_at desc);
create index if not exists idx_mistake_notebook_user on public.mistake_notebook (user_id, mastered, updated_at desc);
create index if not exists idx_quizzes_kind_status on public.quizzes (kind, status, day_or_week);

grant usage on schema public to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant select on public.questions, public.mock_tests, public.mock_test_versions, public.lessons, public.vocabulary_entries, public.current_affairs, public.quizzes to anon, authenticated;
grant insert, update, delete on public.questions, public.mock_tests, public.mock_test_versions, public.lessons, public.vocabulary_entries, public.current_affairs, public.quizzes, public.content_import_jobs, public.admin_audit_logs to authenticated;
grant select, insert, update, delete on public.profiles, public.lesson_progress, public.planner_progress, public.study_sessions, public.vocabulary_progress, public.bookmarks, public.personal_notes, public.mock_attempts, public.practice_sessions, public.mistake_notebook to authenticated;
grant select on public.user_roles to authenticated;
