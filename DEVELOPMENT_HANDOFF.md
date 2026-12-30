# TRE English Academy — Persistent Development Handoff

**Last Updated:** 2026-12-30  
**Workspace:** `D:\Learnings\TRE_English_Academy` (Single source of truth; NO ZIPs, NO duplicate folders)  
**Read-Only Source:** `D:\Learnings\BPSC_TRE4_English_Complete_Preparation`  
**Supabase Project:** `dxcpkrzziheksltobika` (`eu-west-1`, sole admin `thakurg457@gmail.com`)

---

## 1. Completed & Verified State
- **Official BPSC TRE 4.0 Calendar (29 Dec 2026):** Applied across `examConfigService.ts`, `ExamCountdown.tsx`, `AdminExamConfigPanel.tsx`, `DashboardPage.tsx`, `PlannerPage.tsx`, and `supabase/migrations/008_update_tre4_calendar_2027.sql` (**Advt. 15/2026**, **33,320 vacancies**, **Exam Window: 24–27 April 2027 Tentative**, **Prep Target: 24 April 2027**, **Result: by 30 July 2027**, zero invented shift times).
- **Student-Centric Features:**
  - `MockExamPage.tsx`: **Full Paper Scrolling Mode** (default) + **CBT Mode** sharing exact attempt state + **Timed PYQ Exam Mode** (`pyq__<cycle>__<level>` verified unique per official booklet/series).
  - `MockTestsPage.tsx`: Unlimited independent attempts (`Attempt 1/2/3+`), First/Latest/Best/Change cards, **Attempt History & Side-by-Side Comparison modal**.
  - `CustomTestPage.tsx` (`/custom-test`): Duplicate-free test builder by Level, Section, Difficulty, Source (`all`/`unanswered`/`incorrect`/`bookmarked`), Count (`10/25/50/100`), Mode (`practice`/`exam`).
  - `TestHistoryPage.tsx` (`/test-history`): Unified active + completed mock attempt list with filters.
  - `RevisionBookmarksPage.tsx`: Deduplicated Mistake Notebook, rule-based **Weak Topic Identification** (min 3 attempts, `<65%`), due-revision summary, bookmarks & notes.
  - `PYQExplorerPage.tsx`: Paper-wise Official PYQ cards with honest integrity badges (`Official Recovered Paper` vs `Partial Official Extract`) + **`Start Timed Exam`**.
  - `PlannerPage.tsx`: Adaptive IST countdown planner to **24 April 2027** with editable daily hours, shortfall alert, and 4 recommended preparation phases.
- **Academic Content Baseline:**
  - **Canonical Topic Audit completed:** See `CANONICAL_TOPIC_AUDIT.md` (reconciles exact sum **`5,049`** across all 12 JSON banks, explains `Parts of Speech & Nouns` `3` vs `193` subtopic grouping, documents Reading Comprehension `5–10 Qs/passage` exception, and NCERT/SCERT `chapterId` placeholder limitation).
  - **16 study modules / 260 lessons (ALL 18 NCERT & Bihar SCERT English textbooks COMPLETE!):** `ncert-scert.json` (**194 lessons** — **186/186** real textbook chapters with standalone Author Intro, Summary, Simple Hindi, Themes/Characters/Devices table, Vocabulary + Hindi, Exam Traps, Quick Revision & official NCERT/SCERT links!), `literature.json` (**19 lessons**), `grammar.json` (**18 rebuilt lessons**), plus all remaining modules.
  - **`TextbookLibraryPage.tsx`:** Dynamic lesson routing via `practiceFilter.chapterId`, rendering all 3 buttons on every chapter: **`Read Notes`** | **`Practise MCQs`** | **`Read Original Chapter`**.
  - **NCERT / Bihar SCERT Matrix:** `public/data/textbook-chapter-matrix.json` — **90 duplicate legacy slugs merged** (`186` unique real chapters, `100%` `hasStandaloneNotes: true`). **Bihar SCERT Class 12 *Rainbow Part II*: `21/21` at `50/50` MCQs each (`1,050` unique Qs)!**
  - **7,182 / 7,182 globally unique verified MCQs** (`0` duplicates, `0` empty explanations, `0` mock drift): `grammar` (`1,230`), `textbooks-1112` (`1,194`), `general-studies` (`928`), `literature` (`905`), `qualifying` (`660`), `vocabulary` (`657`), `pg-advanced` (`596`), `textbooks-910` (`246`), `textbooks-68` (`240`), `literary-terms` (`226`), `textbooks-shared` (`200`), `comprehension` (`100`).
  - **Automated React Rendering Verification:** `tests/unit/studyLessonRender.test.tsx` mounts **ALL 260/260 lessons** in real React + tests PDF HTML chunk cleanliness & zero empty callouts.
  - **520 / 520 verified official PYQs** (`TRE-1 Common`: 25, `TRE-1 9–10`: 120, `TRE-1 11–12`: 120, `TRE-2 11–12`: 128, `TRE-3 11–12`: 127). Missing: `TRE-1 6–8` (Not Recruited); `TRE-2/3 6–8 & 9–10` (Official Answer Keys Only publicly indexed; machine-readable question PDFs not yet extracted).
  - **955** vocabulary entries.
  - **30** full-length mock tests (zero drift).

## 2. Migration Status
- Migrations `001`–`008`: **ALL applied live** on `dxcpkrzziheksltobika` (`008_update_tre4_calendar_2027.sql` pushed 2026-12-30).

## 3. Exact Next Tasks (Resume Here)
1. **Expand Bihar SCERT Class 10 *Panorama Part II* (12 chapters in `textbooks-910.json`, currently `246` total → `600+`):**
   - `2/50`: *Me and the Ecology Bit*, *Acceptance Speech*, *Polythene Bag*, *The Empty Heart*, *The Sleeping Porter*
   - `8/50`: *The Pace for Living*, *Gillu*, *What Is Wrong with Indian Films*, *God Made the Country*, *Ode on Solitude*, *Koel*, *Martha*
2. **Author standalone notes + 50 MCQs/chapter** for *Rainbow Part I*, *Panorama Part I*, NCERT *Flamingo*, *Vistas*, *First Flight*, *Footprints Without Feet*, *Beehive*, *Moments*, *Hornbill*, *Snapshots*, *Radiance*.
3. **Monthly Current Affairs (Dec 2025 – Dec 2026)** @ `100` sourced MCQs/month + additional unseen **Reading Comprehension passages**.
4. **Attempt legitimate recovery of missing `TRE-2`/`TRE-3` Classes 6–8 & 9–10 official PYQ booklets.**
5. **Live authenticated browser verification** across Study Notes, Mock CBT/Full Paper, Timed PYQ Exam, Unified Test History, and Mistake Notebook.

## 4. Known Constraints & Preserved Items
- **Preserve guest rows:** `V4-VOC-0473` (`public.bookmarks`), `V4-GRM-0495` (`public.mistake_notebook`).
- **Sole admin:** `thakurg457@gmail.com` (`17f00316-a14b-4eb2-b206-e197065a46a9`).
- **No ZIPs, no duplicate folders, no Teamwork, no OMR, no paid services, no unauthorized GitHub push/deploy.**
