# Fresh Test & 40-Q GS Sectional Test Fix Verification

1. **`size=40` GS Sectional Test Bug FIXED (`TopicPracticePage.tsx`):**
   - Expanded `SessionSizeOption` to `5 | 10 | 15 | 20 | 25 | 30 | 40 | 50 | 100 | 'all'` in both `useState` init and `launchSize` parser.
   - Launching `/topic-practice?section=general-studies&size=40&mode=test&autostart=1` now launches **exact `40` questions** instead of falling back to `'all'`.
2. **`Start Fresh Test` UI Button & Persistent Cycle (`TopicPracticePage.tsx`):**
   - Wired `Start Fresh Test` directly to `selectFreshPracticeBatch(filteredQuestions, sessionSize, servedCycleSet)` with Fisher-Yates shuffle & persistent `localStorage` cycle key (`getPracticeCycleStorageKey`).
   - Added visible **`Fresh Remaining: X / Y`** counter and **`Reset Practice Cycle`** button (preserves all past attempts, scores & bookmarks).
   - Verified `55 Qs @ 10/test` yields `50` distinct across Tests 1–5 and remaining `5` on Test 6 via `tests/unit/topicCycleAndMapping.test.ts`.
3. **Live Count on `Practise Related MCQs` (`StudyLessonPage.tsx`):**
   - Displays exact dynamic eligible question count, e.g., **`Practise Related MCQs (55)`**, with zero sticky-header clipping.
