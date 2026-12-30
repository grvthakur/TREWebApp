import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptRecord, LessonModuleData, MockScoreBreakdown, PYQItem, Question, QuestionSectionMeta } from '../../src/types';

interface NodeFsLike {
  readFileSync(filePath: string, encoding: 'utf8'): string;
}

interface NodePathLike {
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
  return { fs, path, rootDir };
}

// In-memory mock state for Dexie db & contentService & html2canvas
const mockAttempts: AttemptRecord[] = [];
const mockBookmarks = new Map<string, { id: string; type: string; title: string; route: string; createdAt: number }>();

const mockPdfSaves: string[] = [];
const mockCapturedHtml: string[] = [];

vi.mock('jspdf', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf')>();
  class PatchedJsPDF extends actual.jsPDF {
    constructor(...args: ConstructorParameters<typeof actual.jsPDF>) {
      super(...args);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (this as any).save = (filename?: string) => {
        mockPdfSaves.push(filename || 'unnamed');
        return this;
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (this as any).addImage = () => this;
    }
  }
  return { ...actual, jsPDF: PatchedJsPDF };
});

const mockHtml2Canvas = vi.fn(async (el: HTMLElement) => {
  mockCapturedHtml.push(el.innerHTML);
  const c = document.createElement('canvas');
  c.width = 794;
  c.height = 1122;
  return c;
});

vi.mock('html2canvas', () => ({
  default: (el: HTMLElement, opts?: unknown) => mockHtml2Canvas(el),
}));

vi.mock('../../src/storage/db', () => ({
  getActiveDbUserId: () => 'test-user',
  db: {
    attempts: {
      toArray: vi.fn(async () => [...mockAttempts]),
      add: vi.fn(async (rec: AttemptRecord) => {
        const nextId = mockAttempts.length + 1;
        mockAttempts.push({ ...rec, id: nextId });
        return nextId;
      }),
    },
    bookmarks: {
      where: () => ({
        equals: (typeVal: string) => ({
          toArray: vi.fn(async () => Array.from(mockBookmarks.values()).filter((b) => b.type === typeVal)),
        }),
      }),
      get: vi.fn(async (id: string) => mockBookmarks.get(id)),
      put: vi.fn(async (rec: { id: string; type: string; title: string; route: string; createdAt: number }) => {
        mockBookmarks.set(rec.id, rec);
        return rec.id;
      }),
      delete: vi.fn(async (id: string) => {
        mockBookmarks.delete(id);
      }),
    },
    completed: {
      where: () => ({
        equals: () => ({
          toArray: vi.fn(async () => []),
        }),
      }),
    },
    notes: {
      get: vi.fn(async () => undefined),
    },
  },
}));

const SAMPLE_SECTIONS: QuestionSectionMeta[] = [
  { slug: 'grammar', label: 'English Grammar', count: 4, levels: ['6-8', '9-10', '11-12'], topics: ['Tenses & Conditionals', 'Prepositions'], sizeKB: 1 },
  { slug: 'literature', label: 'English Literature', count: 2, levels: ['9-10', '11-12'], topics: ['Author & Work'], sizeKB: 1 },
];

const SAMPLE_QUESTIONS: Question[] = [
  {
    id: 'Q-GRM-1',
    section: 'grammar',
    sectionLabel: 'English Grammar',
    subtopic: 'Tenses & Conditionals',
    topic: 'Tenses & Conditionals',
    chapterId: 'grammar-06',
    chapterTitle: 'Chapter 6: Tenses & Conditionals',
    levels: ['6-8', '9-10', '11-12'],
    difficulty: 'Medium',
    stem: 'By next June, she ___ here for five years.',
    options: { A: 'will work', B: 'will have been working', C: 'has worked', D: 'worked', E: 'Not Attempted' },
    answer: 'B',
    explanation: 'Future perfect continuous expresses duration continuing up to a future point.',
    solutionSteps: ['Identify future time marker "By next June".', 'Identify duration "for five years".', 'Select future perfect continuous: "will have been working".'],
    sourceRef: 'NCERT Class 9 Grammar Reference',
  },
  {
    id: 'Q-GRM-2',
    section: 'grammar',
    sectionLabel: 'English Grammar',
    subtopic: 'Tenses & Conditionals',
    topic: 'Tenses & Conditionals',
    chapterId: 'grammar-06',
    chapterTitle: 'Chapter 6: Tenses & Conditionals',
    levels: ['9-10', '11-12'],
    difficulty: 'Medium',
    stem: 'Had he studied harder, he ___ the exam.',
    options: { A: 'would pass', B: 'passed', C: 'would have passed', D: 'will pass', E: 'Not Attempted' },
    answer: 'C',
    explanation: 'Third conditional uses had + V3 with would have + V3.',
    sourceRef: 'BPSC TRE Pattern Ref',
  },
  {
    id: 'Q-GRM-3',
    section: 'grammar',
    sectionLabel: 'English Grammar',
    subtopic: 'Prepositions',
    topic: 'Prepositions',
    chapterId: 'grammar-09',
    chapterTitle: 'Chapter 9: Prepositions',
    levels: ['6-8'],
    difficulty: 'Easy',
    stem: 'He is proficient ___ English.',
    options: { A: 'at', B: 'in', C: 'on', D: 'with', E: 'Not Attempted' },
    answer: 'B',
    explanation: 'Proficient takes the fixed preposition "in".',
  },
  {
    id: 'Q-GRM-4',
    section: 'grammar',
    sectionLabel: 'English Grammar',
    subtopic: 'Prepositions',
    topic: 'Prepositions',
    chapterId: 'grammar-09',
    chapterTitle: 'Chapter 9: Prepositions',
    levels: ['11-12'],
    difficulty: 'Hard',
    stem: 'The treaty was signed ___ two nations.',
    options: { A: 'among', B: 'between', C: 'beside', D: 'into', E: 'Not Attempted' },
    answer: 'B',
    explanation: '"Between" is used for two distinct entities.',
  },
  {
    id: 'Q-LIT-1',
    section: 'literature',
    sectionLabel: 'English Literature',
    subtopic: 'Author & Work',
    topic: 'Author & Work',
    levels: ['9-10', '11-12'],
    difficulty: 'Medium',
    stem: 'Who wrote "The Waste Land"?',
    options: { A: 'W.B. Yeats', B: 'T.S. Eliot', C: 'Ezra Pound', D: 'W.H. Auden', E: 'Not Attempted' },
    answer: 'B',
    explanation: 'T.S. Eliot published The Waste Land in 1922.',
  },
  {
    id: 'Q-LIT-2',
    section: 'literature',
    sectionLabel: 'English Literature',
    subtopic: 'Author & Work',
    topic: 'Author & Work',
    levels: ['11-12'],
    difficulty: 'Hard',
    stem: 'In which year was "Lyrical Ballads" first published?',
    options: { A: '1789', B: '1798', C: '1802', D: '1815', E: 'Not Attempted' },
    answer: 'B',
    explanation: 'Wordsworth and Coleridge published Lyrical Ballads in 1798.',
  },
];

const SAMPLE_PYQS: PYQItem[] = [
  {
    id: 'PYQ-EMPTY',
    cycle: 'TRE-1 (26/2023)',
    year: 2023,
    examDate: 'Aug 2023',
    level: 'Classes 9-10',
    levelCode: '9-10',
    part: 'Part-III',
    qno: '1',
    stem: '',
    options: { A: '', B: '', C: '', D: '', E: '' },
    answer: '',
    topic: 'Grammar — Rules & Usage',
    source: 'Official',
    keyStatus: 'Official',
    verification: 'VERIFIED',
  },
  {
    id: 'PYQ-PLACEHOLDER',
    cycle: 'TRE-2 (2023)',
    year: 2023,
    examDate: '15.12.2023',
    level: 'Classes 11-12 (PGT)',
    levelCode: '11-12',
    part: 'Part-III',
    qno: '2',
    stem: 'Placeholder question stem',
    options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' },
    answer: 'A',
    topic: 'Grammar & Usage',
    source: 'Official',
    keyStatus: 'Official',
    verification: 'VERIFIED',
    isPlaceholder: true,
  },
  {
    id: 'PYQ-INSTR',
    cycle: 'TRE-2 (2023)',
    year: 2023,
    examDate: '15.12.2023',
    level: 'Classes 11-12 (PGT)',
    levelCode: '11-12',
    part: 'Part-I',
    qno: '8',
    stem: 'Each question comprises of five responses—',
    options: { A: ',', B: ',', C: ',', D: 'and', E: '.' },
    answer: 'D',
    topic: 'Literature / General English',
    source: 'Official',
    keyStatus: 'Official',
    verification: 'VERIFIED',
  },
  {
    id: 'PYQ-VALID-GRM-910',
    cycle: 'TRE-1 (26/2023)',
    year: 2023,
    examDate: 'Aug 2023',
    level: 'Classes 9-10',
    levelCode: '9-10',
    part: 'Part-III (English)',
    qno: '52',
    stem: 'Choose the correct tense sequence in conditional clauses.',
    options: { A: 'had + V3', B: 'will + V1', C: 'have + V3', D: 'More than one', E: 'None' },
    answer: 'A',
    topic: 'Grammar — Rules & Usage',
    subtopic: 'Tenses & Conditionals',
    source: 'Official BPSC TRE-1 Key',
    keyStatus: 'Final Official Key',
    verification: 'VERIFIED — OFFICIAL PYQ',
    relatedPracticeSection: 'grammar',
  },
  {
    id: 'PYQ-VALID-GRM',
    cycle: 'TRE-2 (2023)',
    year: 2023,
    examDate: '15.12.2023',
    level: 'Classes 11-12 (PGT)',
    levelCode: '11-12',
    part: 'Part-III (English)',
    qno: '95',
    stem: 'Identify the correct tense sequence in conditional sentences.',
    options: { A: 'had + V3', B: 'will + V1', C: 'have + V3', D: 'More than one', E: 'None' },
    answer: 'A',
    topic: 'Grammar & Usage',
    subtopic: 'Tenses & Conditionals',
    source: 'Official BPSC TRE-2 Key',
    keyStatus: 'Final Official Key',
    verification: 'VERIFIED — OFFICIAL PYQ',
    relatedPracticeSection: 'grammar',
  },
];

vi.mock('../../src/services/contentService', () => ({
  contentService: {
    getQuestionIndex: vi.fn(async () => ({ total: SAMPLE_QUESTIONS.length, sections: SAMPLE_SECTIONS })),
    getQuestionSection: vi.fn(async (slug: string) => SAMPLE_QUESTIONS.filter((q) => q.section === slug)),
    getQuestionsBySections: vi.fn(async (slugs: string[]) => SAMPLE_QUESTIONS.filter((q) => slugs.includes(q.section))),
    getPYQs: vi.fn(async () => ({ total: SAMPLE_PYQS.length, items: SAMPLE_PYQS, missingRegister: [] })),
  },
}));

import {
  TopicPracticePage,
  applyAttemptStatusFilter,
  computeDynamicFacets,
  computeSessionMetrics,
  formatMMSS,
  getReportedQuestionsStorageKey,
  isValidReturnTo,
  matchRelatedPYQs,
  reduceLatestAttempts,
  resolveLessonReturnRoute,
  sliceSessionQuestions,
} from '../../src/pages/TopicPracticePage';
import { buildTopicPracticeUrl, resolveLessonPracticeFilter } from '../../src/pages/StudyLessonPage';
import {
  buildLessonHtmlChunks,
  buildQuestionsHtmlChunks,
  buildQuestionsPdf,
  downloadMockResultPdf,
  downloadQuestionsPdf,
} from '../../src/services/pdfService';

describe('Topic-Wise Practice Infrastructure & PDF Fixes (R3 / M2)', () => {
  beforeEach(() => {
    mockAttempts.length = 0;
    mockBookmarks.clear();
    mockHtml2Canvas.mockClear();
    mockPdfSaves.length = 0;
    mockCapturedHtml.length = 0;
    sessionStorage.clear();
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => ({ fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }) as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
      () => 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
    );
  });

  it('reduces append-only db.attempts to latest attempt per questionId and clears corrected mistakes', () => {
    const attempts: AttemptRecord[] = [
      { id: 1, questionId: 'Q-GRM-1', section: 'grammar', subtopic: 'Tenses', selected: 'A', correct: 'B', isCorrect: false, timestamp: 1000, source: 'practice' },
      { id: 2, questionId: 'Q-GRM-1', section: 'grammar', subtopic: 'Tenses', selected: 'B', correct: 'B', isCorrect: true, timestamp: 2000, source: 'practice' },
      { id: 3, questionId: 'Q-GRM-2', section: 'grammar', subtopic: 'Tenses', selected: 'C', correct: 'C', isCorrect: true, timestamp: 1000, source: 'practice' },
      { id: 4, questionId: 'Q-GRM-2', section: 'grammar', subtopic: 'Tenses', selected: 'A', correct: 'C', isCorrect: false, timestamp: 3000, source: 'practice' },
      // Equal timestamp tie-breaker by id
      { id: 5, questionId: 'Q-GRM-3', section: 'grammar', subtopic: 'Prepositions', selected: 'A', correct: 'B', isCorrect: false, timestamp: 5000, source: 'practice' },
      { id: 6, questionId: 'Q-GRM-3', section: 'grammar', subtopic: 'Prepositions', selected: 'B', correct: 'B', isCorrect: true, timestamp: 5000, source: 'practice' },
    ];

    const latest = reduceLatestAttempts(attempts);
    expect(latest.get('Q-GRM-1')?.isCorrect).toBe(true);
    expect(latest.get('Q-GRM-2')?.isCorrect).toBe(false);
    expect(latest.get('Q-GRM-3')?.isCorrect).toBe(true);

    const pool = SAMPLE_QUESTIONS.slice(0, 4); // Q-GRM-1..4
    const unattempted = applyAttemptStatusFilter(pool, 'unattempted', latest);
    const incorrect = applyAttemptStatusFilter(pool, 'incorrect', latest);

    expect(unattempted.map((q) => q.id)).toEqual(['Q-GRM-4']);
    expect(incorrect.map((q) => q.id)).toEqual(['Q-GRM-2']);
  });

  it('performs per-question level filtering, cascading Subject/Topic/Chapter counts, and 10/25/50/100/all capping', () => {
    // Classes 6-8 only: Q-GRM-1 and Q-GRM-3 match (0 literature questions include 6-8)
    const facets68 = computeDynamicFacets(SAMPLE_QUESTIONS, SAMPLE_SECTIONS, '6-8', 'all', 'all', 'all');
    expect(facets68.sections).toEqual([{ value: 'grammar', label: 'English Grammar', count: 2 }]);
    expect(facets68.topics).toEqual([
      { value: 'Prepositions', label: 'Prepositions', count: 1 },
      { value: 'Tenses & Conditionals', label: 'Tenses & Conditionals', count: 1 },
    ]);
    expect(facets68.matchingQuestions).toHaveLength(2);

    // Classes 11-12 grammar: Q-GRM-1, Q-GRM-2, Q-GRM-4
    const facets1112 = computeDynamicFacets(SAMPLE_QUESTIONS, SAMPLE_SECTIONS, '11-12', 'grammar', 'Tenses & Conditionals', 'grammar-06');
    expect(facets1112.chapters).toEqual([{ value: 'grammar-06', label: 'Chapter 6: Tenses & Conditionals', count: 2 }]);
    expect(facets1112.matchingQuestions.map((q) => q.id)).toEqual(['Q-GRM-1', 'Q-GRM-2']);

    // Capping without duplicating/padding
    const tenQs = Array.from({ length: 42 }, (_, i) => ({ ...SAMPLE_QUESTIONS[0], id: `Q-${i}` }));
    expect(sliceSessionQuestions(tenQs, 10)).toHaveLength(10);
    expect(sliceSessionQuestions(tenQs, 25)).toHaveLength(25);
    expect(sliceSessionQuestions(tenQs, 50)).toHaveLength(42);
    expect(sliceSessionQuestions(tenQs, 100)).toHaveLength(42);
    expect(sliceSessionQuestions(tenQs, 'all')).toHaveLength(42);
  });

  it('deterministically maps all 58 existing lessons across all 15 modules to /topic-practice and validates returnTo', () => {
    const { fs, path, rootDir } = getNodeTools();
    const lessonsDir = path.resolve(rootDir, 'public/data/lessons');
    const manifest = JSON.parse(fs.readFileSync(path.join(lessonsDir, 'index.json'), 'utf8')) as Array<{ slug: string }>;
    let totalLessons = 0;

    for (const m of manifest) {
      const modData = JSON.parse(fs.readFileSync(path.join(lessonsDir, `${m.slug}.json`), 'utf8')) as LessonModuleData;
      for (const lesson of modData.lessons) {
        totalLessons += 1;
        const mapping = resolveLessonPracticeFilter(m.slug, lesson);
        expect(mapping.section).toBeTruthy();
        const url = buildTopicPracticeUrl(m.slug, lesson);
        expect(url.startsWith('/topic-practice?')).toBe(true);
        const params = new URLSearchParams(url.split('?')[1]);
        expect(params.get('module')).toBe(m.slug);
        expect(params.get('lesson')).toBe(lesson.id);
        expect(params.get('section')).toBe(mapping.section);
        expect(params.get('level')).toBe('all');
        expect(params.get('autostart')).toBe('1');
        expect(params.get('returnTo')).toBe(`/study/${m.slug}/${lesson.id}`);
        expect(isValidReturnTo(params.get('returnTo'))).toBe(true);
      }
    }
    expect(totalLessons).toBeGreaterThanOrEqual(63);

    // Explicit level override & lesson.practiceFilter override
    const customUrl = buildTopicPracticeUrl('mathematics', {
      id: 'math-01',
      title: 'Percentages & Profit Loss',
      module: 'mathematics',
      levels: ['6-8', '9-10'],
      practiceFilter: { section: 'mathematics', topic: 'Percentages', chapterId: 'math-01' },
    }, '9-10');
    expect(customUrl).toContain('section=mathematics');
    expect(customUrl).toContain('topic=Percentages');
    expect(customUrl).toContain('level=9-10');
    expect(customUrl).toContain('autostart=1');

    // Reject unsafe returnTo routes
    expect(isValidReturnTo('/study/grammar/grammar-06')).toBe(true);
    expect(isValidReturnTo('https://evil.com/phish')).toBe(false);
    expect(isValidReturnTo('//evil.com')).toBe(false);
    expect(isValidReturnTo('javascript:alert(1)')).toBe(false);
    expect(isValidReturnTo('/admin')).toBe(false);
    expect(resolveLessonReturnRoute('https://evil.com', 'grammar-06', null)).toBeNull();
  });

  it('ignores placeholder/empty/instruction PYQs and surfaces valid matching official PYQs', () => {
    const matched = matchRelatedPYQs(SAMPLE_PYQS, {
      level: '11-12',
      section: 'grammar',
      topic: 'Tenses & Conditionals',
    });
    expect(matched.map((p) => p.id)).toEqual(['PYQ-VALID-GRM']);
  });

  it('renders TopicPracticePage UI, updates Incorrect/Unattempted live after re-answering correctly, and enforces safe returnTo', async () => {
    // Seed Q-GRM-1 as previously incorrect
    mockAttempts.push({
      id: 1,
      questionId: 'Q-GRM-1',
      section: 'grammar',
      subtopic: 'Tenses & Conditionals',
      selected: 'A',
      correct: 'B',
      isCorrect: false,
      timestamp: 1000,
      source: 'practice',
    });

    render(
      <MemoryRouter initialEntries={['/topic-practice?level=9-10&section=grammar&topic=Tenses%20%26%20Conditionals&chapter=grammar-06&returnTo=%2Fstudy%2Fgrammar%2Fgrammar-06']}>
        <Routes>
          <Route path="/topic-practice" element={<TopicPracticePage />} />
          <Route path="/study/:moduleSlug/:lessonId" element={<div>Lesson Target</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Available: 2')).toBeInTheDocument();
    });

    // Safe return link rendered
    const backLink = screen.getByRole('link', { name: /Back to Lesson/i });
    expect(backLink).toHaveAttribute('href', '/study/grammar/grammar-06');

    expect(screen.getByText('Unattempted: 1')).toBeInTheDocument();
    expect(screen.getByText('Incorrect: 1')).toBeInTheDocument();

    // Expand Related Official PYQ key
    expect(screen.getByText(/Related Official BPSC PYQs \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Show Official Key/i }));
    expect(screen.getByText(/Official Key: \(A\)/i)).toBeInTheDocument();

    // Switch to Incorrect / Mistakes Only and start session
    fireEvent.change(screen.getByLabelText('Attempt Status'), { target: { value: 'incorrect' } });
    fireEvent.click(screen.getByRole('button', { name: /Start Practice \(1 Qs\)/i }));

    // Switch to Single Q mode to verify single-card source badge & Step-by-Step layout
    fireEvent.click(screen.getByRole('button', { name: 'Single Q' }));
    // Answer Q-GRM-1 correctly ('B')
    expect(screen.getByText(/By next June, she ___ here for five years\./)).toBeInTheDocument();
    expect(screen.getByText('Source: NCERT Class 9 Grammar Reference')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /\(B\) will have been working/i }));
    });

    expect(screen.getByText(/Step-by-Step Solution/i)).toBeInTheDocument();
    expect(screen.getByText(/Identify future time marker/i)).toBeInTheDocument();

    // Exit session -> Incorrect count cleared to 0!
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Exit/i }));
    });

    await waitFor(() => {
      expect(screen.getByText('Incorrect: 0')).toBeInTheDocument();
      expect(screen.getByText('Unattempted: 1')).toBeInTheDocument();
    });

    // Confirm no per-question timing fields were logged
    for (const rec of mockAttempts) {
      expect(Object.keys(rec)).not.toContain('timeSpent');
      expect(Object.keys(rec)).not.toContain('latency');
      expect(Object.keys(rec)).not.toContain('durationMs');
    }
  });

  it('rejects unsafe external returnTo in TopicPracticePage UI', async () => {
    render(
      <MemoryRouter initialEntries={['/topic-practice?section=grammar&returnTo=https%3A%2F%2Fevil.com%2Fphish']}>
        <Routes>
          <Route path="/topic-practice" element={<TopicPracticePage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Topic-Wise Question Practice/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: /Back to Lesson/i })).toBeNull();
  });

  it('exports >60 Devanagari questions without slicing, renders solutionSteps & sourceRef, chunks long lessons, and handles Devanagari mock PDFs', async () => {
    // 1. 120 questions with Hindi text, solutionSteps, and sourceRef
    const bigHindiSet: Question[] = Array.from({ length: 120 }, (_, i) => ({
      ...SAMPLE_QUESTIONS[0],
      id: `HI-${i + 1}`,
      mockNo: i + 1,
      stem: `प्रश्न ${i + 1}: निम्नलिखित में से सही उत्तर चुनें।`,
      options: { A: 'विकल्प अ', B: 'विकल्प ब', C: 'विकल्प स', D: 'विकल्प द', E: 'Not Attempted' },
      answer: 'B',
      explanation: `व्याख्या ${i + 1}: यह सही व्याकरण नियम है।`,
      solutionSteps: [`चरण 1: मूल शब्द पहचानें (${i + 1})`, `चरण 2: सही विकल्प चुनें`],
      sourceRef: `BPSC Ref-${i + 1}`,
    }));

    const chunks = buildQuestionsHtmlChunks(bigHindiSet, true, 25);
    expect(chunks.length).toBe(5); // 25 * 4 + 20 = 120
    const joinedChunks = chunks.join('');
    expect(joinedChunks).toContain('Q120.');
    expect(joinedChunks).toContain('BPSC Ref-120');
    expect(joinedChunks).toContain('चरण 1: मूल शब्द पहचानें (120)');

    await downloadQuestionsPdf('Hindi_120_Practice_Set', bigHindiSet, true);
    expect(mockHtml2Canvas).toHaveBeenCalledTimes(5);
    expect(mockPdfSaves).toEqual(['Hindi_120_Practice_Set.pdf']);
    expect(mockCapturedHtml.join('')).toContain('Q120.');
    expect(mockCapturedHtml.join('')).toContain('BPSC Ref-120');

    // Also verify buildQuestionsPdf renders solutionSteps & sourceRef
    const doc = buildQuestionsPdf('English_Steps_Set', [SAMPLE_QUESTIONS[0]], true);
    expect(doc.output().startsWith('%PDF-')).toBe(true);
    expect(doc.getNumberOfPages()).toBe(2);

    // 2. Devanagari mock result PDF routes through HTML-to-PDF shaping
    mockHtml2Canvas.mockClear();
    mockPdfSaves.length = 0;
    const score: MockScoreBreakdown = {
      totalQuestions: 2,
      qualifyingCorrect: 1,
      qualifyingTotal: 1,
      qualifyingPassed: true,
      meritCorrect: 1,
      meritIncorrect: 0,
      meritOptionE: 0,
      meritBlank: 0,
      negativeDeducted: 0,
      meritScore: 1,
      meritMax: 1,
      accuracyPercent: 100,
      attemptPercent: 100,
      sectionWise: {},
    };
    await downloadMockResultPdf('Mock Test 01', '9-10', score, bigHindiSet.slice(0, 2), { 1: 'B', 2: 'B' });
    expect(mockHtml2Canvas).toHaveBeenCalledTimes(1);
    expect(mockPdfSaves).toEqual(['Result_Mock_Test_01.pdf']);

    // 3. Long lesson chunking
    const longBlocks = Array.from({ length: 45 }, (_, i) =>
      i % 10 === 0
        ? { type: 'h2' as const, text: `Section ${i}` }
        : { type: 'p' as const, text: `Paragraph content ${i}` },
    );
    const lessonChunks = buildLessonHtmlChunks({
      id: 'long-1',
      title: 'Long Bilingual Lesson',
      module: 'grammar',
      levels: ['6-8', '9-10', '11-12'],
      readingMinutes: 25,
      blocks: longBlocks,
    });
    expect(lessonChunks.length).toBeGreaterThan(2);
  });

  it('contains zero per-question timing tracking fields or analytics in TopicPracticePage.tsx', () => {
    const { fs, path, rootDir } = getNodeTools();
    const src = fs.readFileSync(path.resolve(rootDir, 'src/pages/TopicPracticePage.tsx'), 'utf8');
    expect(src).not.toMatch(/timeSpent|questionStartTime|latencyMs|avgTimePerQuestion|perQuestionTime/i);
  });

  it('auto-launches Instant Answer Mode from Study Notes URL, locks first pick, handles inline level pills, Skip, Palette, Report, Result Dashboard, Retry, and refresh persistence', async () => {
    const launchUrl = buildTopicPracticeUrl('grammar', {
      id: 'grammar-06',
      title: 'Chapter 6: Tenses & Conditionals',
      module: 'grammar',
      levels: ['6-8', '9-10', '11-12'],
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={[launchUrl]}>
        <Routes>
          <Route path="/topic-practice" element={<TopicPracticePage />} />
          <Route path="/study/:moduleSlug/:lessonId" element={<div>Study Notes Target</div>} />
          <Route path="/practice" element={<div>Practice Zone Target</div>} />
        </Routes>
      </MemoryRouter>,
    );

    // Autostart launches directly into Instant Answer Mode (Book Mode default) on Q1 of 2
    await waitFor(() => {
      expect(screen.getByText(/Instant Answer Mode/i)).toBeInTheDocument();
      expect(screen.getByText(/Question 1 of 2/i)).toBeInTheDocument();
    });
    // Switch to Single Q mode for single-card navigation / palette / report assertions
    fireEvent.click(screen.getByRole('button', { name: 'Single Q' }));

    // Inline level pills reflect dynamic actual counts for grammar-06
    expect(screen.getByRole('button', { name: 'All Levels (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Classes 6–8 (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Classes 9–10 (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Classes 11–12 (2)' })).toBeInTheDocument();

    // Unsupported session sizes (10, 25, 50, 100) are disabled when pool has 2 Qs
    expect(screen.getByRole('button', { name: '10' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '25' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '50' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '100' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'All (2)' })).toBeEnabled();

    // Answer Q1 incorrectly ('A' instead of 'B') -> instant red/green highlight + explanation, NO auto-advance
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /\(A\) will work/i }));
    });
    const wrongBtn = screen.getByRole('button', { name: /\(A\) will work/i });
    const rightBtn = screen.getByRole('button', { name: /\(B\) will have been working/i });
    expect(wrongBtn.className).toContain('opt-btn-wrong');
    expect(rightBtn.className).toContain('opt-btn-correct');
    expect(rightBtn).toBeDisabled(); // locked after first pick!
    expect(screen.getByText(/Question 1 of 2/i)).toBeInTheDocument(); // did not auto-advance
    expect(screen.getByText('Attempted: 1')).toBeInTheDocument();
    expect(screen.getByText('Incorrect: 1')).toBeInTheDocument();
    expect(screen.getByText('Remaining: 1')).toBeInTheDocument();

    // Report questionable answer saved locally
    fireEvent.click(screen.getByRole('button', { name: /^Report$/i }));
    fireEvent.change(screen.getByLabelText('Report Note'), { target: { value: 'Check option A' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Report/i }));
    expect(screen.getByRole('button', { name: /^Reported$/i })).toBeInTheDocument();
    const savedReports = JSON.parse(localStorage.getItem(getReportedQuestionsStorageKey('test-user')) || '[]');
    expect(savedReports).toHaveLength(1);
    expect(savedReports[0].questionId).toBe('Q-GRM-1');

    // Move to Q2 and Skip it, then test refresh-safe sessionStorage restoration
    fireEvent.click(screen.getByRole('button', { name: /Next Question/i }));
    expect(screen.getByText(/Had he studied harder, he ___ the exam\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Skip/i }));

    // Unmount and remount same URL -> restores Q1 locked answer & skipped Q2
    unmount();
    render(
      <MemoryRouter initialEntries={[launchUrl]}>
        <Routes>
          <Route path="/topic-practice" element={<TopicPracticePage />} />
          <Route path="/study/:moduleSlug/:lessonId" element={<div>Study Notes Target</div>} />
          <Route path="/practice" element={<div>Practice Zone Target</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Attempted: 1')).toBeInTheDocument();
      expect(screen.getByText('Incorrect: 1')).toBeInTheDocument();
    });

    // Open collapsible Question Palette, jump back to Q1 and finish practice -> Result Dashboard
    fireEvent.click(screen.getByRole('button', { name: /Question Palette/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Jump to question 1' }));
    expect(screen.getByRole('button', { name: /\(A\) will work/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Finish Practice/i }));

    await waitFor(() => {
      expect(screen.getByText(/Result Dashboard/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Performance Breakdown Bar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Mistake Notebook/i })).toHaveAttribute('href', '/practice');
    expect(screen.getAllByRole('link', { name: /Return to Study Notes/i })[0]).toHaveAttribute('href', '/study/grammar/grammar-06');

    // Review filter tabs: Incorrect (1) and Unattempted (1)
    fireEvent.click(screen.getByRole('tab', { name: 'Unattempted (1)' }));
    expect(screen.getByText(/Had he studied harder, he ___ the exam\./)).toBeInTheDocument();
    expect(screen.queryByText(/By next June, she ___ here for five years\./)).toBeNull();

    // Retry Incorrect Questions -> launches 1-Q session with Q-GRM-1
    fireEvent.click(screen.getByRole('button', { name: /Retry Incorrect Questions \(1\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Question 1 of 1/i)).toBeInTheDocument();
      expect(screen.getByText(/By next June, she ___ here for five years\./)).toBeInTheDocument();
    });

    // Retry Full Topic via inline level switch -> Classes 6-8 (1)
    fireEvent.click(screen.getByRole('button', { name: 'Classes 6–8 (1)' }));
    await waitFor(() => {
      expect(screen.getByText(/Question 1 of 1/i)).toBeInTheDocument();
    });
  });

  it('keeps Test Mode strictly separate without instant feedback until Finish Practice and guards zero-division result metrics', async () => {
    expect(computeSessionMetrics([], {})).toEqual({
      total: 0,
      correct: 0,
      incorrect: 0,
      attempted: 0,
      unattempted: 0,
      remaining: 0,
      accuracyPercent: 0,
      overallScorePercent: 0,
    });
    expect(formatMMSS(125)).toBe('02:05');

    render(
      <MemoryRouter initialEntries={['/topic-practice?section=grammar&topic=Tenses%20%26%20Conditionals&chapter=grammar-06&mode=test&autostart=1']}>
        <Routes>
          <Route path="/topic-practice" element={<TopicPracticePage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Test Mode/i)).toBeInTheDocument();
    });
    // Switch to Single Q mode for single-question Test Mode assertion
    fireEvent.click(screen.getByRole('button', { name: 'Single Q' }));

    // Pick option in Test Mode -> neutral selected state, NO instant reveal or explanation!
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /\(A\) will work/i }));
    });
    expect(screen.getByRole('button', { name: /\(A\) will work/i }).className).toContain('opt-btn-selected');
    expect(screen.queryByText(/Correct Answer:/i)).toBeNull();
    expect(screen.queryByText(/Explanation:/i)).toBeNull();

    // Finish Practice -> Result Dashboard shows 0% Accuracy & 0% Overall Score
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Finish Practice/i }));
    });
    await waitFor(() => {
      expect(screen.getByText(/Result Dashboard/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText('0%').length).toBeGreaterThanOrEqual(2);
  });

  it('falls back gracefully to filter view when autostart=1 matches 0 questions', async () => {
    render(
      <MemoryRouter initialEntries={['/topic-practice?section=literature&level=6-8&autostart=1']}>
        <Routes>
          <Route path="/topic-practice" element={<TopicPracticePage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/No matching questions found for that exact filter combination yet/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Topic-Wise Question Practice/i)).toBeInTheDocument();
  });
});
