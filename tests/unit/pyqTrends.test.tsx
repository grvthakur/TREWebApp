import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PYQTrendsPage } from '../../src/pages/PYQTrendsPage';
import { PYQExplorerPage } from '../../src/pages/PYQExplorerPage';
import { DashboardPage } from '../../src/pages/DashboardPage';
import { contentService } from '../../src/services/contentService';
import type { PYQDataset, PYQItem, UserProfile } from '../../src/types';

vi.mock('../../src/storage/db', () => ({
  db: {
    attempts: { toArray: vi.fn(async () => []) },
    mockAttempts: { toArray: vi.fn(async () => []) },
    completed: { toArray: vi.fn(async () => []) },
    vocabProgress: { toArray: vi.fn(async () => []) },
    studySessions: { toArray: vi.fn(async () => []) },
    activeMock: { toArray: vi.fn(async () => []) },
  },
}));

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="recharts-container" style={{ width: 640, height: 260 }}>
        {children}
      </div>
    ),
  };
});

interface NodeFsLike {
  readFileSync(filePath: string, encoding: 'utf8'): string;
}
interface NodePathLike {
  join(...parts: string[]): string;
}
interface NodeProcessLike {
  cwd(): string;
  getBuiltinModule<T>(id: string): T;
}

function loadActualPyqJson(): PYQDataset {
  const proc = (globalThis as unknown as { process: NodeProcessLike }).process;
  const fs = proc.getBuiltinModule<NodeFsLike>('node:fs');
  const path = proc.getBuiltinModule<NodePathLike>('node:path');
  return JSON.parse(fs.readFileSync(path.join(proc.cwd(), 'public', 'data', 'pyqs.json'), 'utf8')) as PYQDataset;
}

function makeMockPyqItem(index: number, overrides: Partial<PYQItem> = {}): PYQItem {
  const pad = String(index).padStart(3, '0');
  const isTre1 = index <= 40;
  const isGs = index % 5 === 0;
  return {
    id: `PYQ-TEST-${pad}`,
    cycle: isTre1 ? 'TRE-1 (26/2023)' : 'TRE-2 (27/2023)',
    year: 2023,
    examDate: isTre1 ? '26 Aug 2023' : '15 Dec 2023',
    level: isTre1 ? 'Classes 9–10' : 'Classes 11–12',
    levelCode: isTre1 ? '9-10' : '11-12',
    part: isGs ? 'Part-II (General Studies)' : 'Part-III (English)',
    qno: String(index),
    stem: `Official test PYQ question stem #${pad} regarding ${isGs ? 'Indian National Movement' : 'Subjunctive Mood'}.`,
    options: {
      A: `Option A-${pad}`,
      B: `Option B-${pad}`,
      C: `Option C-${pad}`,
      D: 'More than one of the above',
      E: 'None of the above',
    },
    answer: 'B',
    topic: isGs ? 'History & INM' : 'Grammar — Rules & Usage',
    subtopic: isGs ? 'Champaran Satyagraha (1917)' : 'Subjunctive & Conditionals',
    chapter: isGs ? '5. Indian Geography, Polity & Economy Essentials' : 'Chapter 16: Conditionals, Subjunctive & Question Tags',
    officialPaperId: `BPSC-PAPER-${pad}`,
    marks: 1,
    explanation: `Conceptual rule explanation for PYQ #${pad} teaching the underlying grammar or historical concept.`,
    relatedLessonRoute: isGs ? '/study/general-studies/general-studies-04' : '/study/grammar/grammar-16',
    relatedPracticeSection: isGs ? 'general-studies' : 'grammar',
    section: isGs ? 'general-studies' : 'grammar',
    source: 'Official BPSC Booklet + Final Key',
    keyStatus: 'Final Official Key',
    verification: 'VERIFIED — OFFICIAL PYQ',
    ...overrides,
  };
}

function buildMockDataset(count = 75): PYQDataset {
  const items: PYQItem[] = [];
  for (let i = 1; i <= count; i++) {
    items.push(
      makeMockPyqItem(
        i,
        i === 1
          ? {
              cycle: 'TRE-1 (26/2023)',
              level: 'Common (Part-I Lang)',
              levelCode: 'common',
              part: 'Part-I (Qualifying Language)',
              topic: 'Qualifying English',
              subtopic: 'Articles (A/An/The)',
              chapter: 'Chapter 8: Articles (A, An, The & Zero Article)',
              relatedLessonRoute: '/study/grammar/grammar-08',
              relatedPracticeSection: 'qualifying',
              section: 'qualifying',
            }
          : {},
      ),
    );
  }
  return {
    total: items.length,
    items,
    missingRegister: [
      {
        cycle: 'TRE-2 (27/2023)',
        level: 'Classes 6–8 (Middle)',
        status: 'Official Final Key Only',
        note: 'Official Final Answer Key on disk; question booklet unavailable.',
      },
      {
        cycle: 'TRE-3 (22/2024)',
        level: 'Classes 9–10 (Secondary)',
        status: 'Official Answer Key Only',
        note: 'Official Answer Key on disk; question booklet unavailable.',
      },
    ],
    datasetNotes: {
      availableCount: items.length,
      recoverableNote: 'Verified strictly against official BPSC booklets and answer keys.',
      cyclesCovered: ['TRE-1 (26/2023)', 'TRE-2 (27/2023)'],
    },
  };
}

const TEST_PROFILE: UserProfile = {
  id: 'u-test',
  name: 'Test Aspirant',
  levels: 'all',
  startDate: '2026-12-01',
  dailyHours: 8,
  readingLang: 'en-hi',
  examDate: null,
  theme: 'light',
  fontSize: 16,
  onboarded: true,
};

describe('M3 Official PYQ Recovery, PYQ Trends & PYQ Explorer', () => {
  beforeEach(() => {
    contentService.clearCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    contentService.clearCache();
  });

  it('verifies public/data/pyqs.json has 520 clean official PYQs with zero placeholders or instruction artifacts', () => {
    const pyq = loadActualPyqJson();
    expect(pyq.total).toBe(520);
    expect(pyq.items.length).toBe(520);
    expect(pyq.datasetNotes?.availableCount).toBe(520);
    expect(pyq.missingRegister.length).toBeGreaterThanOrEqual(5);

    const artifactRe = /each\s+question\s+comprises\s+of\s+(four|five)\s+responses/i;
    for (const item of pyq.items) {
      expect(item.stem.trim().length).toBeGreaterThan(5);
      expect(artifactRe.test(item.stem)).toBe(false);
      expect(['A', 'B', 'C', 'D', 'E']).toContain(item.answer);
      expect(item.options.A.trim().length).toBeGreaterThan(0);
      expect(item.options.B.trim().length).toBeGreaterThan(0);
      expect(item.options.C.trim().length).toBeGreaterThan(0);
      expect(item.explanation && item.explanation.trim().length).toBeGreaterThanOrEqual(20);
      expect(item.officialPaperId).toBeTruthy();
      expect(item.relatedLessonRoute).toBeTruthy();
      expect(item.relatedPracticeSection).toBeTruthy();
    }
  });

  it('PYQTrendsPage separates available verified dataset from historical universe, renders all views, and opens question drill-down', async () => {
    const dataset = buildMockDataset(75);
    vi.spyOn(contentService, 'getPYQs').mockResolvedValue(dataset);

    render(
      <MemoryRouter initialEntries={['/pyq-trends']}>
        <PYQTrendsPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/75 Official Qs/i)).toBeInTheDocument();
    });

    // Clear separation banners
    expect(screen.getByText(/Available Verified Dataset Distribution/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Complete Historical Exam Universe/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Frequently Tested Concepts Summary/i)).toBeInTheDocument();

    // Switch to Topics & Subtopics tab
    fireEvent.click(screen.getByRole('button', { name: /Topics & Subtopics/i }));
    expect(screen.getByText(/Subtopic-Wise Granular Analysis/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Subjunctive & Conditionals/i).length).toBeGreaterThan(0);

    // Switch to Chapter Mapping tab
    fireEvent.click(screen.getByRole('button', { name: /Chapter Mapping/i }));
    expect(screen.getByText(/Chapter-Wise Distribution/i)).toBeInTheDocument();
    expect(screen.getByText(/Chapter 16: Conditionals, Subjunctive & Question Tags/i)).toBeInTheDocument();

    // Switch to Historical Marks & Universe tab
    fireEvent.click(screen.getByRole('button', { name: /Historical Marks & Universe/i }));
    expect(screen.getByText(/Official Pattern vs Verified Recovered Coverage/i)).toBeInTheDocument();

    // Switch to Question-Wise Research Table and open Drill-Down
    fireEvent.click(screen.getByRole('button', { name: /Question-Wise Research Table/i }));
    expect(screen.getByText(/PYQ-TEST-001/)).toBeInTheDocument();

    const drillButtons = screen.getAllByRole('button', { name: /Drill-Down/i });
    fireEvent.click(drillButtons[0]);

    const dialog = await screen.findByRole('dialog', { name: /Official PYQ Drill-Down/i });
    expect(within(dialog).getByText(/Official test PYQ question stem #001/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/BPSC-PAPER-001/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Official Key: \(B\)/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Conceptual rule explanation for PYQ #001/i)).toBeInTheDocument();

    const studyLink = within(dialog).getByRole('link', { name: /Study Notes/i });
    expect(studyLink).toHaveAttribute('href', '/study/grammar/grammar-08');
    const practiceLink = within(dialog).getByRole('link', { name: /Topic-Wise Practice/i });
    expect(practiceLink.getAttribute('href')).toContain('/topic-practice?');
    expect(practiceLink.getAttribute('href')).toContain('section=qualifying');

    // Close modal and test 6-8 honest notice
    fireEvent.click(within(dialog).getByRole('button', { name: /Close drill-down/i }));
    fireEvent.change(screen.getByLabelText('Teaching Level'), { target: { value: '6-8' } });
    expect(screen.getByText(/Classes 6–8 \(Middle\) Official Booklet Status/i)).toBeInTheDocument();
  });

  it('PYQExplorerPage supports 6-8 level option, pagination beyond 60 items, and ?q=<id> deep-link', async () => {
    const dataset = buildMockDataset(75);
    vi.spyOn(contentService, 'getPYQs').mockResolvedValue(dataset);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/pyq']}>
        <Routes>
          <Route path="/pyq" element={<PYQExplorerPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Previous Year Examination Centre \(75\)/i)).toBeInTheDocument();
    });

    // Verify 6-8 option exists in level dropdown
    const levelSelect = screen.getByLabelText('Filter by Teaching Level') as HTMLSelectElement;
    expect(Array.from(levelSelect.options).some((o) => o.value === '6-8')).toBe(true);

    // Default page size is 25; paginate forward to access items > 60 (Page 3 = 51..75)
    expect(screen.getByText(/Showing 1–25 of 75 matching PYQs/i)).toBeInTheDocument();
    const nextBtns = screen.getAllByRole('button', { name: /Next/i });
    fireEvent.click(nextBtns[0]);
    expect(screen.getByText(/Showing 26–50 of 75 matching PYQs/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Next/i })[0]);
    expect(screen.getByText(/Showing 51–75 of 75 matching PYQs/i)).toBeInTheDocument();
    expect(screen.getByText(/Official test PYQ question stem #065/i)).toBeInTheDocument();

    // Also test 100 per page displays all 75 on one page (> 60 old cap!)
    fireEvent.change(screen.getByLabelText('Items per page'), { target: { value: '100' } });
    expect(screen.getByText(/Showing 1–75 of 75 matching PYQs/i)).toBeInTheDocument();
    expect(screen.getByText(/Official test PYQ question stem #075/i)).toBeInTheDocument();

    unmount();

    // Now test ?q=PYQ-TEST-065 deep-link jumps directly to page 3 and auto-reveals answer + explanation
    render(
      <MemoryRouter initialEntries={['/pyq?q=PYQ-TEST-065']}>
        <Routes>
          <Route path="/pyq" element={<PYQExplorerPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Official test PYQ question stem #065/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Official Key: \(B\)/)).toBeInTheDocument();
    expect(screen.getByText(/Conceptual rule explanation for PYQ #065/i)).toBeInTheDocument();
  });

  it('DashboardPage renders dynamic verified PYQ count instead of hardcoded 354', async () => {
    const dataset = buildMockDataset(520);
    vi.spyOn(contentService, 'getPYQs').mockResolvedValue(dataset);
    vi.spyOn(contentService, 'getQuestionIndex').mockResolvedValue({ total: 4794, sections: [] });
    vi.spyOn(contentService, 'getVocabulary').mockResolvedValue({ total: 955, items: [] });
    vi.spyOn(contentService, 'getMockIndex').mockResolvedValue({ total: 30, mocks: [] });
    vi.spyOn(contentService, 'getStudyPlan').mockResolvedValue({
      totalDays: 90,
      totalHours: 720,
      hoursPerDay: 8,
      days: [],
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <DashboardPage profile={TEST_PROFILE} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Explore 520 Official PYQs/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Explore 354 Official PYQs/i)).toBeNull();
  });
});
