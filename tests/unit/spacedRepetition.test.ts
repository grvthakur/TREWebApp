import { describe, expect, it } from 'vitest';
import { nextVocabSchedule } from '../../src/utils/spacedRepetition';

describe('Vocabulary Spaced Repetition Scheduler', () => {
  it('marks Again as difficult with short retry interval', () => {
    const res = nextVocabSchedule(undefined, 'VOC-0001', 'again', 1000);
    expect(res.state).toBe('difficult');
    expect(res.reps).toBe(0);
    expect(res.intervalDays).toBe(0.5);
  });

  it('advances intervals smoothly on Good and Easy ratings', () => {
    const r1 = nextVocabSchedule(undefined, 'VOC-0002', 'good', 1000);
    expect(r1.intervalDays).toBe(1);
    const r2 = nextVocabSchedule(r1, 'VOC-0002', 'good', 1000);
    expect(r2.intervalDays).toBe(3);
    const r3 = nextVocabSchedule(r2, 'VOC-0002', 'easy', 1000);
    expect(r3.intervalDays).toBeGreaterThanOrEqual(4);
    expect(['familiar', 'mastered']).toContain(r3.state);
  });
});
