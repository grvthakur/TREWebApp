// Documented SM-2 inspired spaced-repetition scheduler for Vocabulary Flashcards
import type { VocabProgress, VocabState } from '../types';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export function nextVocabSchedule(
  prev: VocabProgress | undefined,
  vocabId: string,
  rating: ReviewRating,
  now = Date.now()
): VocabProgress {
  const base: VocabProgress = prev ?? {
    vocabId,
    state: 'new',
    intervalDays: 0,
    ease: 2.5,
    reps: 0,
    nextReview: now,
    favourite: false,
  };

  let ease = base.ease;
  let reps = base.reps;
  let interval = base.intervalDays;
  let state: VocabState = base.state;

  if (rating === 'again') {
    reps = 0;
    interval = 0.5;
    ease = Math.max(1.3, ease - 0.2);
    state = 'difficult';
  } else if (rating === 'hard') {
    reps = Math.max(1, reps);
    interval = interval === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    ease = Math.max(1.3, ease - 0.12);
    state = 'learning';
  } else if (rating === 'good') {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(interval * ease);
    state = interval >= 14 ? 'mastered' : interval >= 3 ? 'familiar' : 'learning';
  } else {
    reps += 1;
    ease = Math.min(3.0, ease + 0.15);
    interval = reps === 1 ? 4 : Math.max(4, Math.round(interval * ease * 1.3));
    state = interval >= 10 ? 'mastered' : 'familiar';
  }

  return {
    ...base,
    state,
    reps,
    ease: Number(ease.toFixed(2)),
    intervalDays: interval,
    nextReview: now + interval * 24 * 60 * 60 * 1000,
  };
}
