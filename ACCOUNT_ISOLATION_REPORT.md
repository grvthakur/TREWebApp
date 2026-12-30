# Account Isolation Audit Report — TRE English Academy

## 1. Forensic Audit of Live Supabase Data (`thakurg457@gmail.com`)
Queried all 10 private tables read-only on project `dxcpkrzziheksltobika`:

| Table | Live Row Count | Finding |
|---|---:|---|
| `profiles` | 1 | Originally received old guest name `"ANAMIKA PRIYA"`; **reset to `"thakurg457"`**. |
| `bookmarks` | 1 | `V4-VOC-0473` (`"Which pair distinction correctly describes 'Council / Counsel'?"`), pushed at `2026-12-29 13:46:56 UTC` during first sync — **leaked from old guest session**. |
| `mistake_notebook` | 1 | `V4-GRM-0495` (`Nouns (Gender)`), `last_attempted_at: 2026-12-29 11:45:55 UTC` (before account creation at `13:43 UTC`) — **leaked from old guest session**. |
| `lesson_progress` | 0 | Clean |
| `planner_progress` | 0 | Clean |
| `study_sessions` | 0 | Clean |
| `vocabulary_progress` | 0 | Clean |
| `personal_notes` | 0 | Clean |
| `mock_attempts` | 0 | Clean |
| `practice_sessions` | 0 | Clean |

**Action Policy:** Neither `V4-VOC-0473` nor `V4-GRM-0495` has been deleted yet — awaiting your explicit approval to remove those 2 leftover guest rows.

## 2. Structural Isolation Fixes Implemented
1. **Strict Per-UUID IndexedDB Databases (`src/storage/db.ts`):**
   - Authenticated users now get **completely separate databases**: `TRE_English_Academy_DB_u_<user-uuid>`.
   - Legacy/unauthenticated data remains isolated in `TRE_English_Academy_DB_guest` and is **never auto-uploaded** to any authenticated account.
   - Switching accounts closes the previous DB handle and opens the new user's isolated DB handle — offline unsynced data is never lost AND never leaks to another user on the same browser.
2. **Stale Async Sync Generation Guard (`src/services/syncEngine.ts`):**
   - Every `runCloudSync()` and `pullCloudProgress()` call captures `(syncGeneration, userId)` and verifies `isSyncStillValid(gen, user.id)` before every read/write.
   - Switching accounts or signing out increments `syncGeneration`, immediately aborting any in-flight sync from the previous account.
3. **Per-User Sync Keys:** `tre_last_sync_<user-uuid>` replaces the shared `tre_last_sync` key.
4. **No Automatic Unonboarded Profile Push:** `runCloudSync()` only pushes `profiles` when `profile.onboarded === true`.
5. **Automated Regression Tests (`tests/unit/accountIsolation.test.ts`):** Verifies distinct DB names, distinct sync keys, and stale-generation invalidation.
