import { describe, expect, it } from 'vitest';
import pyqsData from '../../public/data/pyqs.json';
import {
  calculateMockScore,
  HISTORICAL_PYQ_SCORING_CONFIG,
  parsePaperPart,
  SCORING_CONFIG,
} from '../../src/utils/scoring';
import type { OptionKey, Question } from '../../src/types';

interface PyqRawItem {
  id: string;
  cycle: string;
  levelCode: string;
  part: string;
  stem: string;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  explanation?: string;
  section?: string;
  topic?: string;
  subtopic?: string;
  officialPaperId?: string;
  isPlaceholder?: boolean;
}

const PYQ_GROUPS: Array<{ cycle: string; levelCode: string; expectedCount: number; expectedE: number }> = [
  { cycle: 'TRE-1 (26/2023)', levelCode: 'common', expectedCount: 25, expectedE: 2 },
  { cycle: 'TRE-1 (26/2023)', levelCode: '9-10', expectedCount: 120, expectedE: 13 },
  { cycle: 'TRE-1 (26/2023)', levelCode: '11-12', expectedCount: 120, expectedE: 10 },
  { cycle: 'TRE-2 (27/2023)', levelCode: '11-12', expectedCount: 128, expectedE: 3 },
  { cycle: 'TRE-3 (22/2024)', levelCode: '11-12', expectedCount: 127, expectedE: 24 },
];

function mapPyqGroup(cycle: string, levelCode: string): Question[] {
  const items = (pyqsData as unknown as { items: PyqRawItem[] }).items.filter(
    (it) => !it.isPlaceholder && Boolean(it.stem?.trim()) && Boolean(it.answer?.trim()) && it.cycle === cycle && it.levelCode === levelCode,
  );
  return items.map((it, idx) => ({
    id: it.id,
    mockNo: idx + 1,
    part: parsePaperPart(it.part) ?? 'Part-III',
    section: it.section || 'english',
    sectionLabel: it.part,
    topic: it.topic || 'PYQ',
    subtopic: it.subtopic || 'Official PYQ',
    stem: it.stem,
    options: it.options,
    answer: it.answer,
    explanation: it.explanation || '',
    difficulty: 'Moderate',
    levels: levelCode === 'common' ? ['6-8', '9-10', '11-12'] : [levelCode as '6-8' | '9-10' | '11-12'],
    sourceRef: it.officialPaperId || `${cycle} Official Paper`,
  }));
}

describe('Findings 01 & 02 — Historical PYQ Five-Paper Replay & Section Parsing', () => {
  it('parses descriptive Part-I / Part-II / Part-III labels accurately without position fallback', () => {
    expect(parsePaperPart('Part-I (Qualifying Language)')).toBe('Part-I');
    expect(parsePaperPart('Part-II (General Studies)')).toBe('Part-II');
    expect(parsePaperPart('Part-III (English)')).toBe('Part-III');
    expect(parsePaperPart('Part-I')).toBe('Part-I');
    expect(parsePaperPart('Unknown Section')).toBeNull();
  });

  it('recognises ALL 520/520 stored official answer keys across all 5 PYQ groups (including all 52 genuine E keys)', () => {
    let totalRecognised = 0;
    let totalItems = 0;
    let totalE = 0;

    for (const grp of PYQ_GROUPS) {
      const qs = mapPyqGroup(grp.cycle, grp.levelCode);
      expect(qs.length).toBe(grp.expectedCount);
      totalItems += qs.length;

      const eCount = qs.filter((q) => q.answer === 'E').length;
      expect(eCount).toBe(grp.expectedE);
      totalE += eCount;

      const responses: Record<number, OptionKey> = {};
      qs.forEach((q, i) => {
        responses[q.mockNo ?? i + 1] = q.answer as OptionKey;
      });

      const score = calculateMockScore(qs, responses, HISTORICAL_PYQ_SCORING_CONFIG);
      const totalCorrect = score.qualifyingCorrect + score.meritCorrect;
      expect(totalCorrect, `Group ${grp.cycle} ${grp.levelCode}`).toBe(grp.expectedCount);
      expect(score.meritIncorrect).toBe(0);
      expect(score.meritOptionE).toBe(0);
      expect(score.meritBlank).toBe(0);
      totalRecognised += totalCorrect;
    }

    expect(totalItems).toBe(520);
    expect(totalE).toBe(52);
    expect(totalRecognised).toBe(520);
  });

  it('scores wrong E as incorrect, blank as unattempted (0 penalty) in historical PYQs, while keeping TRE-4 mock Option E = Not Attempted intact', () => {
    const sample: Question[] = [
      {
        id: 'Q1', mockNo: 1, part: 'Part-III', section: 'english', sectionLabel: 'Part-III',
        topic: 'T', subtopic: 'S', stem: 'E is right', options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'None of the above' },
        answer: 'E', explanation: '', difficulty: 'Moderate', levels: ['11-12'],
      },
      {
        id: 'Q2', mockNo: 2, part: 'Part-III', section: 'english', sectionLabel: 'Part-III',
        topic: 'T', subtopic: 'S', stem: 'A is right', options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'None of the above' },
        answer: 'A', explanation: '', difficulty: 'Moderate', levels: ['11-12'],
      },
      {
        id: 'Q3', mockNo: 3, part: 'Part-III', section: 'english', sectionLabel: 'Part-III',
        topic: 'T', subtopic: 'S', stem: 'Blank item', options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'None of the above' },
        answer: 'B', explanation: '', difficulty: 'Moderate', levels: ['11-12'],
      },
    ];

    // Historical PYQ: E selected on Q1 (right), E selected on Q2 (wrong!), blank on Q3 (0 penalty)
    const hist = calculateMockScore(sample, { 1: 'E', 2: 'E' }, HISTORICAL_PYQ_SCORING_CONFIG);
    expect(hist.meritCorrect).toBe(1);
    expect(hist.meritIncorrect).toBe(1);
    expect(hist.meritBlank).toBe(1);
    expect(hist.negativeDeducted).toBe(0);
    expect(hist.meritScore).toBe(1);

    // TRE-4 Mock policy MUST remain intact: Option E = Not Attempted (0 penalty), blank = -1/3 penalty
    const tre4 = calculateMockScore(sample, { 1: 'E', 2: 'A' }, SCORING_CONFIG);
    expect(tre4.meritOptionE).toBe(1);
    expect(tre4.meritCorrect).toBe(1);
    expect(tre4.meritBlank).toBe(1);
    expect(tre4.negativeDeducted).toBe(0.33);
  });

  it('keeps TRE-2 (8 Part-I / 40 Part-II / 80 Part-III) & TRE-3 (8 / 39 / 80) exact section counts', () => {
    const t2 = mapPyqGroup('TRE-2 (27/2023)', '11-12');
    expect(t2.filter((q) => q.part === 'Part-I').length).toBe(8);
    expect(t2.filter((q) => q.part === 'Part-II').length).toBe(40);
    expect(t2.filter((q) => q.part === 'Part-III').length).toBe(80);

    const t3 = mapPyqGroup('TRE-3 (22/2024)', '11-12');
    expect(t3.filter((q) => q.part === 'Part-I').length).toBe(8);
    expect(t3.filter((q) => q.part === 'Part-II').length).toBe(39);
    expect(t3.filter((q) => q.part === 'Part-III').length).toBe(80);
  });
});
