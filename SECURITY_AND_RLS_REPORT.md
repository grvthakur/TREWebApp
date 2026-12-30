# Security and Row Level Security (RLS) Report — TRE English Academy V2

## Implemented Protections
1. **Strict Row Level Security Enabled on All 17 Supabase Tables** (`supabase/migrations/002_full_v2_schema.sql`).
2. **Role Separation (`is_admin()`):**
   - `public.user_roles` is read-only for students (`select` own row only).
   - Only existing admins (or dashboard SQL bootstrap) can insert/update roles.
   - Prevents self-promotion to `admin`.
3. **Private Data Isolation:** All 8 student-progress tables (`profiles`, `lesson_progress`, `planner_progress`, `study_sessions`, `vocabulary_progress`, `bookmarks`, `personal_notes`, `mock_attempts`) enforce `auth.uid() = user_id` on read and write.
4. **Content Visibility:** Shared tables (`questions`, `mock_tests`, `lessons`, `vocabulary_entries`, `current_affairs`) allow students/public to read **only** `status = 'published'`. Drafts and archived items are restricted to `is_admin()`.
5. **Key Handling:**
   - Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy anon key) are used in frontend code.
   - No `service_role` key, database password, or hardcoded credentials exist anywhere in the repository.
6. **Note on Public Static Assets:** Datasets inside `public/data/` are publicly readable when hosted on GitHub Pages. Do not place private/unreleased answer keys or personal student records in `public/data/`.

## Verification Status
- **SQL Policies Written & Reviewed:** Complete (`002_full_v2_schema.sql`).
- **Live Cloud Multi-Account RLS Testing:** Pending Supabase project configuration (`.env.local` not yet supplied).
