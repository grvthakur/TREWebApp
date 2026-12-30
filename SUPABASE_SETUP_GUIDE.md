# Supabase Setup Guide — TRE English Academy V2

The app runs in **100% Local-Only Guest Mode** out of the box. Connect a free Supabase project to enable **authentication, cross-device progress sync, and database-enforced Admin RBAC**.

## Step 1: Create a Supabase Project
1. Sign in at https://supabase.com and create a new project (choose nearest region, e.g. Mumbai `ap-south-1`).
2. Wait ~2 minutes for provisioning.

## Step 2: Run Database Migrations
Open **SQL Editor → New Query** and run:
1. `supabase/migrations/001_init.sql` (legacy baseline)
2. `supabase/migrations/002_full_v2_schema.sql` (**full V2 schema + strict RLS policies**)

## Step 3: Copy Project URL & Publishable Key
In **Project Settings → API Keys**, copy:
- Project URL → `VITE_SUPABASE_URL`
- Publishable / Anon Key → `VITE_SUPABASE_PUBLISHABLE_KEY`

**Never** expose `service_role` keys or database passwords in frontend code or GitHub.

Create `.env.local` in `D:\Learnings\TRE_English_Academy\`:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

## Step 4: Configure Redirect URLs
In **Authentication → URL Configuration**, add:
- `http://localhost:5173/`
- `https://<YOUR-USERNAME>.github.io/TRE-English-Academy/`

## Step 5: Bootstrap First Admin User Safely
1. Sign up once via `/#/auth` inside the app.
2. Copy your user UUID from **Authentication → Users**.
3. Run in Supabase **SQL Editor**:
```sql
insert into public.user_roles (user_id, role)
values ('<YOUR-AUTH-USER-UUID>', 'admin')
on conflict (user_id) do update set role = 'admin';
```
No student can promote themselves to `admin` due to RLS on `public.user_roles`.
