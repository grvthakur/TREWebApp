# V4 / V4.1 Requirements Traceability Matrix

**Workspace:** `D:\Learnings\TRE_English_Academy`
**Supabase Project:** `dxcpkrzziheksltobika` (`eu-west-1`, migrations `001`–`005` applied live)
**Audit Date:** 2026-12-29

| # | Requirement | Status | Key Source Files / DB | Verification |
|---|---|---|---|---|
| 1 | Preserved original academic source (`BPSC_TRE4_English_Complete_Preparation`) | Implemented and verified | Read-only external directory | Untouched |
| 2 | Strict per-UUID IndexedDB account isolation | Implemented and verified | `src/storage/db.ts`, `src/services/syncEngine.ts` | Automated tests (`accountIsolation.test.ts`), guest data preserved |
| 3 | Leftover guest rows (`V4-VOC-0473`, `V4-GRM-0495`) preserved | Implemented and verified | Live `public.bookmarks` & `public.mistake_notebook` | Not deleted |
| 4 | Email/Password Sign In, Register, Forgot/Reset Password | Implemented and verified | `src/pages/AuthGatePage.tsx`, Supabase Auth | Live tested |
| 5 | Automatic `student` role on registration; DB-enforced admin | Implemented and verified | `003_hardened_v3_complete.sql` (`handle_new_user`), RLS | Live REST checks 8/8 |
| 6 | Mobile `+91` OTP Authentication | External configuration required | Supabase Auth Phone | Disabled honestly pending SMS provider & billing approval |
| 7 | Google OAuth Sign-In | External configuration required | Supabase Auth OAuth | Pending Google Cloud Client ID/Secret |
| 8 | Global Light / Dark / Sepia / System theme | Implemented and verified | `index.html`, `src/styles/index.css` | Browser QA 8/8 passed |
| 9 | Real downloadable PDFs (not print-only) | Implemented (unit verified) | `src/services/pdfService.ts`, `DownloadCentrePage.tsx`, `SyllabusPage.tsx`, `VocabularyPage.tsx`, `MockExamPage.tsx`, `StudyLessonPage.tsx`, `NotebookPage.tsx` | `v4_features.test.ts` checks `%PDF-` header & pages |
| 10 | Full Devanagari (Hindi) inside direct jsPDF export | Partially implemented | `src/services/pdfService.ts` | Built-in Helvetica is Latin-1; Devanagari placeholder shown in direct PDF with fallback to Browser Print for full Devanagari |
| 11 | Comprehensive Official Syllabus Explorer | Implemented and verified | `src/pages/SyllabusPage.tsx`, `OFFICIAL_SYLLABUS_RESEARCH_REPORT.md` | Expandable cards, level filter, progress tracking, Study/Practice/PYQ/PDF links |
| 12 | Handwritten Notebook (Pen/Pencil/Highlighter/Eraser, Undo/Redo, Paper styles, Multi-page, Reorder/Delete, Tags, PNG & PDF export) | Implemented (locally tested) | `src/pages/NotebookPage.tsx`, `004_v4_features.sql` | Editable stroke JSON scoped per UUID + synced via `syncEngine.ts` |
| 13 | Lesson inline highlights & notes annotations | Implemented (locally tested) | `src/pages/StudyLessonPage.tsx`, `004_v4_features.sql` | Per-UUID highlight persistence + cloud sync |
| 14 | Private Profile Avatar upload (`256×256` JPEG, max 2 MB) | Implemented (migration pushed live) | `src/pages/ProfilePage.tsx`, `005_avatars_storage.sql` | Private `avatars` bucket with owner-scoped policies |
| 15 | Daily Quote & non-repeating welcome overlay | Implemented and verified | `src/data/quotes.ts`, `src/components/WelcomeOverlay.tsx` | 160 original EN/HI quotes; unit tested |
| 16 | Cloud Sync for Notebooks & Annotations | Implemented (locally built) | `src/services/syncEngine.ts` | Needs real multi-device browser login test |
| 17 | Multi-user browser switching (Admin / Student A / Student B) | Implemented but unverified | Per-UUID DB + `syncGeneration` | Automated isolation tests pass; manual 3-account browser test recommended before launch |
| 18 | Private `public/data/*.json` protection | Known limitation | Static GitHub Pages bundle | Move question banks to authenticated Supabase tables if strictly private distribution is required |
| 19 | GitHub Pages deployment | Pending approval | `DEPLOYMENT_GUIDE.md` | Not deployed without explicit user approval |
