# Database Schema — TRE English Academy V2

Migrations live in `supabase/migrations/`:
- `001_init.sql` (initial baseline)
- `002_full_v2_schema.sql` (full normalized V2 schema + strict RLS)

## Core Tables

| Group | Table | Primary Key | Purpose |
|---|---|---|---|
| Auth & Roles | `user_roles` | `user_id` | Stores `'student'` or `'admin'` role (never self-writable). |
| Auth & Roles | `profiles` | `user_id` | Display name, target levels, start date, daily hours, theme, font size. |
| Private Progress | `lesson_progress` | `(user_id, lesson_id)` | Completed status and reading position. |
| Private Progress | `planner_progress` | `(user_id, task_id)` | Completed 90-day study tasks. |
| Private Progress | `study_sessions` | `id` (unique `user_id, client_id`) | Logged study durations (idempotent sync). |
| Private Progress | `vocabulary_progress` | `(user_id, vocab_id)` | SM-2 spaced repetition state, ease, interval, favourites. |
| Private Progress | `bookmarks` | `(user_id, item_id)` | Saved lessons, questions, PYQs, vocab. |
| Private Progress | `personal_notes` | `(user_id, note_id)` | User-written lesson revision notes. |
| Assessments | `mock_attempts` | `id` (unique `user_id, client_id`) | In-progress/submitted mocks with immutable `deadline_at`, `score_snapshot`, and `question_snapshot`. |
| Shared Content | `questions` | `id` | Practice & PYQ items (`draft` → `validated` → `published` → `archived`). |
| Shared Content | `mock_tests` | `id` | Mock test metadata & current `published_version`. |
| Shared Content | `mock_test_versions` | `(mock_id, version)` | Immutable published mock snapshots so historical results never change. |
| Shared Content | `lessons` | `id` | Structured JSON block lessons with version & status. |
| Shared Content | `vocabulary_entries` | `id` | Shared vocabulary entries with Hindi meanings. |
| Shared Content | `current_affairs` | `id` | Dated Bihar/National updates with source URLs. |
| Admin Audit | `content_import_jobs` | `id` | Bulk import job summaries & row errors. |
| Admin Audit | `admin_audit_logs` | `id` | Immutable log of admin actions. |

## Local Storage Layer (IndexedDB via Dexie v2)
Stores offline-first copies in `TRE_English_Academy_DB`: `profile`, `attempts`, `mockAttempts`, `bookmarks`, `notes`, `completed`, `vocabProgress`, `studySessions`, `activeMock` (with immutable `deadlineAt`), `syncQueue`, `adminContent`, `auditLogs`.
