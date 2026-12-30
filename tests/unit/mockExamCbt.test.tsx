import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveMockState } from '../../src/storage/db';
import type { MockAttempt, MockData, MockMeta, Question, UserProfile } from '../../src/types';

// In-memory mock Dexie stores
const activeMockStore = new Map<string, ActiveMockState>();
const mockAttemptStore: MockAttempt[] = [];
const mockProfile: UserProfile = {
  id: 'default',
  name: 'Aarav Kumar',
  levels: '9-10',
  startDate: '2026-12-01',
  dailyHours: 8,
  readingLang: 'en-hi',
  examDate: null,
  theme: 'light',
  fontSize: 16,
  onboarded: true,
};

const mockDownloadPdf = vi.fn();

vi.mock('../../src/services/pdfService', () => ({
  downloadMockResultPdf: (...args: unknown[]) => mockDownloadPdf(...args),
}));

vi.mock('../../src/storage/db', () => ({
  db: {
    profile: {
      get: vi.fn(async (id: string) => (id === 'default' ? mockProfile : undefined)),
    },
    activeMock: {
      get: vi.fn(async (mockId: string) => activeMockStore.get(mockId)),
      put: vi.fn(async (state: ActiveMockState) => {
        activeMockStore.set(state.mockId, state);
        return state.mockId;
      }),
      delete: vi.fn(async (mockId: string) => {
        activeMockStore.delete(mockId);
      }),
      toArray: vi.fn(async () => Array.from(activeMockStore.values())),
    },
    mockAttempts: {
      add: vi.fn(async (attempt: MockAttempt) => {
        const id = mockAttemptStore.length + 1;
        mockAttemptStore.push({ ...attempt, id });
        return id;
      }),
      toArray: vi.fn(async () => [...mockAttemptStore]),
    },
    transaction: vi.fn(async (_mode: string, _tables: unknown, cb: () => Promise<unknown>) => cb()),
  },
}));

const SAMPLE_QUESTIONS: Question[] = [
  // Part-I (Q1-2)
  {
    id: 'M-Q1',
    mockNo: 1,
    part: 'Part-I',
    partLabel: 'Qualifying Language',
    section: 'qualifying',
    sectionLabel: 'Qualifying Language',
    subtopic: 'Qualifying English',
    levels: ['9-10'],
    difficulty: 'Moderate',
    stem: 'Choose the synonym of "commence":',
    options: { A: 'begin', B: 'end', C: 'halt', D: 'delay', E: 'Not Attempted' },
    answer: 'A',
    explanation: 'Commence means to begin or start.',
    sourceRef: 'Wren & Martin Ch. 2',
  },
  {
    id: 'M-Q2',
    mockNo: 2,
    part: 'Part-I',
    partLabel: 'Qualifying Language',
    section: 'qualifying',
    sectionLabel: 'Qualifying Language',
    subtopic: 'Hindi (संधि)',
    levels: ['9-10'],
    difficulty: 'Moderate',
    stem: "'सूर्योदय' में कौन-सी संधि है?",
    options: { A: 'गुण संधि', B: 'वृद्धि संधि', C: 'यण संधि', D: 'दीर्घ संधि', E: 'Not Attempted' },
    answer: 'A',
    explanation: 'सूर्य + उदय में अ + उ = ओ होने से गुण संधि है।',
    sourceRef: 'NCERT Hindi Vyakaran',
  },
  // Part-II (Q31-32)
  {
    id: 'M-Q31',
    mockNo: 31,
    part: 'Part-II',
    partLabel: 'General Studies',
    section: 'general-studies',
    sectionLabel: 'General Studies',
    subtopic: 'Elementary Math',
    levels: ['9-10'],
    difficulty: 'Moderate',
    stem: 'What is 20% of 250?',
    options: { A: '40', B: '50', C: '60', D: '75', E: 'Not Attempted' },
    answer: 'B',
    explanation: '20% of 250 equals 50.',
    solutionSteps: ['Convert 20% to 20/100.', 'Multiply (20/100) × 250 = 50.'],
    sourceRef: 'NCERT Class 8 Mathematics',
  },
  {
    id: 'M-Q32',
    mockNo: 32,
    part: 'Part-II',
    partLabel: 'General Studies',
    section: 'general-studies',
    sectionLabel: 'General Studies',
    subtopic: 'Bihar Special',
    levels: ['9-10'],
    difficulty: 'Moderate',
    stem: 'In which year was Bihar separated from Bengal Presidency?',
    options: { A: '1905', B: '1912', C: '1936', D: '1947', E: 'Not Attempted' },
    answer: 'B',
    explanation: 'Bihar was carved out of Bengal Presidency in 1912.',
    sourceRef: 'Bihar History Reference',
  },
  // Part-III (Q71-72)
  {
    id: 'M-Q71',
    mockNo: 71,
    part: 'Part-III',
    partLabel: 'English',
    section: 'literature',
    sectionLabel: 'English Literature',
    subtopic: 'Romantic Poetry',
    levels: ['9-10'],
    difficulty: 'Moderate',
    stem: 'Who co-authored "Lyrical Ballads" with Samuel Taylor Coleridge?',
    options: { A: 'John Keats', B: 'P.B. Shelley', C: 'William Wordsworth', D: 'Lord Byron', E: 'Not Attempted' },
    answer: 'C',
    explanation: 'William Wordsworth and S.T. Coleridge published Lyrical Ballads in 1798.',
    sourceRef: 'Oxford Companion to English Literature',
  },
  {
    id: 'M-Q72',
    mockNo: 72,
    part: 'Part-III',
    partLabel: 'English',
    section: 'grammar',
    sectionLabel: 'English Grammar',
    subtopic: 'Conditionals',
    levels: ['9-10'],
    difficulty: 'Hard',
    stem: 'Had she arrived earlier, she ___ the train.',
    options: { A: 'would catch', B: 'caught', C: 'would have caught', D: 'will catch', E: 'Not Attempted' },
    answer: 'C',
    explanation: 'Third conditional requires "would have + V3".',
    sourceRef: 'Practical English Usage',
  },
];

const SAMPLE_MOCK: MockData = {
  id: 'mock-9-10-01',
  level: '9-10',
  levelLabel: 'Classes 9–10 (Secondary)',
  number: 1,
  title: 'Classes 9–10 (Secondary) — Full-Length Mock Test 1',
  durationMinutes: 150,
  totalQuestions: 150,
  maxMarks: 150,
  meritMarks: 120,
  qualifyingPass: 9,
  negativeMark: 1 / 3,
  questions: SAMPLE_QUESTIONS,
};

const SAMPLE_MOCK_INDEX: { total: number; mocks: MockMeta[] } = {
  total: 2,
  mocks: [
    {
      id: 'mock-9-10-01',
      level: '9-10',
      levelLabel: 'Classes 9–10 (Secondary)',
      number: 1,
      title: 'Mock Test 1 (9-10)',
      totalQuestions: 150,
      durationMinutes: 150,
      maxMarks: 150,
    },
    {
      id: 'mock-6-8-01',
      level: '6-8',
      levelLabel: 'Classes 6–8 (Middle School)',
      number: 1,
      title: 'Mock Test 1 (6-8)',
      totalQuestions: 150,
      durationMinutes: 150,
      maxMarks: 150,
    },
  ],
};

vi.mock('../../src/services/contentService', () => ({
  contentService: {
    getMock: vi.fn(async (id: string) => {
      if (id === SAMPLE_MOCK.id) return SAMPLE_MOCK;
      throw new Error('Not found');
    }),
    getMockIndex: vi.fn(async () => SAMPLE_MOCK_INDEX),
  },
}));

import { MockExamPage } from '../../src/pages/MockExamPage';
import { MockTestsPage } from '../../src/pages/MockTestsPage';

function renderMockExam(mockId = 'mock-9-10-01') {
  return render(
    <MemoryRouter initialEntries={[`/mocks/${mockId}`]}>
      <Routes>
        <Route path="/mocks/:mockId" element={<MockExamPage />} />
        <Route path="/mocks" element={<div>Mock List Page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('M6-CBT Mock Exam Simulator & MockTestsPage', () => {
  beforeEach(() => {
    activeMockStore.clear();
    mockAttemptStore.length = 0;
    mockDownloadPdf.mockClear();
  });

  it('gates Start Examination with declaration checkbox, enforces ZERO instant feedback, updates 5-state palette & section tabs, and completes Pre-Submit -> Scorecard -> Filterable Review', async () => {
    renderMockExam();

    // 1. Pre-Exam Instruction Screen
    await waitFor(() => {
      expect(screen.getByText(/BPSC TRE 4\.0 Examination Pattern/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Aarav Kumar/)).toBeInTheDocument();
    expect(screen.getByText(/Option \(E\): Not Attempted/i)).toBeInTheDocument();

    const startBtn = screen.getByRole('button', { name: /Start Examination/i });
    expect(startBtn).toBeDisabled();

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(startBtn).toBeEnabled();

    await act(async () => {
      fireEvent.click(startBtn);
    });

    // Full Paper Mode is default; switch to CBT to verify single-question CBT workflow too
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Full Paper' })).toHaveAttribute('aria-pressed', 'true');
    });
    fireEvent.click(screen.getByRole('button', { name: 'CBT' }));

    // 2. Active CBT Workspace: check header, candidate, section tabs, font toggle, and zero answer reveal
    await waitFor(() => {
      expect(screen.getByText(/Question No\. 1 of 6/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Choose the synonym of "commence":/)).toBeInTheDocument();

    // Section tabs with initial counts (0/2 each)
    const part1Tab = screen.getByRole('tab', { name: /Part-I: Language \(Q1–30\)/i });
    const part2Tab = screen.getByRole('tab', { name: /Part-II: General Studies \(Q31–70\)/i });
    const part3Tab = screen.getByRole('tab', { name: /Part-III: English \(Q71–150\)/i });
    expect(part1Tab).toHaveAttribute('aria-selected', 'true');
    expect(part1Tab).toHaveTextContent('0/2');
    expect(part2Tab).toHaveTextContent('0/2');
    expect(part3Tab).toHaveTextContent('0/2');

    // Answer Q1 correctly ('A') -> strictly neutral selection, NO explanation / correct/wrong highlight
    const optA = screen.getByRole('radio', { name: /\(A\) begin/i });
    fireEvent.click(optA);
    expect(optA).toHaveAttribute('aria-checked', 'true');
    expect(optA.className).toContain('opt-btn-selected');
    expect(optA.className).not.toContain('opt-btn-correct');
    expect(optA.className).not.toContain('opt-btn-wrong');
    expect(screen.queryByText(/Commence means to begin/i)).toBeNull();
    expect(screen.queryByText(/Wren & Martin/i)).toBeNull();
    expect(part1Tab).toHaveTextContent('1/2');

    // Check Clear Response clears Q1 back to Not Answered
    fireEvent.click(screen.getByRole('button', { name: /Clear Response/i }));
    expect(optA).toHaveAttribute('aria-checked', 'false');
    expect(part1Tab).toHaveTextContent('0/2');

    // Re-select Q1 ('A') and click Mark for Review & Next -> advances to Q2 and marks Q1 as Answered & Marked
    fireEvent.click(optA);
    fireEvent.click(screen.getByRole('button', { name: /Mark for Review & Next/i }));
    expect(screen.getByText(/Question No\. 2 of 6/i)).toBeInTheDocument();

    // Verify Devanagari Hindi class applied on Q2
    expect(screen.getByText(/'सूर्योदय' में कौन-सी संधि है\?/).className).toContain('hindi');

    // Mark Q2 without answering -> advances to Q31 (Part-II) and marks Q2 as Marked for Review
    fireEvent.click(screen.getByRole('button', { name: /Mark for Review & Next/i }));
    expect(screen.getByText(/Question No\. 31 of 6/i)).toBeInTheDocument();
    expect(part2Tab).toHaveAttribute('aria-selected', 'true');

    // Answer Q31 incorrectly ('A' instead of 'B') -> still zero feedback!
    fireEvent.click(screen.getByRole('radio', { name: /\(A\) 40/i }));
    expect(screen.queryByText(/20% of 250 equals 50/i)).toBeNull();
    expect(screen.queryByText(/Step-by-Step Solution/i)).toBeNull();

    // Jump directly to Part-III via Section Tab -> lands on Q71
    fireEvent.click(part3Tab);
    expect(screen.getByText(/Question No\. 71 of 6/i)).toBeInTheDocument();
    expect(part3Tab).toHaveAttribute('aria-selected', 'true');

    // Answer Q71 with Option (E) Not Attempted (0 penalty)
    fireEvent.click(screen.getByRole('radio', { name: /\(E\) Not Attempted \(0 penalty\)/i }));
    expect(part3Tab).toHaveTextContent('1/2');

    // Check 5-state palette counters:
    // Q1: Answered & Marked (1)
    // Q2: Marked for Review (1)
    // Q31: Answered (1)
    // Q32: Not Visited (1)
    // Q71: Answered (2 total Answered)
    // Q72: Not Visited (2 total Not Visited)
    // Wait: let's also visit Q72 via Save & Next so Not Answered becomes 1 and Not Visited becomes 1!
    fireEvent.click(screen.getByRole('button', { name: /Save & Next/i }));
    expect(screen.getByText(/Question No\. 72 of 6/i)).toBeInTheDocument();

    // Verify 5-state palette legend counters:
    // Q1: Answered & Marked (1), Q2: Marked for Review (1), Q31: Answered (1), Q71: Answered (Option E -> 2), Q72: Not Answered (1), Q32: Not Visited (1)
    const paletteAside = document.querySelector('aside');
    expect(paletteAside).not.toBeNull();
    expect(paletteAside?.textContent).toContain('2Answered');
    expect(paletteAside?.textContent).toContain('1Not Answered');
    expect(paletteAside?.textContent).toContain('1Not Visited');
    expect(paletteAside?.textContent).toContain('1Marked for Review');
    expect(paletteAside?.textContent).toContain('1Answered & Marked');

    // Verify A- / A+ font size toggle
    fireEvent.click(screen.getByRole('button', { name: /Increase font size/i }));
    fireEvent.click(screen.getByRole('button', { name: /Decrease font size/i }));

    // Verify Question Paper modal (read-only, zero answers/explanations)
    fireEvent.click(screen.getByRole('button', { name: /Question Paper/i }));
    const paperDialog = screen.getByRole('dialog', { name: /Question Paper/i });
    expect(paperDialog).toBeInTheDocument();
    expect(within(paperDialog).queryByText(/William Wordsworth and S\.T\. Coleridge/i)).toBeNull();
    fireEvent.click(within(paperDialog).getByRole('button', { name: /Close question paper/i }));

    // Verify Instructions modal
    fireEvent.click(screen.getByRole('button', { name: /^Instructions$/i }));
    const instrDialog = screen.getByRole('dialog', { name: /Examination Instructions/i });
    expect(instrDialog).toBeInTheDocument();
    fireEvent.click(within(instrDialog).getByRole('button', { name: /Close instructions/i }));

    // Test Current Section vs All palette toggle
    fireEvent.click(screen.getByRole('button', { name: /Current Section/i }));
    expect(screen.queryByRole('button', { name: 'Question 1' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Question 71' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /All 6 Qs/i }));
    expect(screen.getByRole('button', { name: 'Question 1' })).toBeInTheDocument();

    // 3. Pre-Submit Summary Modal (replaces window.confirm)
    fireEvent.click(screen.getByRole('button', { name: /Submit Exam/i }));
    const submitDialog = screen.getByRole('dialog', { name: /Exam Submission Summary/i });
    expect(submitDialog).toBeInTheDocument();
    expect(within(submitDialog).getByText(/Blank Penalty Warning/i)).toBeInTheDocument();

    // Return to Test cancels modal cleanly
    fireEvent.click(within(submitDialog).getByRole('button', { name: /Return to Test/i }));
    expect(screen.queryByRole('dialog', { name: /Exam Submission Summary/i })).toBeNull();

    // Re-open & Confirm & Submit Test
    fireEvent.click(screen.getByRole('button', { name: /Submit Exam/i }));
    const submitDialog2 = screen.getByRole('dialog', { name: /Exam Submission Summary/i });
    await act(async () => {
      fireEvent.click(within(submitDialog2).getByRole('button', { name: /Confirm & Submit Test/i }));
    });

    // 4. Post-Submit Scorecard & Section-Wise Breakdown & Filterable Review
    await waitFor(() => {
      expect(screen.getByText(/BPSC TRE 4\.0 CBT Examination Scorecard/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Section-Wise Performance Breakdown/i)).toBeInTheDocument();
    expect(activeMockStore.size).toBe(0);
    expect(mockAttemptStore).toHaveLength(1);

    // Filterable Review Tabs
    fireEvent.click(screen.getByRole('tab', { name: /^Correct \(1\)$/i }));
    expect(screen.getByText(/Commence means to begin or start\./i)).toBeInTheDocument();
    expect(screen.queryByText(/20% of 250 equals 50\./i)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /^Incorrect \(1\)$/i }));
    expect(screen.getByText(/20% of 250 equals 50\./i)).toBeInTheDocument();
    expect(screen.getByText(/Step-by-Step Solution:/i)).toBeInTheDocument();
    expect(screen.getByText(/NCERT Class 8 Mathematics/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Option E \/ Blank \(4\)/i }));
    expect(screen.getAllByText(/Option \(E\) Safe/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Who co-authored "Lyrical Ballads"/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Marked for Review \(2\)/i }));
    expect(screen.getByText(/Choose the synonym of "commence":/i)).toBeInTheDocument();

    // Download PDF Report
    fireEvent.click(screen.getByRole('button', { name: /Download PDF Report/i }));
    expect(mockDownloadPdf).toHaveBeenCalledTimes(1);
  });

  it('auto-resumes saved db.activeMock session on refresh with exact deadline timer & responses, and supports Discard & Restart', async () => {
    const fixedDeadline = Date.now() + 3600 * 1000; // 1 hour left
    activeMockStore.set('mock-9-10-01', {
      mockId: 'mock-9-10-01',
      startedAt: fixedDeadline - 150 * 60 * 1000,
      deadlineAt: fixedDeadline,
      remainingSeconds: 3600,
      currentIndex: 2, // Q31
      responses: { 1: 'A', 31: 'B' },
      reviewMarks: [1],
      visited: [1, 2, 31],
    });

    renderMockExam();

    // Auto-resumes directly into CBT shell at Q31 with saved selection and ~01:00:00 timer
    await waitFor(() => {
      expect(screen.getByText(/Question No\. 31 of 6/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('radio', { name: /\(B\) 50/i })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Exam countdown timer').textContent).toMatch(/^00:59:5|^01:00:00/);

    // Discard & Restart via Instructions modal clears activeMock and returns to Pre-Exam Instruction Screen
    fireEvent.click(screen.getByRole('button', { name: /^Instructions$/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Discard & Restart/i }));
    });
    await waitFor(() => {
      expect(screen.getByText(/BPSC TRE 4\.0 Examination Pattern/i)).toBeInTheDocument();
    });
    expect(activeMockStore.size).toBe(0);
  });

  it('auto-submits immediately on deadline expiry without opening Pre-Submit modal', async () => {
    activeMockStore.set('mock-9-10-01', {
      mockId: 'mock-9-10-01',
      startedAt: Date.now() - 150 * 60 * 1000 - 5000,
      deadlineAt: Date.now() - 2000, // already expired
      remainingSeconds: 0,
      currentIndex: 0,
      responses: { 1: 'A', 31: 'B', 71: 'C' },
      reviewMarks: [],
      visited: [1, 31, 71],
    });

    renderMockExam();

    await waitFor(() => {
      expect(screen.getByText(/BPSC TRE 4\.0 CBT Examination Scorecard/i)).toBeInTheDocument();
    });
    expect(mockAttemptStore).toHaveLength(1);
    expect(mockAttemptStore[0].score.meritCorrect).toBe(2);
  });

  it('shows In Progress — Resume badge, attempt count, and best score in MockTestsPage', async () => {
    activeMockStore.set('mock-9-10-01', {
      mockId: 'mock-9-10-01',
      startedAt: Date.now() - 60000,
      deadlineAt: Date.now() + 8940000,
      remainingSeconds: 8940,
      currentIndex: 4,
      responses: { 1: 'A', 2: 'A', 31: 'B' },
      reviewMarks: [],
      visited: [1, 2, 31],
    });
    mockAttemptStore.push({
      id: 1,
      mockId: 'mock-6-8-01',
      mockTitle: 'Mock Test 1 (6-8)',
      level: '6-8',
      submittedAt: Date.now() - 100000,
      timeTakenSeconds: 4500,
      responses: {},
      reviewMarks: [],
      score: {
        totalQuestions: 150,
        qualifyingCorrect: 20,
        qualifyingTotal: 30,
        qualifyingPassed: true,
        meritCorrect: 90,
        meritIncorrect: 12,
        meritOptionE: 18,
        meritBlank: 0,
        negativeDeducted: 4,
        meritScore: 86,
        meritMax: 120,
        accuracyPercent: 88.2,
        attemptPercent: 85,
        sectionWise: {},
      },
    });

    render(
      <MemoryRouter>
        <MockTestsPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Full-Length Mock Tests \(2\)/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/In Progress \(3\/150\)/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Resume Incomplete Attempt/i })).toHaveAttribute('href', '/mocks/mock-9-10-01');
    expect(screen.getByText(/Best 86\/120/i)).toBeInTheDocument();
    expect(screen.getByText(/Attempts: 1/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start Attempt 2/i })).toHaveAttribute('href', '/mocks/mock-6-8-01');
    expect(screen.getByRole('button', { name: /Attempt History & Compare \(1\)/i })).toBeInTheDocument();
  });
});
