# PROJECT_PROGRESS.md — TRE English Academy V4

## Status: V4 Core Features Built, Migrated Live to Supabase & Verified

| Phase | Status | Evidence |
|---|---|---|
| Live Supabase Migrations (`001`–`004`) | **APPLIED LIVE** | `dxcpkrzziheksltobika` — includes `student_notebooks`, `notebook_pages`, `lesson_annotations`, `announcements`, `motivational_quotes`, profile extensions |
| Account Isolation & Stale-Sync Guard | **IMPLEMENTED & TESTED** | Per-UUID IndexedDB (`TRE_English_Academy_DB_u_<uuid>`) + `syncGeneration` guard + 3 automated isolation tests. Existing 2 leftover guest rows (`V4-VOC-0473`, `V4-GRM-0495`) preserved pending user approval. |
| Animated Welcome + 160-Quote Engine | **IMPLEMENTED & BUILT** | `src/data/quotes.ts` (160 original English/Hindi quotes, non-repeating history) + `src/components/WelcomeOverlay.tsx` (fresh login only, respects `prefers-reduced-motion`) |
| Detailed Syllabus Explorer | **IMPLEMENTED & BUILT** | `src/pages/SyllabusPage.tsx` (level selector, expandable subtopics, depth, est. hours, source basis, progress bar, Study/Practice/PYQ/Print PDF actions) |
| Digital Handwritten Notebook | **IMPLEMENTED & BUILT** | `src/pages/NotebookPage.tsx` (finger/stylus/mouse Pointer Canvas, Pen/Pencil/Highlighter/Eraser, Blank/Ruled/Grid/Dotted paper, Undo/Redo, multi-page, editable stroke JSON scoped per UUID, Export PNG & Print/PDF) |
| Student Profile & Avatar Upload | **IMPLEMENTED & BUILT** | `src/pages/ProfilePage.tsx` (compressed 256×256 JPEG avatar upload, camera/gallery support, initials fallback, password update, theme & study preferences) |
| PDF Download Centre | **IMPLEMENTED & BUILT** | `src/pages/DownloadCentrePage.tsx` |
| Vocab Pronunciation & Readiness Indicator | **IMPLEMENTED & BUILT** | `speechSynthesis` audio button in `VocabularyPage.tsx` + Daily Quote & transparent rule-based Preparation Indicator in `DashboardPage.tsx` |
| Typecheck, Tests & Build | **GREEN** | `tsc --noEmit` (0 errors), `vitest` (5/5 files, 14/14 passed), `vite build` (`12.41s`) |
| Pending External / Paid Setup | **DOCUMENTED** | Mobile `+91` OTP requires SMS provider billing approval; Google OAuth requires OAuth client credentials; GitHub Pages deploy awaits approval. |
