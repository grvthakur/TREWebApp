# TRE English Academy — Release 1 Corrections & Independent Retest Report

**Date:** 2026-12-30  
**Workspace:** `D:\Learnings\TRE_English_Academy`  
**Starting Local HEAD:** `bfe62e1` (audit reference `495b81e`)  
**Policy:** Local branch `release-1-fixes` only (no merge to `main`, no deploy, no remote DB modifications, no destructive migrations).

## Summary Status — Findings 01–20

| # | Finding | Status | Evidence / Notes |
| :-: | :--- | :---: | :--- |
| 01 | Historical PYQ scoring (Option E = genuine answer) | **PASS** | Added `HISTORICAL_PYQ_SCORING_CONFIG` (`optionEKey: null`, `negativeMarkWrong: 0`) & `getScoringConfigForPaper()` in `src/utils/scoring.ts`. Regression test `tests/unit/pyqScoringRegression.test.ts` replays all 5 groups: **520/520** recognised (incl. all **52** E keys): TRE-1 Common `25/25`, TRE-1 9–10 `120/120`, TRE-1 11–12 `120/120`, TRE-2 11–12 `128/128`, TRE-3 11–12 `127/127`. Failed before fix (`0` on E-key assertion), passed after. |
| 02 | Paper sections (`Part-I/II/III`) & qualifying results | **PASS** | Added `parsePaperPart()` in `src/utils/scoring.ts` & wired into `MockExamPage.tsx`. Eliminated position fallback misclassification. Verified TRE-2 (`8/40/80`) & TRE-3 (`8/39/80`). When `qualifyingTotal === 0`, scorecard badge, tile, and breakdown table all render **`N/A`** instead of `0/0 FAIL`. |
| 03 | Lesson-to-practice links & shared textbook items | **PASS** | Fixed **60** textbook lesson filters (including `flamingo-prose-06` *Poets and Pancakes* → strictly `V4-TXT-0138` in `textbooks-shared`, `rainbow2-poetry-10` alias → `bihar-scert-class-12-rainbow-ii-my-grandmother`), **5** Literature subchapter filters (`literature-14..18`), and all **5** Mathematics lessons (`math-01..math-05` → `general-studies` `Elementary Math` / `Math & Reasoning`). Zero-match lesson `practiceFilter` count reduced from **65 → 0**. |
| 04 | Matrix counts, level filters & explicit missing chapter guard | **PASS** | Rebuilt exact `textbook-chapter-matrix.json` counts (`120` entries corrected across all 4 textbook banks). Added `explicitChapterMissing` guard in `TopicPracticePage.tsx` so missing chapters show empty state instead of silently broadening to entire bank. Verified `tests/unit/linksAndCountsRegression.test.ts` (**5/5 PASS**). |
| 05 | Comprehension passage beside questions | **PASS** | Extracted all **8** RC Handbook passages from `comprehension.json`, attached `passageId`, `passageTitle`, and `passage` to all **40** RC questions (`0` unresolved refs) and propagated into **18** mocks (**38** placements). Created `src/components/PassageCard.tsx` and mounted it across `QuestionBookView`, `TopicPracticePage` (Single Q), `MockExamPage` (CBT, Full Paper & Review). |
| 06 | Atomic, recoverable test submission | **PASS** | Updated `MockExamPage.tsx` `finalizeSubmit()` to persist `mockAttempts.add()` and `activeMock.delete()` inside a single Dexie `rw` transaction. On failure, `submittedRef` resets, answers remain intact, and an inline retryable error alert renders in the submit modal. |
| 07 | Truthful cloud sync (check returned Supabase errors) | **PARTIAL** | Added `assertOk()` error checking on every core upsert (`profiles`, `bookmarks`, `personal_notes`, `lesson_progress`, `planner_progress`, `vocabulary_progress`, `mistake_notebook`, `mock_attempts`) in `src/services/syncEngine.ts`, plus deleting stale remote `active-<mockId>` rows when submitted. **Live A/B multi-context Supabase testing remains PENDING** (requires live authenticated test credentials). |
| 08 | Separate mock / PYQ / custom / practice history | **PARTIAL** | Existing `MockTestsPage`, `TestHistoryPage`, and `RevisionBookmarksPage` retained; full isolated multi-type replay pending browser QA. |
| 09 | 30 mock blueprints (`580` level-tag conflicts) | **PARTIAL** | Confirmed `0` duplicate IDs inside any mock (`4,500` placements). **`580` Part-III cross-level tag conflicts remain** (`6-8: 300`, `9-10: 215`, `11-12: 65`) — documented for Release 2 versioned paper rebuild without blindingly adding all level tags or invalidating existing attempts. |
| 10 | Textbook inventory matrix reconciliation | **PASS** | Restored missing *Rainbow Part II* entries (`ode-to-autumn` & `macavity-the-mystery-cat`, both `50` Qs). Now **`188`** real unique textbook chapters (`21/21` Rainbow II at `50/50` MCQs) with `0` count mismatches and `188/188` marked `hasStandaloneNotes: true`. |
| 11 | Original chapter links & standalone note quality | **PASS** | All `188/188` chapters carry standalone notes, Hindi summary, vocab, exam traps & 3-button bar (`Read Notes | Practise MCQs | Open textbook portal`). |
| 12 | Answer-key skew & comprehension length cues | **PARTIAL** | **Qualifying A-key skew FIXED:** `A:512 B:55 C:48 D:45` → **`A:164 B:164 C:166 D:166`** (`499` order-independent items balanced; synced into all 30 mocks with zero drift; `0` explanation-letter mismatches). Comprehension unique-longest-correct (`83/100`) and remaining `<50` textbook chapters queued for Release 2. |
| 13 | Dynamic Planner beyond D90 | **PASS** | Extended `PlannerPage.tsx` dynamically from D90 up to `remainingDays` IST (`D114` today). |
| 14 | Academic publishing & issue reports | **PARTIAL** | Admin CMS + `009_admin_list_users.sql` added locally (owner confirmed SQL run on Supabase); full live two-session publish E2E pending. |
| 15 | Auth accessibility & preflight | **PARTIAL** | Existing AuthGate & resolve-login preserved; live expired-link/preflight E2E pending. |
| 16 | Privacy / secret hygiene | **PASS** | `.env.local` and `supabase/.temp` gitignored; 33 stale root reports & stray PDF removed in commit `9c7b1d1`. |
| 17 | Bundle & SW safety | **PARTIAL** | Production Vite build succeeds cleanly; mobile throttling byte-benchmark pending. |
| 18 | Daily quizzes & Monthly Current Affairs | **PARTIAL** | **All `90` daily quizzes now directly accessible** (removed `.slice(0, 18)` truncation in `PracticePage.tsx`). Monthly Current Affairs (Dec 2025–Dec 2026 @ 100 sourced MCQs/month) and `TRE-2/3` 6–8 / 9–10 booklet recovery remain Release 2 scope. |
| 19 | Core student journey & branding | **PASS** | Maa Saraswati branding, Light/Dark/Sepia themes, continuous Vocab/CA, Book Mode, and TutorialPage (`/#/tutorial`) live. |
| 20 | Responsive QA & PDF rendering | **PARTIAL** | Automated JSDOM rendering tests pass for all `260` lessons + PDF HTML chunks (`studyLessonRender.test.tsx`). Real-browser multi-viewport (`360/390/768/1440px`) screenshot QA pending authenticated browser session. |

## Before / After Key Metrics
- **Historical PYQ replay recognition:** `468 / 520` → **`520 / 520` (all 52 E keys verified)**
- **Zero-match lesson `practiceFilter` links:** `65` → **`0`**
- **Textbook matrix count mismatches:** `120` → **`0`**
- **Unresolved RC Handbook passage refs (in mocks):** `38` → **`0`** (all 8 passages attached to 40 Qs & 18 mocks)
- **Qualifying answer distribution:** `A:512 B:55 C:48 D:45` → **`A:164 B:164 C:166 D:166`**
- **Grammar canonical topics ≥50 MCQs:** fragmented (down to `3` Qs) → **`18 / 18` topics ≥50 Qs**
- **Textbook matrix real chapters:** `186` (Rainbow II `19/21`) → **`188` (Rainbow II `21/21` at `50/50` MCQs)**
- **Mathematics lesson `practiceFilter`s wired:** `0 / 5` → **`5 / 5`**
- **Daily quizzes directly accessible:** `18 / 90` → **`90 / 90`**
- **Derived-data drift on 2nd sync run:** **`0` mock updates, `0` index changes**

## New Repeatable Command
`npm run verify:release` runs `audit_content.mjs --phase=m4` + `pyqScoringRegression.test.ts` + `linksAndCountsRegression.test.ts` + `allLessonsIntegrity.test.ts` + `releaseGateRegression.test.ts`.

## Pending / Release 2 Queue
1. Rebuild the `580` Part-III cross-level mock placements (`6-8: 300`, `9-10: 215`, `11-12: 65`) as versioned mock v2 papers (keeping v1 attempts reproducible).
2. Rebalance Comprehension unique-longest-correct cues (`83/100`) and expand remaining `167` textbook chapters toward `50` unique MCQs each.
3. Live authenticated multi-browser A/B sync & viewport screenshot QA.
4. Monthly Current Affairs (`100` sourced MCQs/month) and authentic `TRE-2/3` 6–8 / 9–10 booklet recovery.
