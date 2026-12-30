import { describe, expect, it } from 'vitest';
import { calculateMockScore, shuffleOptionsSafely } from '../../src/utils/scoring';
import type { Question } from '../../src/types';

function makeQ(mockNo: number, part: 'Part-I' | 'Part-II' | 'Part-III', answer: 'A' | 'B' | 'C' | 'D'): Question {
  return {
    id: `Q-${mockNo}`, section: 'grammar', sectionLabel: 'Grammar', subtopic: 'Test',
    levels: ['all'], difficulty: 'Easy', stem: `Question ${mockNo}`,
    options: { A: 'Opt A', B: 'Opt B', C: 'Opt C', D: 'Opt D', E: 'Not Attempted' },
    answer, explanation: 'Exp', mockNo, part, partLabel: part,
  };
}

describe('BPSC TRE-4 Scoring Engine', () => {
  it('distinguishes Option E (0 penalty) from Blank (-1/3 penalty) and Wrong (-1/3)', () => {
    const qs: Question[] = [
      ...Array.from({ length: 10 }, (_, i) => makeQ(i + 1, 'Part-I', 'A')),
      makeQ(31, 'Part-II', 'A'), // correct (+1)
      makeQ(32, 'Part-II', 'B'), // wrong (-1/3)
      makeQ(33, 'Part-II', 'C'), // Option E (0)
      makeQ(34, 'Part-II', 'D'), // Blank (-1/3)
    ];
    const res = calculateMockScore(qs, {
      1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'A', 6: 'A', 7: 'A', 8: 'A', 9: 'A', // 9/10 qualifying PASS
      31: 'A',
      32: 'A',
      33: 'E',
    });
    expect(res.qualifyingCorrect).toBe(9);
    expect(res.qualifyingPassed).toBe(true);
    expect(res.meritCorrect).toBe(1);
    expect(res.meritIncorrect).toBe(1);
    expect(res.meritOptionE).toBe(1);
    expect(res.meritBlank).toBe(1);
    expect(res.negativeDeducted).toBe(0.67);
    expect(res.meritScore).toBe(0.33);
  });

  it('fails qualifying when fewer than 9 Part-I answers are correct', () => {
    const qs = Array.from({ length: 30 }, (_, i) => makeQ(i + 1, 'Part-I', 'A'));
    const res = calculateMockScore(qs, { 1: 'A', 2: 'A' });
    expect(res.qualifyingCorrect).toBe(2);
    expect(res.qualifyingPassed).toBe(false);
  });

  it('shuffles A–D safely while preserving Option E and remapping the answer key', () => {
    const q = makeQ(1, 'Part-III', 'B');
    const shuffled = shuffleOptionsSafely(q, () => 0.2);
    expect(shuffled.options.E).toBe('Not Attempted');
    expect(shuffled.options[shuffled.answer as 'A' | 'B' | 'C' | 'D']).toBe('Opt B');
  });
});
