# Multiple Topic-Wise Fresh Test Verification

Implemented inside `src/pages/TopicPracticePage.tsx`:
- `fisherYatesShuffle<T>(items)` — unbiased Fisher-Yates randomization.
- `getPracticeCycleStorageKey(userId, level, section, topic, chapter)` — per-user, per-topic persistent cycle key.
- `selectFreshPracticeBatch(pool, size, servedIds)` — delivers unique unserved questions until the eligible pool is exhausted.

Verified via `tests/unit/topicCycleAndMapping.test.ts`:
- For a **55-question** pool at **10 Qs/test**:
  - Tests 1–5 deliver **50 distinct questions** (`0` repeats).
  - Test 6 delivers the **remaining 5 fresh questions** (`remainingAfter: 0`).
  - Subsequent call correctly reports `exhaustedBefore: true`.
