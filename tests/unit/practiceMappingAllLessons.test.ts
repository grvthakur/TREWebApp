import { describe, expect, it } from 'vitest';
import {
  buildCanonicalTopicPracticeUrl,
  dedupeQuestionsById,
  matchesPracticeFilter,
  resolveCanonicalPracticeFilter,
} from '../../src/utils/practiceFilter';
import { computeDynamicFacets } from '../../src/pages/TopicPracticePage';
import { buildTopicPracticeUrl, resolveLessonPracticeFilter } from '../../src/pages/StudyLessonPage';
import type { Lesson, Question, QuestionSectionMeta } from '../../src/types';

interface NodeFsLike {
  readFileSync(filePath: string, encoding: 'utf8'): string;
  readdirSync(dirPath: string): string[];
}

interface NodePathLike {
  join(...parts: string[]): string;
}

interface NodeProcessLike {
  cwd(): string;
  getBuiltinModule<T>(id: string): T;
}

function getNodeTools() {
  const proc = (globalThis as unknown as { process: NodeProcessLike }).process;
  const fs = proc.getBuiltinModule<NodeFsLike>('node:fs');
  const path = proc.getBuiltinModule<NodePathLike>('node:path');
  const rootDir = proc.cwd();
  const qDir = path.join(rootDir, 'public', 'data', 'questions');
  const lDir = path.join(rootDir, 'public', 'data', 'lessons');
  return { fs, path, qDir, lDir };
}

function loadAllQuestionsAndMeta(): { allQuestions: Question[]; bySection: Record<string, Question[]>; sectionMeta: QuestionSectionMeta[] } {
  const { fs, path, qDir } = getNodeTools();
  const index = JSON.parse(fs.readFileSync(path.join(qDir, 'index.json'), 'utf8')) as { sections: QuestionSectionMeta[] };
  const allQuestions: Question[] = [];
  const bySection: Record<string, Question[]> = {};

  for (const file of fs.readdirSync(qDir).sort()) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const raw = JSON.parse(fs.readFileSync(path.join(qDir, file), 'utf8'));
    const list: Question[] = Array.isArray(raw) ? raw : (raw.questions ?? []);
    const slug = file.replace('.json', '');
    bySection[slug] = list;
    allQuestions.push(...list);
  }
  return { allQuestions, bySection, sectionMeta: index.sections };
}

function loadAllLessons(): Array<{ moduleSlug: string; lesson: Lesson }> {
  const { fs, path, lDir } = getNodeTools();
  const out: Array<{ moduleSlug: string; lesson: Lesson }> = [];
  for (const file of fs.readdirSync(lDir).sort()) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const moduleSlug = file.replace('.json', '');
    const raw = JSON.parse(fs.readFileSync(path.join(lDir, file), 'utf8'));
    const list: Lesson[] = Array.isArray(raw) ? raw : (raw.lessons ?? []);
    for (const lesson of list) out.push({ moduleSlug, lesson });
  }
  return out;
}

describe('Single-source-of-truth Practise Related MCQs mapping across ALL 271 lessons', () => {
  const { allQuestions, bySection, sectionMeta } = loadAllQuestionsAndMeta();
  const allLessons = loadAllLessons();

  it('never leaks lesson.id into &chapter= URL param when practiceFilter omits explicit chapterId', () => {
    const leaked: string[] = [];
    for (const { moduleSlug, lesson } of allLessons) {
      if (!lesson.practiceFilter?.section) continue;
      const mapping = resolveLessonPracticeFilter(moduleSlug, lesson);
      const url = buildTopicPracticeUrl(moduleSlug, lesson);
      const qs = new URLSearchParams(url.split('?')[1] || '');
      if (!lesson.practiceFilter.chapterId && (mapping.chapterId || qs.has('chapter'))) {
        leaked.push(`${moduleSlug}/${lesson.id} -> chapter=${qs.get('chapter')}`);
      }
    }
    expect(leaked).toEqual([]);
  });

  it('matches exact question IDs between StudyLessonPage button count and TopicPracticePage URL resolution for every lesson', () => {
    const mismatches: string[] = [];
    let checked = 0;

    for (const { moduleSlug, lesson } of allLessons) {
      const filter = resolveCanonicalPracticeFilter(lesson);
      if (!filter || filter.section === 'all') continue;
      checked++;

      const secQuestions = bySection[filter.section] || [];
      const buttonIds = dedupeQuestionsById(
        secQuestions.filter((q) => matchesPracticeFilter(q, filter, { ignoreLevel: true })),
      ).map((q) => q.id);

      const url = buildCanonicalTopicPracticeUrl(moduleSlug, lesson)!;
      const qs = new URLSearchParams(url.split('?')[1] || '');
      const urlTopics = qs.getAll('topic');
      const urlPrefixes = qs.getAll('subtopicPrefix');
      const urlChapter = qs.get('chapter') || 'all';

      const facets = computeDynamicFacets(
        allQuestions,
        sectionMeta,
        'all',
        qs.get('section') || 'all',
        urlTopics.length === 1 ? urlTopics[0] : 'all',
        urlChapter,
        urlTopics.length > 1 ? urlTopics : undefined,
        urlPrefixes.length > 0 ? urlPrefixes : undefined,
      );
      const pageIds = facets.matchingQuestions.map((q) => q.id);

      if (buttonIds.length === 0) {
        mismatches.push(`${moduleSlug}/${lesson.id}: ZERO questions matched`);
      } else if (buttonIds.length !== pageIds.length || buttonIds.some((id, i) => pageIds[i] !== id)) {
        mismatches.push(`${moduleSlug}/${lesson.id}: button=${buttonIds.length} vs page=${pageIds.length}`);
      }
      expect(qs.get('returnTo')).toBe(`/study/${moduleSlug}/${lesson.id}`);
    }

    expect(checked).toBeGreaterThanOrEqual(250);
    expect(mismatches).toEqual([]);
  });

  it('covers all 1,048 unique Math & Reasoning MCQs across math-01..10 with zero overlap and lossless comma topic encoding', () => {
    const expected: Record<string, number> = {
      'math-01': 99,
      'math-02': 120,
      'math-03': 80,
      'math-04': 134,
      'math-05': 53,
      'math-06': 67,
      'math-07': 43,
      'math-08': 103,
      'math-09': 70,
      'math-10': 279,
    };
    const seen = new Set<string>();
    const mathLessons = allLessons.filter((x) => x.moduleSlug === 'mathematics');
    expect(mathLessons.length).toBe(10);

    for (const { moduleSlug, lesson } of mathLessons) {
      const filter = resolveCanonicalPracticeFilter(lesson)!;
      const matched = dedupeQuestionsById(
        (bySection[filter.section] || []).filter((q) => matchesPracticeFilter(q, filter, { ignoreLevel: true })),
      );
      expect(matched.length, lesson.id).toBe(expected[lesson.id]);
      for (const q of matched) {
        expect(seen.has(q.id), `duplicate math id ${q.id} in ${lesson.id}`).toBe(false);
        seen.add(q.id);
      }
      if (lesson.id === 'math-08') {
        const url = buildTopicPracticeUrl(moduleSlug, lesson);
        const qs = new URLSearchParams(url.split('?')[1] || '');
        expect(qs.getAll('topic')).toContain('Speed, Time and Distance');
      }
    }
    expect(seen.size).toBe(1048);
  });

  it('enforces academic relevance for Physics/Chemistry, Biology, Geography/Polity, and grammar-01', () => {
    const byId = new Map(allLessons.map((x) => [x.lesson.id, x.lesson]));
    const gs = bySection['general-studies'] || [];

    const phyChem = byId.get('gs-science-phy-chem')!;
    const phyChemMatched = gs.filter((q) => matchesPracticeFilter(q, resolveCanonicalPracticeFilter(phyChem)!, { ignoreLevel: true }));
    expect(phyChemMatched.length).toBeGreaterThan(0);
    expect(phyChemMatched.every((q) => /^physics|^chemistry/i.test(q.subtopic || ''))).toBe(true);

    const bio = byId.get('gs-science-bio')!;
    const bioMatched = gs.filter((q) => matchesPracticeFilter(q, resolveCanonicalPracticeFilter(bio)!, { ignoreLevel: true }));
    expect(bioMatched.length).toBeGreaterThan(0);
    expect(bioMatched.every((q) => /^biology/i.test(q.subtopic || ''))).toBe(true);

    const geoPol = byId.get('gs-geography-polity')!;
    const geoPolMatched = gs.filter((q) => matchesPracticeFilter(q, resolveCanonicalPracticeFilter(geoPol)!, { ignoreLevel: true }));
    expect(geoPolMatched.length).toBe(300);

    const g01 = byId.get('grammar-01')!;
    const g01Matched = (bySection['grammar'] || []).filter((q) => matchesPracticeFilter(q, resolveCanonicalPracticeFilter(g01)!, { ignoreLevel: true }));
    expect(g01Matched.length).toBe(178);
  });
});
