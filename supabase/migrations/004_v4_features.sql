-- TRE English Academy V4 — Non-Destructive Feature Migration
-- Adds: Profile extensions, Handwritten Notebooks (editable stroke JSON),
--       Lesson Annotations, Official Announcements, and Dynamic Quotes.
-- Preserves ALL existing records (including V4-VOC-0473 and V4-GRM-0495 untouched).

-- 1. Profile extensions (non-destructive)
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists phone_e164 text,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists preferred_language text not null default 'en-hi';

-- 2. Handwritten Notebooks (owner-scoped metadata)
create table if not exists public.student_notebooks (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text not null default 'General',
  paper_style text not null check (paper_style in ('blank','ruled','grid','dotted')) default 'ruled',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Notebook Pages (stores compact editable stroke JSON — NOT heavy PNG blobs on every stroke)
create table if not exists public.notebook_pages (
  id text primary key,
  notebook_id text not null references public.student_notebooks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  page_order int not null default 1,
  paper_style text not null check (paper_style in ('blank','ruled','grid','dotted')) default 'ruled',
  strokes jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Inline Lesson Annotations (highlights & sticky notes attached to stable lesson IDs)
create table if not exists public.lesson_annotations (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null,
  kind text not null check (kind in ('highlight','note','underline')) default 'note',
  color text not null default '#fef08a',
  anchor_text text not null default '',
  comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Official Announcements & Exam Updates (public read published; admin write)
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('official','syllabus','exam_date','material','mock')) default 'material',
  body text not null,
  source_url text,
  published_date date not null default current_date,
  status text not null check (status in ('draft','published','archived')) default 'draft',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- 6. Dynamic Motivational Quotes (optional admin-managed pool)
create table if not exists public.motivational_quotes (
  id uuid primary key default gen_random_uuid(),
  text_en text not null,
  text_hi text,
  category text not null default 'discipline',
  status text not null check (status in ('draft','published','archived')) default 'published',
  created_at timestamptz not null default now()
);

-- 7. Indexes
create index if not exists idx_notebooks_user on public.student_notebooks (user_id, updated_at desc);
create index if not exists idx_nb_pages_nb on public.notebook_pages (notebook_id, page_order);
create index if not exists idx_annotations_user_lesson on public.lesson_annotations (user_id, lesson_id);
create index if not exists idx_announcements_status on public.announcements (status, published_date desc);

-- 8. Strict Row Level Security
alter table public.student_notebooks enable row level security;
alter table public.notebook_pages enable row level security;
alter table public.lesson_annotations enable row level security;
alter table public.announcements enable row level security;
alter table public.motivational_quotes enable row level security;

drop policy if exists "Owner access student_notebooks" on public.student_notebooks;
create policy "Owner access student_notebooks" on public.student_notebooks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Owner access notebook_pages" on public.notebook_pages;
create policy "Owner access notebook_pages" on public.notebook_pages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Owner access lesson_annotations" on public.lesson_annotations;
create policy "Owner access lesson_annotations" on public.lesson_annotations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Read published announcements" on public.announcements;
create policy "Read published announcements" on public.announcements
  for select using (status = 'published' or public.is_admin());
drop policy if exists "Admin write announcements" on public.announcements;
create policy "Admin write announcements" on public.announcements
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Read published quotes" on public.motivational_quotes;
create policy "Read published quotes" on public.motivational_quotes
  for select using (status = 'published' or public.is_admin());
drop policy if exists "Admin write quotes" on public.motivational_quotes;
create policy "Admin write quotes" on public.motivational_quotes
  for all using (public.is_admin()) with check (public.is_admin());

-- 9. Explicit Grants
grant select, insert, update, delete on public.student_notebooks, public.notebook_pages, public.lesson_annotations to authenticated;
grant select on public.announcements, public.motivational_quotes to anon, authenticated;
grant insert, update, delete on public.announcements, public.motivational_quotes to authenticated;
