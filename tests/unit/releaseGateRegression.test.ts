import { describe, expect, it } from 'vitest';
import mockExamSrc from '../../src/pages/MockExamPage.tsx?raw';
import practicePageSrc from '../../src/pages/PracticePage.tsx?raw';
import revisionPageSrc from '../../src/pages/RevisionBookmarksPage.tsx?raw';
import mathPageSrc from '../../src/pages/MathematicsPage.tsx?raw';
import topicPracticeSrc from '../../src/pages/TopicPracticePage.tsx?raw';
import appLayoutSrc from '../../src/layouts/AppLayout.tsx?raw';
import mathLessonsData from '../../public/data/lessons/mathematics.json';
import gsData from '../../public/data/questions/general-studies.json';
import matrixData from '../../public/data/textbook-chapter-matrix.json';
import qualifyingData from '../../public/data/questions/qualifying.json';

describe('Release 1 Gate Regressions', () => {
  it('renders N/A instead of 0/0 FAIL when a paper has no Part-I qualifying section', () => {
    expect(mockExamSrc).toContain("result.qualifyingTotal === 0 ? 'N/A'");
    expect(mockExamSrc).toMatch(/sw\.total\s*===\s*0\s*\?\s*'N\/A'/);
  });

  it('exposes all 90 daily quizzes without truncating to 18', () => {
    expect(practicePageSrc).not.toContain('dailyQuizzes.slice(0, 18)');
    expect(practicePageSrc).not.toContain('First 18 of 90');
    expect(practicePageSrc).toContain('dailyQuizzes.map(');
    expect(practicePageSrc).not.toContain('all.slice(0, 30)');
  });

  it('removes 50-item Mistake Notebook cap and provides Retry All Mistakes + consolidated tabs', () => {
    expect(revisionPageSrc).not.toContain('visibleMistakes.slice(0, 50)');
    expect(revisionPageSrc).toContain('retryMistakes=1');
    expect(revisionPageSrc).toContain('retryIds=');
    expect(revisionPageSrc).toContain('Scheduled Revision');
    expect(topicPracticeSrc).toContain('retryMistakesParam');
    expect(topicPracticeSrc).toContain('retryIdsParam');
  });

  it('isolates Mathematics Practice Now to mathOnly=1 and wires math-01..math-05 to individual math topics', () => {
    expect(mathPageSrc).toContain('mathOnly=1');
    expect(topicPracticeSrc).toContain('mathOnlyParam');

    const math = mathLessonsData as unknown as {
      lessons: Array<{ id: string; practiceFilter?: { section: string; topic?: string; topics?: string[] } }>;
    };
    const gs = gsData as unknown as { questions?: Array<{ topic?: string }> } | Array<{ topic?: string }>;
    const gsQs = Array.isArray(gs) ? gs : gs.questions ?? [];

    expect(math.lessons.length).toBe(10);
    for (const lesson of math.lessons) {
      expect(lesson.practiceFilter?.section).toBe('general-studies');
      const topicList = lesson.practiceFilter?.topics?.length
        ? lesson.practiceFilter.topics
        : lesson.practiceFilter?.topic
          ? [lesson.practiceFilter.topic]
          : [];
      expect(topicList.length, `${lesson.id} has no topics`).toBeGreaterThan(0);
      for (const t of topicList) {
        expect(t).not.toBe('Elementary Math');
        expect(t).not.toBe('Math & Reasoning');
      }
      const matched = gsQs.filter((q) => q.topic && topicList.includes(q.topic));
      expect(matched.length, `${lesson.id} matched 0 GS Qs`).toBeGreaterThan(0);
    }
  });

  it('consolidates overlapping sidebar entries cleanly', () => {
    expect(appLayoutSrc).toContain("label: 'Textbook Library'");
    expect(appLayoutSrc).toContain("label: 'Practice Centre'");
    expect(appLayoutSrc).toContain("label: 'Revision Centre'");
    expect(appLayoutSrc).toContain("label: 'Bihar Special'");
    expect(appLayoutSrc).toContain("label: 'Monthly Current Affairs'");
    expect(appLayoutSrc).not.toContain("label: 'Focus Timer'");
    expect(appLayoutSrc).not.toContain("label: 'Bookmarks & Notes'");
    expect(appLayoutSrc).not.toContain("label: 'Textbooks & Refs'");
  });

  it('tracks all 21 Rainbow II chapters at >= 50 MCQs in textbook-chapter-matrix.json', () => {
    const matrix = matrixData as unknown as {
      realChapterCount: number;
      chapters: Array<{ textbook: string; chapterId: string; existingMcqCount: number; isSeriesOverview?: boolean }>;
    };
    const r2 = matrix.chapters.filter((c) => !c.isSeriesOverview && c.textbook === 'Rainbow II');
    expect(r2.length).toBe(21);
    expect(matrix.realChapterCount).toBe(187);
    for (const ch of r2) {
      expect(ch.existingMcqCount, `${ch.chapterId} has < 50 MCQs`).toBeGreaterThanOrEqual(50);
    }
  });

  it('keeps qualifying.json answer-key distribution balanced (no option > 30%)', () => {
    const qdata = qualifyingData as unknown as { questions?: Array<{ answer?: string }> } | Array<{ answer?: string }>;
    const qs = Array.isArray(qdata) ? qdata : qdata.questions ?? [];
    const counts: Record<string, number> = {};
    for (const q of qs) {
      if (q.answer) counts[q.answer] = (counts[q.answer] || 0) + 1;
    }
    const total = qs.length;
    expect(total).toBeGreaterThan(0);
    for (const opt of ['A', 'B', 'C', 'D']) {
      const share = (counts[opt] || 0) / total;
      expect(share, `Option ${opt} share ${share.toFixed(3)} exceeds 30%`).toBeLessThanOrEqual(0.3);
    }
  });
});
