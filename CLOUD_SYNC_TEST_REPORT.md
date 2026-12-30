# Cloud Sync Test Report (V4.1)

**Supabase Project:** `dxcpkrzziheksltobika` (`eu-west-1`, `ACTIVE_HEALTHY`)
**Migrations Applied Live:** `001_init.sql`, `002_full_v2_schema.sql`, `003_hardened_v3_complete.sql`, `004_v4_features.sql`, `005_avatars_storage.sql`.

## Sync Engine Coverage (`src/services/syncEngine.ts`)
- **Push & Pull Implemented:** `profiles`, `bookmarks`, `personal_notes`, `lesson_progress`, `planner_progress`, `vocabulary_progress`, `mistake_notebook` (push), `mock_attempts` (active + submitted), `student_notebooks`, `notebook_pages`, `lesson_annotations`.
- **Stale-Async Guard:** Every async step checks `isSyncStillValid(gen, user.id)` and `getActiveDbUserId() === user.id`. Switching accounts immediately increments `syncGeneration`, preventing previous-account responses from touching the new account's local DB or cloud rows.
- **Storage Bucket:** Private `avatars` bucket (2 MB max, `jpeg/png/webp`, owner-scoped `storage.objects` policies) verified via `supabase migration list --remote`.

## Verification Status
- **Live Verified:** REST RLS security checks (8/8 passed), migration sync `001`–`005`, admin role protection.
- **Automated Tested:** `accountIsolation.test.ts`, `backup.test.ts`, `scoring.test.ts`, `spacedRepetition.test.ts`, `theme_and_admin.test.ts`, `v4_features.test.ts`.
- **Pending Manual Test:** Simultaneous multi-device login + notebook/highlight round-trip across two real browsers with separate Student A / Student B accounts.
