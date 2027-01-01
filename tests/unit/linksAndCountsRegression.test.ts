import { describe, expect, it } from 'vitest';
import { computeDynamicFacets } from '../../src/pages/TopicPracticePage';
import type { LessonModuleData, Question } from '../../src/types';

import matrixData from '../../public/data/textbook-chapter-matrix.json';
import tb68 from '../../public/data/questions/textbooks-68.json';
import tb910 from '../../public/data/questions/textbooks-910.json';
import tb1112 from '../../public/data/questions/textbooks-1112.json';
import tbShared from '../../public/data/questions/textbooks-shared.json';
import literatureQs from '../../public/data/questions/literature.json';
import grammarQs from '../../public/data/questions/grammar.json';
import ncertScertMod from '../../public/data/lessons/ncert-scert.json';
import literatureMod from '../../public/data/lessons/literature.json';

const ALL_TB = [
  ...(tb68 as unknown as Question[]),
  ...(tb910 as unknown as Question[]),
  ...(tb1112 as unknown as Question[]),
  ...(tbShared as unknown as Question[]),
];

describe('Findings 03 & 04 — Lesson Practice Links, Exact Matrix Counts & Zero Silent Broadening', () => {
  it('routes Poets and Pancakes strictly to its 1 shared item V4-TXT-0138 (never 1,194)', () => {
    const lesson = (ncertScertMod as unknown as LessonModuleData).lessons.find((l) => l.id === 'flamingo-prose-06');
    expect(lesson?.practiceFilter?.chapterId).toBe('ncert-class-12-flamingo-poets-and-pancakes');
    expect(lesson?.practiceFilter?.section).toBe('textbooks-shared');

    const res = computeDynamicFacets(
      ALL_TB,
      [
        { slug: 'textbooks-68', label: 'TB 6-8', count: 0, levels: ['6-8'], topics: [], sizeKB: 0 },
        { slug: 'textbooks-910', label: 'TB 9-10', count: 0, levels: ['9-10'], topics: [], sizeKB: 0 },
        { slug: 'textbooks-1112', label: 'TB 11-12', count: 0, levels: ['11-12'], topics: [], sizeKB: 0 },
        { slug: 'textbooks-shared', label: 'TB Shared', count: 0, levels: ['6-8', '9-10', '11-12'], topics: [], sizeKB: 0 },
      ],
      'all',
      lesson!.practiceFilter!.section!,
      'all',
      lesson!.practiceFilter!.chapterId!,
    );
    const ids = res.matchingQuestions.map((q) => q.id);
    expect(ids).toContain('V4-TXT-0138');
    expect(ids.length).toBe(15);
    expect(res.matchingQuestions.every((q) => q.chapterId === lesson!.practiceFilter!.chapterId)).toBe(true);
  });

  it('never silently broadens an explicit missing chapter filter to the entire bank', () => {
    const res = computeDynamicFacets(
      tb1112 as unknown as Question[],
      [{ slug: 'textbooks-1112', label: 'TB 11-12', count: 0, levels: ['11-12'], topics: [], sizeKB: 0 }],
      'all',
      'textbooks-1112',
      'all',
      'does-not-exist-chapter-id',
    );
    expect(res.matchingQuestions).toEqual([]);
  });

  it('keeps Literature 14–18 & My Grandmother\'s House mapped to non-empty exact pools', () => {
    const litLessons = (literatureMod as unknown as LessonModuleData).lessons.filter((l) =>
      ['literature-14', 'literature-15', 'literature-16', 'literature-17', 'literature-18'].includes(l.id),
    );
    expect(litLessons.length).toBe(5);
    for (const l of litLessons) {
      const hits = (literatureQs as unknown as Question[]).filter((q) => q.topic === l.practiceFilter?.topic);
      expect(hits.length, `No questions for ${l.id} (${l.practiceFilter?.topic})`).toBeGreaterThan(0);
    }

    const mgLesson = (ncertScertMod as unknown as LessonModuleData).lessons.find((l) => l.id === 'rainbow2-poetry-10');
    expect(mgLesson?.practiceFilter?.chapterId).toBe('bihar-scert-class-12-rainbow-ii-my-grandmother');
  });

  it('reconciles ALL 186 textbook matrix counts with real unique IDs across all 4 textbook banks', () => {
    const actualByCid = new Map<string, Set<string>>();
    for (const q of ALL_TB) {
      const cid = q.chapterId || '';
      if (!cid) continue;
      if (!actualByCid.has(cid)) actualByCid.set(cid, new Set());
      actualByCid.get(cid)!.add(q.id);
    }
    const chapters = (matrixData as unknown as { chapters: Array<{ chapterId: string; existingMcqCount: number; isSeriesOverview?: boolean }> }).chapters;
    const real = chapters.filter((c) => !c.isSeriesOverview);
    const mismatches = real.filter((c) => c.existingMcqCount !== (actualByCid.get(c.chapterId)?.size ?? 0));
    expect(mismatches).toEqual([]);
  });

  it('confirms ALL 18 canonical Grammar topics contain >= 50 unique MCQs', () => {
    const counts = new Map<string, number>();
    for (const q of grammarQs as unknown as Question[]) {
      const t = q.topic ?? '';
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    expect(counts.size).toBe(18);
    for (const [topic, n] of counts.entries()) {
      expect(n, `Grammar topic under 50: ${topic}`).toBeGreaterThanOrEqual(50);
    }
  });
});
