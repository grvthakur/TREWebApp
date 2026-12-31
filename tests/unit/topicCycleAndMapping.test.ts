import { describe, expect, it } from 'vitest';
import grammarQsData from '../../public/data/questions/grammar.json';
import litQsData from '../../public/data/questions/literature.json';
import grammarLessonsData from '../../public/data/lessons/grammar.json';
import litLessonsData from '../../public/data/lessons/literature.json';
import studyLessonSrc from '../../src/pages/StudyLessonPage.tsx?raw';
import { fisherYatesShuffle, selectFreshPracticeBatch } from '../../src/pages/TopicPracticePage';
import type { Question } from '../../src/types';

const grammarQs = (Array.isArray(grammarQsData) ? grammarQsData : (grammarQsData as { questions: Question[] }).questions) as Question[];
const litQs = (Array.isArray(litQsData) ? litQsData : (litQsData as { questions: Question[] }).questions) as Question[];

describe('Phase 1–4 & Phase 9 — Canonical Mapping, Fresh Practice Cycle & Sticky Toolbar', () => {
  it('has ZERO missing chapterId across all 1,262 Grammar and 1,025 Literature questions', () => {
    expect(grammarQs.length).toBe(1262);
    expect(grammarQs.filter((q) => !q.chapterId).length).toBe(0);
    expect(litQs.length).toBe(1025);
    expect(litQs.filter((q) => !q.chapterId).length).toBe(0);
  });

  it('recovers all reported student-complaint chapters and Prepositions 11–12 applicability', () => {
    const countCh = (arr: Question[], cid: string) => arr.filter((q) => q.chapterId === cid).length;
    expect(countCh(grammarQs, 'grammar-02')).toBe(55); // Pronouns
    expect(countCh(grammarQs, 'grammar-03')).toBe(59); // Adjectives
    expect(countCh(grammarQs, 'grammar-04')).toBe(54); // Adverbs
    expect(countCh(grammarQs, 'grammar-07')).toBe(60); // SVA
    expect(countCh(grammarQs, 'grammar-10')).toBe(55); // Conjunctions
    expect(countCh(grammarQs, 'grammar-11')).toBe(55); // Voice
    expect(countCh(grammarQs, 'grammar-12')).toBe(55); // Narration
    expect(countCh(grammarQs, 'grammar-13')).toBe(55); // Phrases & Clauses
    expect(countCh(grammarQs, 'grammar-14')).toBe(55); // Non-Finite
    expect(countCh(grammarQs, 'grammar-15')).toBe(56); // Transformation
    expect(countCh(grammarQs, 'grammar-16')).toBe(50); // Conditionals & Tags
    expect(countCh(grammarQs, 'grammar-17')).toBe(54); // Punctuation
    expect(countCh(grammarQs, 'grammar-18')).toBe(54); // Error Detection

    const prep = grammarQs.filter((q) => q.topic === 'Prepositions & Fixed Usage');
    expect(prep.length).toBe(115);
    expect(prep.filter((q) => q.levels.includes('11-12')).length).toBe(115);
    expect(prep.filter((q) => q.levels.includes('9-10')).length).toBe(115);
    expect(prep.filter((q) => q.levels.includes('6-8')).length).toBe(115);

    expect(countCh(litQs, 'literature-01')).toBe(50);
    expect(countCh(litQs, 'literature-02')).toBe(50);
    expect(countCh(litQs, 'literature-03')).toBe(50);
    expect(countCh(litQs, 'literature-06')).toBe(50);
    expect(countCh(litQs, 'literature-11')).toBe(50);
  });

  it('aligns every Grammar (01–18) and Literature (01–13) lesson practiceFilter with exact canonical topic strings', () => {
    const gTopics = new Set(grammarQs.map((q) => q.topic));
    const gLessons = (grammarLessonsData as { lessons: Array<{ id: string; practiceFilter?: { topic?: string; topics?: string[]; chapterId?: string } }> }).lessons;
    for (const l of gLessons) {
      const list = l.practiceFilter?.topics?.length
        ? l.practiceFilter.topics
        : l.practiceFilter?.topic
          ? [l.practiceFilter.topic]
          : [];
      expect(list.length, `${l.id} has no canonical topics`).toBeGreaterThan(0);
      for (const t of list) {
        expect(gTopics.has(t), `${l.id} topic mismatch: ${t}`).toBe(true);
      }
      expect(l.practiceFilter?.chapterId).toBe(l.id);
    }

    const lTopics = new Set(litQs.map((q) => q.topic));
    const lLessons = (litLessonsData as { lessons: Array<{ id: string; practiceFilter?: { topic?: string; chapterId?: string } }> }).lessons;
    for (const l of lLessons.filter((x) => /^literature-(0[1-9]|1[0-3])$/.test(x.id))) {
      expect(l.practiceFilter?.topic && lTopics.has(l.practiceFilter.topic), `${l.id} topic mismatch: ${l.practiceFilter?.topic}`).toBe(true);
      expect(l.practiceFilter?.chapterId).toBe(l.id);
    }
  });

  it('delivers 50 distinct questions across Tests 1–5 and remaining 5 on Test 6 for a 55-question pool', () => {
    const pool = Array.from({ length: 55 }, (_, i) => ({ id: `Q-${i + 1}` } as Question));
    expect(fisherYatesShuffle(pool).length).toBe(55);

    const served = new Set<string>();
    for (let t = 1; t <= 5; t++) {
      const res = selectFreshPracticeBatch(pool, 10, served);
      expect(res.exhaustedBefore).toBe(false);
      expect(res.chosen.length).toBe(10);
      for (const q of res.chosen) {
        expect(served.has(q.id)).toBe(false);
        served.add(q.id);
      }
      expect(res.remainingAfter).toBe(55 - t * 10);
    }

    const test6 = selectFreshPracticeBatch(pool, 10, served);
    expect(test6.exhaustedBefore).toBe(false);
    expect(test6.chosen.length).toBe(5);
    expect(test6.remainingAfter).toBe(0);
    for (const q of test6.chosen) {
      expect(served.has(q.id)).toBe(false);
      served.add(q.id);
    }
    expect(served.size).toBe(55);

    const exhausted = selectFreshPracticeBatch(pool, 10, served);
    expect(exhausted.exhaustedBefore).toBe(true);
    expect(exhausted.chosen.length).toBe(0);
  });

  it('fixes sticky toolbar clipping in StudyLessonPage.tsx globally', () => {
    expect(studyLessonSrc).not.toContain('className={`card overflow-hidden ${showSidebar');
    expect(studyLessonSrc).toContain('rounded-t-xl px-4 py-2.5 border-b');
    expect(studyLessonSrc).toContain('flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b pb-4 mb-5 scroll-mt-36');
    expect(studyLessonSrc).toContain('Practise Related MCQs');
  });
});
