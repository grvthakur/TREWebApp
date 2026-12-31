import { afterEach, describe, expect, it, vi } from 'vitest';
import { contentService } from '../../src/services/contentService';
import type { Lesson, PYQItem, Question } from '../../src/types';

interface NodeFsLike {
  readFileSync(filePath: string, encoding: 'utf8'): string;
  readdirSync(dirPath: string): string[];
}

interface NodePathLike {
  dirname(filePath: string): string;
  join(...parts: string[]): string;
  resolve(...parts: string[]): string;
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
  const dataDir = path.join(rootDir, 'public', 'data');
  return { fs, path, rootDir, dataDir };
}

describe('M1 Academic Content Schema, Service & Cache Verification', () => {
  afterEach(() => {
    contentService.clearCache();
    vi.restoreAllMocks();
  });

  it('supports additive optional fields on Question, Lesson, and PYQItem while keeping legacy payloads valid', () => {
    const legacyQuestion: Question = {
      id: 'V4-GRM-0001',
      section: 'grammar',
      sectionLabel: 'English Grammar',
      subtopic: 'Tenses',
      levels: ['6-8', '9-10', '11-12'],
      difficulty: 'Moderate',
      stem: 'She ___ to school every day.',
      options: { A: 'go', B: 'goes', C: 'going', D: 'gone', E: 'Not Attempted' },
      answer: 'B',
      explanation: '',
    };

    const enrichedQuestion: Question = {
      ...legacyQuestion,
      subject: 'English Grammar',
      topic: 'Tenses & Conditionals',
      chapterId: 'grammar-06',
      chapterTitle: 'Chapter 6: Tenses, Aspects & Sequence of Tenses',
      sourceRef: 'Wren & Martin Ch. 25; NCERT Class 8',
      solutionSteps: ['Identify habitual action', 'Apply 3rd-person singular -es rule'],
      verificationStatus: 'academic-verified',
      lastVerified: '2026-12-29',
    };

    const enrichedLesson: Lesson = {
      id: 'grammar-06',
      title: 'Chapter 6: Tenses, Aspects & Sequence of Tenses',
      module: 'grammar',
      levels: ['6-8', '9-10', '11-12'],
      readingMinutes: 12,
      blocks: [{ type: 'h2', text: 'Learn' }],
      subject: 'English Grammar',
      topic: 'Tenses & Conditionals',
      chapterNumber: 6,
      learnMasterRevise: true,
      sourceRefs: ['NCERT Class 6–12'],
      practiceFilter: { section: 'grammar', topic: 'Tenses & Conditionals' },
      pyqTopics: ['Tenses'],
      lastVerified: '2026-12-29',
    };

    const pyqItem: PYQItem = {
      id: 'PYQ-2023-11-12-001',
      cycle: 'TRE-2 (2023)',
      year: 2023,
      examDate: '2023-12-15',
      level: 'Classes 11-12',
      levelCode: '11-12',
      part: 'Part-III',
      qno: '1',
      stem: 'Sample official PYQ stem',
      options: { A: 'opt1', B: 'opt2', C: 'opt3', D: 'opt4', E: 'Not Attempted' },
      answer: 'A',
      topic: 'Grammar',
      source: 'Official Paper',
      keyStatus: 'Official Final Answer Key',
      verification: 'Verified Official',
      section: 'grammar',
      subtopic: 'Tenses',
      officialPaperId: 'TRE2-1112-2023',
      isPlaceholder: false,
    };

    expect(enrichedQuestion.verificationStatus).toBe('academic-verified');
    expect(enrichedLesson.learnMasterRevise).toBe(true);
    expect(pyqItem.officialPaperId).toBe('TRE2-1112-2023');
  });

  it('contentService.getQuestionsBySections deduplicates slugs and flattens loaded sections', async () => {
    const sampleA: Question = {
      id: 'Q-A',
      section: 'grammar',
      sectionLabel: 'English Grammar',
      subtopic: 'Tenses',
      levels: ['6-8'],
      difficulty: 'Moderate',
      stem: 'Question A',
      options: { A: '1', B: '2', C: '3', D: '4', E: 'Not Attempted' },
      answer: 'A',
      explanation: 'Rule A explanation.',
    };
    const sampleB: Question = {
      ...sampleA,
      id: 'Q-B',
      section: 'qualifying',
      sectionLabel: 'Qualifying Language',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const payload = url.includes('grammar.json') ? [sampleA] : [sampleB];
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    contentService.clearCache();

    const combined = await contentService.getQuestionsBySections(['grammar', 'grammar', 'qualifying']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(combined.map((q) => q.id)).toEqual(['Q-A', 'Q-B']);
  });

  it('public/sw.js uses build-stamped cache versioning and network-first with cache fallback for shell, build-info, and /data/*.json datasets', () => {
    const { fs, path, rootDir } = getNodeTools();
    const swText = fs.readFileSync(path.join(rootDir, 'public', 'sw.js'), 'utf8');
    expect(swText).toMatch(/const CACHE = 'tre-academy-[a-zA-Z0-9_-]+'/);
    expect(swText).toContain('isNetworkFirstRequest');
    expect(swText).toContain("p.endsWith('/index.html')");
    expect(swText).toContain("p.endsWith('/build-info.json')");
    expect(swText).toMatch(/p\.includes\('\/data\/'\)\s*&&\s*p\.endsWith\('\.json'\)/);
    expect(swText).toMatch(
      /if\s*\(isNetworkFirstRequest\(url\)\s*\|\|\s*e\.request\.mode === 'navigate'\)\s*\{[\s\S]*fetch\(e\.request,\s*\{\s*cache:\s*'no-cache'\s*\}\)[\s\S]*\.catch\(\(\)\s*=>\s*caches\.match\(e\.request\)/,
    );
  });

  it('questions/index.json contains exact totals and untruncated sorted topics for every section', () => {
    const { fs, path, dataDir } = getNodeTools();
    const qDir = path.join(dataDir, 'questions');
    const qIndex = JSON.parse(fs.readFileSync(path.join(qDir, 'index.json'), 'utf8')) as {
      total: number;
      sections: { slug: string; count: number; topics: string[] }[];
    };

    const files = fs.readdirSync(qDir).filter((f) => f.endsWith('.json') && f !== 'index.json');
    expect(qIndex.sections.length).toBe(files.length);

    let computedTotal = 0;
    for (const sec of qIndex.sections) {
      const items = JSON.parse(fs.readFileSync(path.join(qDir, `${sec.slug}.json`), 'utf8')) as Question[];
      computedTotal += items.length;
      expect(sec.count).toBe(items.length);

      const expectedTopics = Array.from(
        new Set(items.map((q) => String(q.topic || q.subtopic || '').trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b));
      expect(sec.topics).toEqual(expectedTopics);
    }
    expect(qIndex.total).toBe(computedTotal);
  });

  it('has zero Devanagari PDF artifacts across lessons, vocabulary.json, and search-index.json', () => {
    const { fs, path, dataDir } = getNodeTools();
    const artifactRe =
      /([\u0901-\u0903\u093a-\u094f\u0962-\u0963])\1+|([\u0915-\u0939\u0958-\u095f])\s+([\u093e-\u094d\u0901-\u0903])|\u094d\s+[\u0900-\u097f]/;

    const lessonsDir = path.join(dataDir, 'lessons');
    for (const fname of fs.readdirSync(lessonsDir).filter((f) => f.endsWith('.json'))) {
      const text = fs.readFileSync(path.join(lessonsDir, fname), 'utf8');
      expect(artifactRe.test(text), `Devanagari artifact in lessons/${fname}`).toBe(false);
    }

    const vocabText = fs.readFileSync(path.join(dataDir, 'vocabulary.json'), 'utf8');
    expect(artifactRe.test(vocabText), 'Devanagari artifact in vocabulary.json').toBe(false);

    const searchText = fs.readFileSync(path.join(dataDir, 'search-index.json'), 'utf8');
    expect(artifactRe.test(searchText), 'Devanagari artifact in search-index.json').toBe(false);
  });
});
