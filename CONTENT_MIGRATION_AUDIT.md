# Content Migration Reconciliation Audit — TRE English Academy V2

## Summary Comparison (V2 PDF Baseline vs. Current Migrated Web App)

| Content Category | Earlier V2 PDF Baseline | Current Web App (`public/data/`) | Explanation |
|---|---:|---:|---|
| Practice MCQs | 3,000 | **4,794** | Additional 1,794 valid unique questions come from the consolidated Question Bank Edition (`TXT68`, `TXT910`, `TXT1112`, `PG1112`, `GS_V4`, `GRM_V4`) including NCERT/SCERT chapter MCQs and upgraded Qualifying items (0 duplicate stems). |
| Official PYQs | 354 | **354** | Exact 1:1 match (`TRE-1`: 185, `TRE-2 11-12`: 81, `TRE-3 11-12`: 88). |
| Full-Length Mock Tests | 15 (5/level) | **30 (10/level)** | Expanded to 10 × 150-question mocks per teaching level (6–8, 9–10, 11–12). |
| Vocabulary Entries | 1,007 | **955** | 52 entries spanned non-standard PDF table merges or duplicate headwords deduplicated during PyMuPDF extraction. Source PDF (`02_Vocabulary_Master_Handbook.pdf`) remains intact with all 1,007 entries. |
| Daily Quizzes | 90 | **90** | Exact 1:1 match (10 Qs each). |
| Weekly Tests | 12 | **12** | Exact 1:1 match (30 Qs each). |
| Study Plan | 90 days / 720 h | **90 days / 720 h** | Exact 1:1 match. |
| Lesson Modules | 15 | **15** | Grammar (18 ch), Literature (13 ch), Timeline, Terms, Linguistics, Pedagogy, RC, Adv RC, Revision, NCERT/SCERT, GS, Bihar/CA, Qualifying, Exam Info, Syllabus. |

## Status Classification
- **Implemented & Locally Tested:** Theme tokens (Light/Dark/Sepia/System), deadline-based mock timer, local IndexedDB persistence, Admin CMS CRUD, Excel/CSV/JSON import validation, 6 Excel templates, TypeScript strict check, Vitest suite, production Vite build.
- **Pending External Configuration:** Live Supabase cloud testing requires creating a Supabase project and adding `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` to `.env.local`.
