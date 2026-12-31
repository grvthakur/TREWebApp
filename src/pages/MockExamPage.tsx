import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Flag,
  HelpCircle,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Send,
  User,
  X,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import { downloadMockResultPdf } from '../services/pdfService';
import { db, type ActiveMockState } from '../storage/db';
import {
  calculateMockScore,
  getScoringConfigForPaper,
  parsePaperPart,
  SCORING_CONFIG,
} from '../utils/scoring';
import { PassageCard } from '../components/PassageCard';
import { formatHMS, getRemainingSeconds, getTimerWarningLevel, type TimerWarningLevel } from '../utils/timers';
import type { MockData, MockScoreBreakdown, OptionKey, Question } from '../types';

type MockPartKey = 'Part-I' | 'Part-II' | 'Part-III';
type ReviewFilter = 'all' | 'correct' | 'incorrect' | 'unattempted' | 'marked';
type PaletteScope = 'section' | 'all';

interface PartMeta {
  key: MockPartKey;
  shortLabel: string;
  tabLabel: string;
  markingLabel: string;
}

const PART_DEFS: PartMeta[] = [
  {
    key: 'Part-I',
    shortLabel: 'Part-I: Language',
    tabLabel: 'Part-I: Language (Q1–30)',
    markingLabel: 'Qualifying ≥ 9 / 30 (0 negative)',
  },
  {
    key: 'Part-II',
    shortLabel: 'Part-II: General Studies',
    tabLabel: 'Part-II: General Studies (Q31–70)',
    markingLabel: '+1 / −1/3 (Merit)',
  },
  {
    key: 'Part-III',
    shortLabel: 'Part-III: English',
    tabLabel: 'Part-III: English (Q71–150)',
    markingLabel: '+1 / −1/3 (Merit)',
  },
];

function getQuestionNumber(q: Question, idx: number): number {
  return q.mockNo ?? idx + 1;
}

function getQuestionPart(q: Question, idx: number): MockPartKey {
  const parsed = parsePaperPart(q.part) ?? parsePaperPart(q.sectionLabel);
  if (parsed) return parsed;
  const num = getQuestionNumber(q, idx);
  if (num <= 30) return 'Part-I';
  if (num <= 70) return 'Part-II';
  return 'Part-III';
}

function hasHindi(text: string | undefined | null): boolean {
  return Boolean(text && /[\u0900-\u097F]/.test(text));
}

function getTimerBadgeClasses(level: TimerWarningLevel): string {
  switch (level) {
    case 'expired':
    case '1m':
      return 'bg-rose-600 text-white border-rose-700 animate-pulse';
    case '5m':
      return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-700';
    case '15m':
      return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700';
    case '30m':
      return 'bg-yellow-50 text-yellow-900 border-yellow-300 dark:bg-yellow-950/40 dark:text-yellow-200 dark:border-yellow-700';
    default:
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-700';
  }
}

export const MockExamPage: React.FC = () => {
  const { mockId = '' } = useParams();
  const [mock, setMock] = useState<MockData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [candidateName, setCandidateName] = useState('Student');

  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [savedActive, setSavedActive] = useState<ActiveMockState | null>(null);

  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(9000);
  const [deadlineAt, setDeadlineAt] = useState<number | null>(null);
  const [responses, setResponses] = useState<Record<number, OptionKey>>({});
  const [review, setReview] = useState<number[]>([]);
  const [visited, setVisited] = useState<number[]>([1]);
  const [result, setResult] = useState<MockScoreBreakdown | null>(null);
  const [timeTakenSeconds, setTimeTakenSeconds] = useState(0);

  // CBT & Full Paper UI controls (Full Paper default; zero reset when switching!)
  const [layoutMode, setLayoutMode] = useState<'full-paper' | 'cbt'>(() => {
    try {
      return localStorage.getItem('tre_exam_layout_mode') === 'cbt' ? 'cbt' : 'full-paper';
    } catch {
      return 'full-paper';
    }
  });
  const handleLayoutModeChange = (mode: 'full-paper' | 'cbt') => {
    setLayoutMode(mode);
    try {
      localStorage.setItem('tre_exam_layout_mode', mode);
    } catch {
      // ignore storage errors
    }
  };
  const [stemFontSize, setStemFontSize] = useState(16);
  const [paletteScope, setPaletteScope] = useState<PaletteScope>('all');
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);
  const [showPaperModal, setShowPaperModal] = useState(false);
  const [paperModalScope, setPaperModalScope] = useState<PaletteScope>('section');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  // Refs for timer auto-submit so stale closures never lose latest answers or double-submit
  const responsesRef = useRef(responses);
  const reviewRef = useRef(review);
  const remainingRef = useRef(remaining);
  const submittedRef = useRef(submitted);

  useEffect(() => {
    responsesRef.current = responses;
  }, [responses]);
  useEffect(() => {
    reviewRef.current = review;
  }, [review]);
  useEffect(() => {
    remainingRef.current = remaining;
  }, [remaining]);
  useEffect(() => {
    submittedRef.current = submitted;
  }, [submitted]);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    setMock(null);
    setStarted(false);
    setSubmitted(false);
    setResult(null);
    setDeclared(false);
    setSavedActive(null);

    db.profile
      ?.get('default')
      .then((p) => {
        if (active && p?.name) setCandidateName(p.name);
      })
      .catch(() => {});

    const loadPaper = async (): Promise<MockData> => {
      if (mockId.startsWith('pyq__')) {
        const [, rawCycle = '', levelCode = ''] = mockId.split('__');
        const targetCycle = decodeURIComponent(rawCycle);
        const pq = await contentService.getPYQs();
        const items = (pq.items ?? []).filter(
          (it) =>
            !it.isPlaceholder &&
            Boolean(it.stem?.trim()) &&
            Boolean(it.answer?.trim()) &&
            it.cycle === targetCycle &&
            it.levelCode === levelCode,
        );
        if (items.length === 0) throw new Error('PYQ paper not found');
        const qs: Question[] = items.map((it, idx) => {
          const partKey: MockPartKey =
            parsePaperPart(it.part) ??
            (levelCode === 'common'
              ? 'Part-I'
              : idx < 40
                ? 'Part-II'
                : 'Part-III');
          return {
            id: it.id,
            mockNo: idx + 1,
            part: partKey,
            section: it.section || 'english',
            sectionLabel:
              it.part ||
              (partKey === 'Part-I'
                ? 'Part-I: Language'
                : partKey === 'Part-II'
                  ? 'Part-II: General Studies'
                  : 'Part-III: English'),
            topic: it.topic || 'PYQ',
            subtopic: it.subtopic || it.topic || 'Official PYQ',
            stem: it.stem,
            options: {
              A: it.options?.A || '',
              B: it.options?.B || '',
              C: it.options?.C || '',
              D: it.options?.D || '',
              E: it.options?.E || 'Not Attempted',
            },
            answer: it.answer,
            explanation: it.explanation || '',
            difficulty: 'moderate',
            levels: levelCode === 'common' ? ['6-8', '9-10', '11-12'] : [levelCode],
            sourceRef: it.officialPaperId || `${targetCycle} Official Paper`,
          };
        });
        const label = levelCode === 'common' ? 'Common Qualifying' : `Classes ${levelCode}`;
        const mins = items.length >= 120 ? 150 : Math.max(20, items.length);
        return {
          id: mockId,
          level: levelCode,
          levelLabel: `${label} (${items.length >= 100 ? 'Official Recovered Paper' : 'Partial Official Extract'})`,
          number: 0,
          title: `${targetCycle} — ${label} Official PYQ`,
          durationMinutes: mins,
          totalQuestions: qs.length,
          maxMarks: qs.length,
          meritMarks: levelCode === 'common' ? 0 : qs.length,
          qualifyingPass: 9,
          negativeMark: 0,
          questions: qs,
        };
      }
      return contentService.getMock(mockId);
    };

    loadPaper()
      .then((m) => {
        if (!active) return;
        setMock(m);
        const totalSecs = m.durationMinutes * 60;
        const firstNum = m.questions[0] ? getQuestionNumber(m.questions[0], 0) : 1;
        setRemaining(totalSecs);
        setVisited([firstNum]);

        db.activeMock
          ?.get(mockId)
          .then((saved) => {
            if (!active || !saved) return;
            const dl = saved.deadlineAt || saved.startedAt + totalSecs * 1000;
            const secsLeft = getRemainingSeconds(dl);
            const restoredVisited =
              Array.isArray(saved.visited) && saved.visited.length > 0 ? saved.visited : [firstNum];
            const safeIdx = Math.min(
              Math.max(0, saved.currentIndex || 0),
              Math.max(0, m.questions.length - 1),
            );
            setSavedActive(saved);
            setDeadlineAt(dl);
            setResponses(saved.responses || {});
            setReview(saved.reviewMarks || []);
            setVisited(restoredVisited);
            setIdx(safeIdx);
            setRemaining(secsLeft);
            // Refresh-safe auto-resume: keep the candidate inside the active CBT session
            setStarted(true);
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) setLoadError(true);
      });

    return () => {
      active = false;
    };
  }, [mockId]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener?.('fullscreenchange', onFsChange);
    return () => document.removeEventListener?.('fullscreenchange', onFsChange);
  }, []);

  // Persist active exam state with immutable deadline timestamp (refresh-safe — timer NEVER resets!)
  useEffect(() => {
    if (!started || submitted || !mock || !deadlineAt) return;
    db.activeMock
      ?.put({
        mockId: mock.id,
        startedAt: deadlineAt - mock.durationMinutes * 60 * 1000,
        deadlineAt,
        remainingSeconds: remaining,
        currentIndex: idx,
        responses,
        reviewMarks: review,
        visited,
      })
      .catch(() => {});
  }, [started, submitted, mock, deadlineAt, idx, responses, review, visited, remaining]);

  const [submitError, setSubmitError] = useState<string | null>(null);

  const finalizeSubmit = useCallback(async () => {
    if (!mock || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitError(null);
    const latestResponses = responsesRef.current;
    const latestReview = reviewRef.current;
    const latestRemaining = remainingRef.current;
    const totalSecs = mock.durationMinutes * 60;
    const elapsed = Math.max(0, Math.min(totalSecs, totalSecs - latestRemaining));

    const score = calculateMockScore(
      mock.questions,
      latestResponses,
      getScoringConfigForPaper(mock.id, mock.negativeMark),
    );

    // Atomically persist completed attempt AND clear activeMock so active work is never lost on failure
    try {
      await db.transaction('rw', [db.activeMock, db.mockAttempts], async () => {
        await db.mockAttempts.add({
          mockId: mock.id,
          mockTitle: mock.title,
          level: mock.level,
          submittedAt: Date.now(),
          timeTakenSeconds: elapsed,
          responses: latestResponses,
          reviewMarks: latestReview,
          score,
        });
        await db.activeMock.delete(mock.id);
      });
    } catch (err) {
      submittedRef.current = false;
      setSubmitError(
        err instanceof Error
          ? `Could not save your exam (${err.message}). Your answers are still safe — please retry Submit.`
          : 'Could not save your exam. Your answers are still safe — please retry Submit.',
      );
      return;
    }

    setResult(score);
    setTimeTakenSeconds(elapsed);
    setSubmitted(true);
    setShowSubmitModal(false);
    setShowInstructionsModal(false);
    setShowPaperModal(false);
    setMobilePaletteOpen(false);
    setSavedActive(null);
  }, [mock]);

  // Deadline-based countdown timer (resistant to background tabs & browser refresh)
  useEffect(() => {
    if (!started || submitted || !mock || !deadlineAt) return;
    const tick = () => {
      const secs = getRemainingSeconds(deadlineAt);
      setRemaining(secs);
      remainingRef.current = secs;
      if (secs <= 0) {
        finalizeSubmit();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [started, submitted, mock, deadlineAt, finalizeSubmit]);

  const startFreshExam = () => {
    if (!mock) return;
    const totalSecs = mock.durationMinutes * 60;
    const dl = Date.now() + totalSecs * 1000;
    const firstNum = mock.questions[0] ? getQuestionNumber(mock.questions[0], 0) : 1;
    submittedRef.current = false;
    setResponses({});
    setReview([]);
    setVisited([firstNum]);
    setIdx(0);
    setResult(null);
    setSubmitted(false);
    setDeadlineAt(dl);
    setRemaining(totalSecs);
    setSavedActive(null);
    setStarted(true);
  };

  const handleResumeSaved = () => {
    if (!mock || !savedActive) return;
    const totalSecs = mock.durationMinutes * 60;
    const dl = savedActive.deadlineAt || savedActive.startedAt + totalSecs * 1000;
    const secsLeft = getRemainingSeconds(dl);
    const firstNum = mock.questions[0] ? getQuestionNumber(mock.questions[0], 0) : 1;
    setDeadlineAt(dl);
    setResponses(savedActive.responses || {});
    setReview(savedActive.reviewMarks || []);
    setVisited(savedActive.visited?.length ? savedActive.visited : [firstNum]);
    setIdx(Math.min(Math.max(0, savedActive.currentIndex || 0), Math.max(0, mock.questions.length - 1)));
    setRemaining(secsLeft);
    setStarted(true);
  };

  const handleDiscardAndRestart = async () => {
    if (!mock) return;
    try {
      await db.activeMock?.delete(mock.id);
    } catch {
      // ignore
    }
    const firstNum = mock.questions[0] ? getQuestionNumber(mock.questions[0], 0) : 1;
    setSavedActive(null);
    setResponses({});
    setReview([]);
    setVisited([firstNum]);
    setIdx(0);
    setDeadlineAt(null);
    setRemaining(mock.durationMinutes * 60);
    setDeclared(false);
    setStarted(false);
    setShowInstructionsModal(false);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Graceful fallback when fullscreen API is unavailable (e.g. jsdom / restricted iframe)
    }
  };

  const paletteStats = useMemo(() => {
    if (!mock) {
      return {
        answered: 0,
        notAnswered: 0,
        notVisited: 0,
        marked: 0,
        answeredMarked: 0,
        partCounts: {
          'Part-I': { total: 0, answered: 0, answeredAD: 0, optionE: 0, blankVisited: 0, notVisited: 0, blankAll: 0, marked: 0 },
          'Part-II': { total: 0, answered: 0, answeredAD: 0, optionE: 0, blankVisited: 0, notVisited: 0, blankAll: 0, marked: 0 },
          'Part-III': { total: 0, answered: 0, answeredAD: 0, optionE: 0, blankVisited: 0, notVisited: 0, blankAll: 0, marked: 0 },
        },
      };
    }

    const reviewSet = new Set(review);
    const visitedSet = new Set(visited);
    let answered = 0;
    let notAnswered = 0;
    let notVisited = 0;
    let marked = 0;
    let answeredMarked = 0;

    const partCounts: Record<
      MockPartKey,
      {
        total: number;
        answered: number;
        answeredAD: number;
        optionE: number;
        blankVisited: number;
        notVisited: number;
        blankAll: number;
        marked: number;
      }
    > = {
      'Part-I': { total: 0, answered: 0, answeredAD: 0, optionE: 0, blankVisited: 0, notVisited: 0, blankAll: 0, marked: 0 },
      'Part-II': { total: 0, answered: 0, answeredAD: 0, optionE: 0, blankVisited: 0, notVisited: 0, blankAll: 0, marked: 0 },
      'Part-III': { total: 0, answered: 0, answeredAD: 0, optionE: 0, blankVisited: 0, notVisited: 0, blankAll: 0, marked: 0 },
    };

    mock.questions.forEach((mq, i) => {
      const n = getQuestionNumber(mq, i);
      const part = getQuestionPart(mq, i);
      const chosen = responses[n];
      const hasAns = Boolean(chosen);
      const isRev = reviewSet.has(n);
      const isVis = visitedSet.has(n);

      if (hasAns && isRev) answeredMarked += 1;
      else if (!hasAns && isRev) marked += 1;
      else if (hasAns) answered += 1;
      else if (isVis) notAnswered += 1;
      else notVisited += 1;

      const pc = partCounts[part];
      pc.total += 1;
      if (hasAns) pc.answered += 1;
      if (chosen && chosen !== 'E') pc.answeredAD += 1;
      else if (chosen === 'E') pc.optionE += 1;
      else {
        pc.blankAll += 1;
        if (isVis) pc.blankVisited += 1;
        else pc.notVisited += 1;
      }
      if (isRev) pc.marked += 1;
    });

    return { answered, notAnswered, notVisited, marked, answeredMarked, partCounts };
  }, [mock, responses, review, visited]);

  if (loadError) {
    return (
      <div className="max-w-xl mx-auto card p-6 space-y-3 text-center">
        <div className="text-base font-bold text-rose-700 dark:text-rose-400">Unable to load mock test</div>
        <p className="text-xs text-muted">The requested mock test ({mockId}) could not be loaded.</p>
        <Link to="/mocks" className="btn-primary text-xs">Back to Mock Tests</Link>
      </div>
    );
  }

  if (!mock) {
    return <div className="card p-6 text-sm text-muted">Loading mock test simulator...</div>;
  }

  // ==================== POST-SUBMIT CBT SCORECARD & REVIEW ====================
  if (submitted && result) {
    const reviewSet = new Set(review);
    const reviewCounts = {
      all: mock.questions.length,
      correct: 0,
      incorrect: 0,
      unattempted: 0,
      marked: 0,
    };

    const annotatedQuestions = mock.questions.map((mq, i) => {
      const num = getQuestionNumber(mq, i);
      const part = getQuestionPart(mq, i);
      const chosen = responses[num];
      const isCorrect = Boolean(chosen && chosen !== 'E' && chosen === mq.answer);
      const isOptE = chosen === 'E';
      const isBlank = !chosen;
      const isIncorrect = Boolean(chosen && chosen !== 'E' && chosen !== mq.answer);
      const isMarked = reviewSet.has(num);

      if (isCorrect) reviewCounts.correct += 1;
      if (isIncorrect) reviewCounts.incorrect += 1;
      if (isOptE || isBlank) reviewCounts.unattempted += 1;
      if (isMarked) reviewCounts.marked += 1;

      return { mq, num, part, chosen, isCorrect, isOptE, isBlank, isIncorrect, isMarked };
    });

    const filteredReview = annotatedQuestions.filter((item) => {
      if (reviewFilter === 'correct') return item.isCorrect;
      if (reviewFilter === 'incorrect') return item.isIncorrect;
      if (reviewFilter === 'unattempted') return item.isOptE || item.isBlank;
      if (reviewFilter === 'marked') return item.isMarked;
      return true;
    });

    return (
      <div className="space-y-5 max-w-6xl mx-auto">
        {/* Scorecard Hero */}
        <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-teal-800 text-white p-6 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-teal-200 font-semibold">
                BPSC TRE 4.0 CBT Examination Scorecard
              </div>
              <h1 className="text-2xl font-bold mt-1">{mock.title}</h1>
              <div className="text-xs text-slate-200 mt-1">
                Candidate: <b>{candidateName}</b> &middot; Level: {mock.levelLabel} &middot; Time Taken:{' '}
                <span className="font-mono font-semibold">{formatHMS(timeTakenSeconds)}</span>
              </div>
            </div>
            <span
              className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide ${
                result.qualifyingTotal === 0
                  ? 'bg-slate-500/80 text-white'
                  : result.qualifyingPassed
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
              }`}
            >
              Part-I Qualifying: {result.qualifyingTotal === 0 ? 'N/A' : result.qualifyingPassed ? 'PASS' : 'FAIL'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
            <div className="rounded-xl bg-white/10 p-3">
              <div className="text-2xl sm:text-3xl font-bold">
                {result.meritScore}/{result.meritMax}
              </div>
              <div className="text-xs text-teal-100">Merit Score (Part II+III)</div>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <div className="text-2xl sm:text-3xl font-bold">
                {result.qualifyingTotal === 0 ? 'N/A' : `${result.qualifyingCorrect}/${result.qualifyingTotal}`}
              </div>
              <div className="text-xs text-teal-100">
                Qualifying ({result.qualifyingTotal === 0 ? 'N/A' : result.qualifyingPassed ? 'PASS' : 'FAIL'})
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <div className="text-2xl sm:text-3xl font-bold">{result.accuracyPercent}%</div>
              <div className="text-xs text-teal-100">Merit Accuracy</div>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <div className="text-2xl sm:text-3xl font-bold">−{result.negativeDeducted}</div>
              <div className="text-xs text-teal-100">Negative Marks Deducted</div>
            </div>
            <div className="rounded-xl bg-white/10 p-3 col-span-2 sm:col-span-1">
              <div className="text-2xl sm:text-3xl font-bold font-mono">{formatHMS(timeTakenSeconds)}</div>
              <div className="text-xs text-teal-100">Time Taken</div>
            </div>
          </div>
        </div>

        {/* Merit Breakdown Summary Strip */}
        <div className="card p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div>
            <b>Correct (Merit):</b> {result.meritCorrect}
          </div>
          <div>
            <b>Wrong (Merit):</b> {result.meritIncorrect}
          </div>
          <div>
            <b>Option (E) Safe:</b> {result.meritOptionE}
          </div>
          <div>
            <b>Blank (−1/3 Penalty):</b> {result.meritBlank}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <Link to="/mocks" className="btn-primary text-xs">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Mock Tests
          </Link>
          <button
            onClick={() => downloadMockResultPdf(mock.title, mock.level, result, mock.questions, responses)}
            className="btn-teal text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF Report
          </button>
          <button onClick={() => window.print()} className="btn-ghost text-xs">
            <Printer className="w-3.5 h-3.5" /> Print Result
          </button>
          <button onClick={handleDiscardAndRestart} className="btn-ghost text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Retake Mock
          </button>
        </div>

        {/* Section-Wise Performance Table */}
        <div className="card p-5 space-y-3">
          <h2 className="text-base font-bold">Section-Wise Performance Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                  <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Section</th>
                  <th className="text-center px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Total</th>
                  <th className="text-center px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Correct</th>
                  <th className="text-center px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Wrong</th>
                  <th className="text-center px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Option (E)</th>
                  <th className="text-center px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Blank</th>
                  <th className="text-center px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Net Score</th>
                </tr>
              </thead>
              <tbody>
                {PART_DEFS.map((p) => {
                  const sw = result.sectionWise[p.key] || { correct: 0, wrong: 0, optionE: 0, blank: 0, total: 0 };
                  const net =
                    p.key === 'Part-I'
                      ? sw.total === 0
                        ? 'N/A'
                        : `${sw.correct} / ${sw.total} (${result.qualifyingPassed ? 'PASS' : 'FAIL'})`
                      : `${Number((sw.correct - (sw.wrong + sw.blank) * SCORING_CONFIG.negativeMarkWrong).toFixed(2))} / ${sw.total}`;
                  return (
                    <tr key={p.key} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="px-3 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>
                        {p.tabLabel}
                      </td>
                      <td className="px-3 py-2 text-center border" style={{ borderColor: 'var(--border-subtle)' }}>{sw.total}</td>
                      <td className="px-3 py-2 text-center font-semibold text-emerald-700 dark:text-emerald-400 border" style={{ borderColor: 'var(--border-subtle)' }}>{sw.correct}</td>
                      <td className="px-3 py-2 text-center font-semibold text-rose-700 dark:text-rose-400 border" style={{ borderColor: 'var(--border-subtle)' }}>{sw.wrong}</td>
                      <td className="px-3 py-2 text-center border" style={{ borderColor: 'var(--border-subtle)' }}>{sw.optionE}</td>
                      <td className="px-3 py-2 text-center border" style={{ borderColor: 'var(--border-subtle)' }}>{sw.blank}</td>
                      <td className="px-3 py-2 text-center font-bold border" style={{ borderColor: 'var(--border-subtle)' }}>{net}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Filterable Question-by-Question Review */}
        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">Question-by-Question Review</h2>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Review question filters">
              {(
                [
                  ['all', `All (${reviewCounts.all})`],
                  ['correct', `Correct (${reviewCounts.correct})`],
                  ['incorrect', `Incorrect (${reviewCounts.incorrect})`],
                  ['unattempted', `Option E / Blank (${reviewCounts.unattempted})`],
                  ['marked', `Marked for Review (${reviewCounts.marked})`],
                ] as [ReviewFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={reviewFilter === key}
                  onClick={() => setReviewFilter(key)}
                  className={reviewFilter === key ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredReview.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">
              No questions match this review filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReview.map(({ mq, num, part, chosen, isCorrect, isOptE, isBlank, isMarked }) => (
                <div
                  key={mq.id}
                  className="border rounded-xl p-4 space-y-2.5 text-xs"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded font-bold badge-theme">Q{num}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200 font-medium">
                        {part}
                      </span>
                      {mq.subtopic && (
                        <span className="px-2 py-0.5 rounded border text-muted" style={{ borderColor: 'var(--border)' }}>
                          {mq.subtopic}
                        </span>
                      )}
                      {isMarked && (
                        <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200 font-semibold">
                          Marked for Review
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-bold ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isOptE || isBlank
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isCorrect ? 'Correct' : isOptE ? 'Option (E) Safe' : isBlank ? 'Blank (−1/3 in Merit)' : 'Incorrect'}
                    </span>
                  </div>

                  {mq.passage && <PassageCard title={mq.passageTitle} passage={mq.passage} compact />}
                  <div className={`text-sm font-semibold ${hasHindi(mq.stem) ? 'hindi' : ''}`}>
                    <b>{num}.</b> {mq.stem}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
                      const txt = mq.options[k] || (k === 'E' ? 'Not Attempted (0 penalty)' : '');
                      const isKey = mq.answer === k;
                      const isUser = chosen === k;
                      let cls = 'border bg-white/60 dark:bg-slate-900/40';
                      if (isKey) cls = 'opt-btn-correct border';
                      else if (isUser && !isCorrect && k !== 'E') cls = 'opt-btn-wrong border';
                      else if (isUser) cls = 'opt-btn-selected border';
                      return (
                        <div
                          key={k}
                          className={`rounded-lg px-3 py-1.5 flex items-center justify-between gap-2 ${cls} ${
                            hasHindi(txt) ? 'hindi' : ''
                          }`}
                          style={!isKey && !isUser ? { borderColor: 'var(--border-subtle)' } : undefined}
                        >
                          <span>
                            <b>({k})</b> {txt}
                          </span>
                          {isKey && <span className="text-[11px] font-bold uppercase shrink-0">Key</span>}
                          {isUser && !isKey && <span className="text-[11px] font-bold uppercase shrink-0">Yours</span>}
                        </div>
                      );
                    })}
                  </div>

                  <div className="font-semibold text-secondary">
                    Your answer: {chosen ? `(${chosen})` : 'Blank'} &middot; Correct: ({mq.answer})
                  </div>

                  {mq.explanation && (
                    <div className={`acad-box acad-def my-1 ${hasHindi(mq.explanation) ? 'hindi' : ''}`}>
                      <b>Explanation:</b> {mq.explanation}
                    </div>
                  )}

                  {mq.solutionSteps && mq.solutionSteps.length > 0 && (
                    <div className="acad-box acad-rule my-1">
                      <div className="font-bold mb-1">Step-by-Step Solution:</div>
                      <ol className="list-decimal pl-5 space-y-0.5">
                        {mq.solutionSteps.map((step, sIdx) => (
                          <li key={sIdx} className={hasHindi(step) ? 'hindi' : ''}>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {mq.sourceRef && (
                    <div className="text-[11px] text-muted">
                      <b>Reference:</b> {mq.sourceRef}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== PRE-EXAM CBT INSTRUCTION SCREEN ====================
  if (!started) {
    const savedAnswersCount = savedActive ? Object.keys(savedActive.responses || {}).length : 0;

    return (
      <div className="max-w-4xl mx-auto space-y-5">
        {savedActive && (
          <div className="callout-warn-theme p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> In-Progress CBT Session Detected
              </div>
              <p className="text-xs mt-0.5">
                You have {savedAnswersCount} saved response(s) and{' '}
                <span className="font-mono font-bold">{formatHMS(getRemainingSeconds(savedActive.deadlineAt))}</span>{' '}
                remaining on your deadline timer.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={handleResumeSaved} className="btn-teal text-xs">
                Resume In-Progress Exam
              </button>
              <button onClick={handleDiscardAndRestart} className="btn-ghost text-xs">
                Discard &amp; Restart
              </button>
            </div>
          </div>
        )}

        <div className="card p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded text-xs font-semibold badge-theme">{mock.levelLabel}</span>
                <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
                  BPSC TRE 4.0 CBT Mode
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold">{mock.title}</h1>
              <p className="text-xs text-muted mt-1">Candidate: <b>{candidateName}</b></p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="card-elevated px-3 py-2">
                <div className="font-bold text-sm">{mock.durationMinutes} min</div>
                <div className="text-[11px] text-muted">Duration</div>
              </div>
              <div className="card-elevated px-3 py-2">
                <div className="font-bold text-sm">{mock.totalQuestions}</div>
                <div className="text-[11px] text-muted">Total Questions</div>
              </div>
              <div className="card-elevated px-3 py-2">
                <div className="font-bold text-sm">{mock.meritMarks}</div>
                <div className="text-[11px] text-muted">Max Merit Marks</div>
              </div>
            </div>
          </div>

          {/* BPSC TRE 4.0 Pattern & Negative Marking Table */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> BPSC TRE 4.0 Examination Pattern &amp; Negative Marking Rules
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Section</th>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Questions</th>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Marking Scheme</th>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Role</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-3 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>Part-I: Language (Hindi &amp; English)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Q1–30 (30 Qs)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>+1 per correct &middot; Qualifying &ge; 9</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Qualifying Only</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-3 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>Part-II: General Studies</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Q31–70 (40 Qs)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>+1 / −1/3 (Wrong &amp; Blank without Option E)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Merit (40 Marks)</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-3 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>Part-III: English</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Q71–150 (80 Qs)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>+1 / −1/3 (Wrong &amp; Blank without Option E)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Merit (80 Marks)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>Option (E): Not Attempted</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>All Questions</td>
                    <td className="px-3 py-2 font-semibold text-emerald-700 dark:text-emerald-400 border" style={{ borderColor: 'var(--border-subtle)' }}>0 penalty (Safe Skip)</td>
                    <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>Avoids −1/3 Blank Penalty</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="callout-warn-theme">
              {SCORING_CONFIG.ruleDisclosure}
            </div>
          </div>

          {/* 5-State CBT Palette Legend */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold">Question Palette Status Symbols</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              <div className="flex items-center gap-2.5 card-elevated p-2.5">
                <span className="w-7 h-7 rounded bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">1</span>
                <span><b>Answered:</b> Response saved (A–E).</span>
              </div>
              <div className="flex items-center gap-2.5 card-elevated p-2.5">
                <span className="w-7 h-7 rounded bg-rose-500 text-white font-bold flex items-center justify-center shrink-0">2</span>
                <span><b>Not Answered:</b> Visited, no option selected.</span>
              </div>
              <div className="flex items-center gap-2.5 card-elevated p-2.5">
                <span className="w-7 h-7 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center shrink-0">3</span>
                <span><b>Not Visited:</b> Not opened yet.</span>
              </div>
              <div className="flex items-center gap-2.5 card-elevated p-2.5">
                <span className="w-7 h-7 rounded bg-purple-600 text-white font-bold flex items-center justify-center shrink-0">4</span>
                <span><b>Marked for Review:</b> Flagged without answer.</span>
              </div>
              <div className="flex items-center gap-2.5 card-elevated p-2.5 sm:col-span-2 lg:col-span-2">
                <span className="relative w-7 h-7 rounded bg-indigo-700 text-white font-bold flex items-center justify-center shrink-0">
                  5
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white" />
                </span>
                <span><b>Answered &amp; Marked for Review:</b> Considered for evaluation &amp; flagged for review.</span>
              </div>
            </div>
          </div>

          {/* Mandatory Declaration */}
          <label
            className="flex items-start gap-2.5 p-3.5 rounded-xl border cursor-pointer text-xs select-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
          >
            <input
              type="checkbox"
              checked={declared}
              onChange={(e) => setDeclared(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-teal-700 shrink-0"
            />
            <span className="font-medium leading-relaxed">
              I have read and understood the examination instructions, Option (E) rule, and −1/3 negative marking scheme.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={startFreshExam}
              disabled={!declared}
              className="btn-teal px-6 py-2.5 text-sm"
            >
              Start Examination
            </button>
            <Link to="/mocks" className="btn-ghost px-4 py-2.5 text-sm">
              Cancel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== DISTRACTION-FREE FULL-VIEWPORT CBT SHELL ====================
  const q = mock.questions[idx];
  const qNum = getQuestionNumber(q, idx);
  const activePart = getQuestionPart(q, idx);
  const chosen = responses[qNum];
  const isMarked = review.includes(qNum);
  const warningLevel = getTimerWarningLevel(remaining, mock.durationMinutes * 60);

  const gotoQ = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= mock.questions.length) return;
    setIdx(nextIdx);
    const n = getQuestionNumber(mock.questions[nextIdx], nextIdx);
    setVisited((v) => (v.includes(n) ? v : [...v, n]));
    if (layoutMode === 'full-paper') {
      setTimeout(() => {
        document.getElementById(`fp-q-${n}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }, 25);
    }
  };

  const handleJumpToPart = (partKey: MockPartKey) => {
    const targetIdx = mock.questions.findIndex((mq, i) => getQuestionPart(mq, i) === partKey);
    if (targetIdx >= 0) gotoQ(targetIdx);
  };

  const handleMarkForReviewAndNext = () => {
    setReview((r) => (r.includes(qNum) ? r : [...r, qNum]));
    if (idx < mock.questions.length - 1) {
      gotoQ(idx + 1);
    }
  };

  const handleUnmarkReview = () => {
    setReview((r) => r.filter((x) => x !== qNum));
  };

  const handleClearResponse = () => {
    setResponses((prev) => {
      if (!(qNum in prev)) return prev;
      const next = { ...prev };
      delete next[qNum];
      return next;
    });
  };

  const paletteQuestions = mock.questions
    .map((mq, i) => ({ mq, i, n: getQuestionNumber(mq, i), part: getQuestionPart(mq, i) }))
    .filter((item) => paletteScope === 'all' || item.part === activePart);

  const totalMeritBlankCount =
    paletteStats.partCounts['Part-II'].blankAll + paletteStats.partCounts['Part-III'].blankAll;

  const renderPaletteContent = (isMobile = false) => (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="text-xs font-bold uppercase tracking-wider text-muted">Question Palette</div>
        {isMobile && (
          <button
            onClick={() => setMobilePaletteOpen(false)}
            className="p-1 rounded hover:opacity-80"
            aria-label="Close palette"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 5-State Live Counter Legend */}
      <div className="p-3 border-b grid grid-cols-2 gap-1.5 text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
            {paletteStats.answered}
          </span>
          <span className="truncate">Answered</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded bg-rose-500 text-white font-bold flex items-center justify-center shrink-0">
            {paletteStats.notAnswered}
          </span>
          <span className="truncate">Not Answered</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center shrink-0">
            {paletteStats.notVisited}
          </span>
          <span className="truncate">Not Visited</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded bg-purple-600 text-white font-bold flex items-center justify-center shrink-0">
            {paletteStats.marked}
          </span>
          <span className="truncate">Marked for Review</span>
        </div>
        <div className="flex items-center gap-1.5 col-span-2">
          <span className="relative w-5 h-5 rounded bg-indigo-700 text-white font-bold flex items-center justify-center shrink-0">
            {paletteStats.answeredMarked}
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-white" />
          </span>
          <span className="truncate">Answered &amp; Marked</span>
        </div>
      </div>

      {/* Current Section vs All Qs Toggle */}
      <div className="px-3 pt-2.5 pb-1 flex gap-1.5">
        <button
          onClick={() => setPaletteScope('section')}
          className={`flex-1 py-1.5 px-2 rounded text-[11px] font-semibold border transition ${
            paletteScope === 'section' ? 'bg-indigo-700 text-white border-indigo-700' : 'btn-ghost'
          }`}
        >
          Current Section
        </button>
        <button
          onClick={() => setPaletteScope('all')}
          className={`flex-1 py-1.5 px-2 rounded text-[11px] font-semibold border transition ${
            paletteScope === 'all' ? 'bg-indigo-700 text-white border-indigo-700' : 'btn-ghost'
          }`}
        >
          All {mock.questions.length} Qs
        </button>
      </div>

      {/* Question Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
          {paletteQuestions.map(({ n, i }) => {
            const ans = Boolean(responses[n]);
            const rev = review.includes(n);
            const vis = visited.includes(n);
            let cls = 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
            if (ans && rev) cls = 'bg-indigo-700 text-white';
            else if (rev) cls = 'bg-purple-600 text-white';
            else if (ans) cls = 'bg-emerald-600 text-white';
            else if (vis) cls = 'bg-rose-500 text-white';

            return (
              <button
                key={n}
                onClick={() => {
                  gotoQ(i);
                  if (isMobile) setMobilePaletteOpen(false);
                }}
                aria-label={`Question ${n}`}
                className={`relative h-8 rounded text-xs font-bold transition ${cls} ${
                  i === idx ? 'ring-2 ring-amber-400 ring-offset-1' : ''
                }`}
              >
                {n}
                {ans && rev && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-white" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Submit CTA */}
      <div className="p-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="text-[11px] text-muted flex items-center justify-between">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Attempted
          </span>
          <span className="font-bold">
            {Object.keys(responses).length} / {mock.questions.length}
          </span>
        </div>
        <button
          onClick={() => setShowSubmitModal(true)}
          className="btn-teal w-full py-2.5 text-xs font-bold"
        >
          <Send className="w-3.5 h-3.5" /> Submit Exam
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top CBT Header */}
      <header
        className="shrink-0 border-b px-3 sm:px-5 py-2 space-y-2"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-bold truncate">{mock.title}</div>
            <div className="text-[11px] text-muted flex items-center gap-2 truncate">
              <span className="inline-flex items-center gap-1">
                <User className="w-3 h-3" /> {candidateName}
              </span>
              <span>&middot;</span>
              <span>{mock.levelLabel}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Layout Mode Switcher: Full Paper (default) vs CBT — preserves timer & all answers */}
            <div
              className="inline-flex rounded-lg border p-0.5 text-[11px] font-semibold"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}
              role="group"
              aria-label="Exam display mode"
            >
              <button
                type="button"
                aria-pressed={layoutMode === 'full-paper'}
                onClick={() => handleLayoutModeChange('full-paper')}
                className={`px-2 py-1 rounded-md transition ${
                  layoutMode === 'full-paper'
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-muted hover:opacity-80'
                }`}
              >
                Full Paper
              </button>
              <button
                type="button"
                aria-pressed={layoutMode === 'cbt'}
                onClick={() => handleLayoutModeChange('cbt')}
                className={`px-2 py-1 rounded-md transition ${
                  layoutMode === 'cbt'
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-muted hover:opacity-80'
                }`}
              >
                CBT
              </button>
            </div>

            {/* Deadline Countdown Timer */}
            <div
              data-warning-level={warningLevel}
              aria-label="Exam countdown timer"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-xs sm:text-sm font-bold ${getTimerBadgeClasses(
                warningLevel,
              )}`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{formatHMS(remaining)}</span>
            </div>

            <button
              onClick={() => setShowPaperModal(true)}
              className="btn-ghost py-1.5 px-2.5 text-xs"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Question Paper</span>
            </button>

            <button
              onClick={() => setShowInstructionsModal(true)}
              className="btn-ghost py-1.5 px-2.5 text-xs"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Instructions</span>
            </button>

            <button
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="btn-ghost py-1.5 px-2 text-xs hidden sm:inline-flex"
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => setMobilePaletteOpen(true)}
              className="btn-ghost py-1.5 px-2.5 text-xs lg:hidden"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Palette</span>
            </button>

            <Link to="/mocks" className="btn-ghost py-1.5 px-2.5 text-xs">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause &amp; Exit</span>
            </Link>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Exam Sections">
          {PART_DEFS.map((p) => {
            const pc = paletteStats.partCounts[p.key];
            const isActivePart = activePart === p.key;
            const disabledTab = pc.total === 0;
            return (
              <button
                key={p.key}
                role="tab"
                aria-selected={isActivePart}
                disabled={disabledTab}
                onClick={() => {
                  handleJumpToPart(p.key);
                  if (layoutMode === 'full-paper') {
                    setTimeout(() => {
                      document.getElementById(`fp-part-${p.key}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
                    }, 30);
                  }
                }}
                className={`shrink-0 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
                  isActivePart
                    ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                    : 'hover:opacity-90'
                } ${disabledTab ? 'opacity-40 cursor-not-allowed' : ''}`}
                style={
                  !isActivePart
                    ? { backgroundColor: 'var(--elevated)', color: 'var(--text)', borderColor: 'var(--border)' }
                    : undefined
                }
              >
                <span>{p.tabLabel}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                    isActivePart ? 'bg-white/20 text-white' : 'badge-theme'
                  }`}
                >
                  {pc.answered}/{pc.total}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Two-Column CBT Body */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Question Pane */}
        <section className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Question Sub-Header */}
          <div
            className="shrink-0 px-4 sm:px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-sm">
                Question No. {qNum} of {mock.questions.length}
              </span>
              <span className="px-2 py-0.5 rounded badge-theme font-semibold">{activePart}</span>
              {q.subtopic && (
                <span className="px-2 py-0.5 rounded border text-muted" style={{ borderColor: 'var(--border)' }}>
                  {q.subtopic}
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded font-semibold ${
                  activePart === 'Part-I'
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                }`}
              >
                {activePart === 'Part-I' ? 'Qualifying (+1 / 0)' : '+1 / −1/3'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setStemFontSize((s) => Math.max(13, s - 1))}
                aria-label="Decrease font size"
                className="btn-ghost py-1 px-2 text-xs font-bold"
              >
                A-
              </button>
              <button
                onClick={() => setStemFontSize((s) => Math.min(22, s + 1))}
                aria-label="Increase font size"
                className="btn-ghost py-1 px-2 text-xs font-bold"
              >
                A+
              </button>
            </div>
          </div>

          {/* Scrollable Question Area: Full Paper Mode OR Single-Question CBT Mode */}
          {layoutMode === 'full-paper' ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {PART_DEFS.map((pDef) => {
                const sectionItems = mock.questions
                  .map((qq, ii) => ({ qq, ii, num: getQuestionNumber(qq, ii), part: getQuestionPart(qq, ii) }))
                  .filter((x) => x.part === pDef.key);
                if (sectionItems.length === 0) return null;
                return (
                  <div key={pDef.key} id={`fp-part-${pDef.key}`} className="max-w-4xl mx-auto space-y-3 scroll-mt-4">
                    <div
                      className="rounded-xl px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2"
                      style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
                    >
                      <span className="font-bold text-sm">{pDef.tabLabel}</span>
                      <span className="text-[11px] font-semibold text-muted">{pDef.markingLabel}</span>
                    </div>

                    {sectionItems.map(({ qq, ii, num }) => {
                      const selAns = responses[num];
                      const marked = review.includes(num);
                      return (
                        <article
                          key={qq.id}
                          id={`fp-q-${num}`}
                          className="card p-4 sm:p-5 space-y-3 scroll-mt-4"
                          style={{ fontSize: `${stemFontSize}px` }}
                          onClick={() => {
                            if (idx !== ii) setIdx(ii);
                            setVisited((prev) => (prev.includes(num) ? prev : [...prev, num]));
                          }}
                        >
                          {qq.passage && <PassageCard title={qq.passageTitle} passage={qq.passage} compact />}
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className={`font-semibold leading-relaxed flex-1 min-w-0 ${hasHindi(qq.stem) ? 'hindi' : ''}`}>
                              <span className="text-indigo-700 dark:text-teal-300 font-bold mr-1.5">Q{num}.</span>
                              {qq.stem}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReview((prev) =>
                                    prev.includes(num) ? prev.filter((x) => x !== num) : [...prev, num],
                                  );
                                }}
                                className={`px-2 py-1 rounded text-[11px] font-semibold border transition ${
                                  marked
                                    ? 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-900/40 dark:text-purple-200 dark:border-purple-700'
                                    : 'text-muted hover:opacity-80'
                                }`}
                                style={!marked ? { borderColor: 'var(--border)' } : undefined}
                              >
                                <Flag className={`w-3 h-3 inline mr-1 ${marked ? 'fill-purple-600' : ''}`} />
                                {marked ? 'Marked' : 'Review'}
                              </button>
                              {selAns && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setResponses((prev) => {
                                      const next = { ...prev };
                                      delete next[num];
                                      return next;
                                    });
                                  }}
                                  className="px-2 py-1 rounded text-[11px] text-muted border hover:opacity-80"
                                  style={{ borderColor: 'var(--border)' }}
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2" role="radiogroup" aria-label={`Options for Question ${num}`}>
                            {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
                              const rawTxt = qq.options[k];
                              const txt =
                                k === 'E'
                                  ? rawTxt && rawTxt.toLowerCase() !== 'not attempted'
                                    ? `${rawTxt} (0 penalty)`
                                    : 'Not Attempted (0 penalty)'
                                  : rawTxt || '';
                              const sel = selAns === k;
                              return (
                                <button
                                  key={k}
                                  type="button"
                                  role="radio"
                                  aria-checked={sel}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setResponses((prev) => ({ ...prev, [num]: k }));
                                    setVisited((prev) => (prev.includes(num) ? prev : [...prev, num]));
                                  }}
                                  className={`${sel ? 'opt-btn opt-btn-selected' : 'opt-btn'} ${k === 'E' ? 'md:col-span-2' : ''} py-2 px-3 ${hasHindi(txt) ? 'hindi' : ''}`}
                                  style={{ fontSize: `${Math.max(13, stemFontSize - 1)}px` }}
                                >
                                  <span className="flex items-start gap-2 text-left">
                                    <span
                                      className={`mt-0.5 w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                        sel ? 'border-indigo-600 bg-indigo-600' : 'border-slate-400'
                                      }`}
                                    >
                                      {sel && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                    </span>
                                    <span>
                                      <b>({k})</b> {txt}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}

              <div className="max-w-4xl mx-auto pt-2 pb-6 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted">
                  Answered <b>{Object.keys(responses).length}</b> of <b>{mock.questions.length}</b> &middot; Marked for Review: <b>{review.length}</b>
                </span>
                <button onClick={() => setShowSubmitModal(true)} className="btn-teal px-5 py-2.5 text-sm font-bold">
                  <Send className="w-4 h-4" /> Submit Examination
                </button>
              </div>
            </div>
          ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div
              className="max-w-3xl mx-auto card p-5 sm:p-6 space-y-5"
              style={{ fontSize: `${stemFontSize}px` }}
            >
              {q.passage && <PassageCard title={q.passageTitle} passage={q.passage} />}
              <div className={`font-semibold leading-relaxed ${hasHindi(q.stem) ? 'hindi' : ''}`}>
                <span className="text-indigo-700 dark:text-teal-300 font-bold mr-1.5">Q{qNum}.</span>
                {q.stem}
              </div>

              <div className="space-y-2.5" role="radiogroup" aria-label={`Options for Question ${qNum}`}>
                {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
                  const rawTxt = q.options[k];
                  const txt =
                    k === 'E'
                      ? rawTxt && rawTxt.toLowerCase() !== 'not attempted'
                        ? `${rawTxt} (0 penalty)`
                        : 'Not Attempted (0 penalty)'
                      : rawTxt || '';
                  const sel = chosen === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={sel}
                      onClick={() => setResponses((prev) => ({ ...prev, [qNum]: k }))}
                      className={`${sel ? 'opt-btn opt-btn-selected' : 'opt-btn'} ${hasHindi(txt) ? 'hindi' : ''}`}
                      style={{ fontSize: `${Math.max(13, stemFontSize - 1)}px` }}
                    >
                      <span className="flex items-start gap-2.5 text-left">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            sel ? 'border-indigo-600 bg-indigo-600' : 'border-slate-400'
                          }`}
                        >
                          {sel && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                        <span>
                          <b>({k})</b> {txt}
                        </span>
                      </span>
                      {k === 'E' && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-muted shrink-0">
                          Safe Skip
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          )}

          {/* Bottom CBT Action Bar */}
          {layoutMode === 'cbt' && (
          <footer
            className="shrink-0 border-t px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={handleMarkForReviewAndNext} className="btn-ghost text-xs">
                <Flag className={`w-3.5 h-3.5 ${isMarked ? 'text-purple-600 fill-purple-600' : ''}`} />
                <span>Mark for Review &amp; Next</span>
              </button>
              {isMarked && (
                <button onClick={handleUnmarkReview} className="btn-ghost text-xs">
                  Unmark Review
                </button>
              )}
              <button onClick={handleClearResponse} className="btn-ghost text-xs">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Response</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={idx === 0}
                onClick={() => gotoQ(idx - 1)}
                className="btn-ghost text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Previous
              </button>
              <button
                disabled={idx === mock.questions.length - 1}
                onClick={() => gotoQ(idx + 1)}
                className="btn-primary text-xs"
              >
                Save &amp; Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </footer>
          )}
        </section>

        {/* Right CBT Palette Sidebar (Desktop) */}
        <aside
          className="hidden lg:flex w-80 xl:w-96 shrink-0 flex-col border-l overflow-hidden"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {renderPaletteContent(false)}
        </aside>
      </div>

      {/* Mobile Palette Drawer */}
      {mobilePaletteOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/50" onClick={() => setMobilePaletteOpen(false)}>
          <div
            className="w-80 max-w-[90vw] h-full flex flex-col shadow-2xl"
            style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {renderPaletteContent(true)}
          </div>
        </div>
      )}

      {/* Instructions Modal */}
      {showInstructionsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowInstructionsModal(false)}>
          <div
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Examination Instructions"
          >
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-bold text-sm flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-teal-600" /> Examination Instructions &amp; Marking Scheme
              </div>
              <button onClick={() => setShowInstructionsModal(false)} className="p-1 rounded hover:opacity-80" aria-label="Close instructions">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="callout-warn-theme">{SCORING_CONFIG.ruleDisclosure}</div>
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Part</th>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Range</th>
                    <th className="text-left px-3 py-2 border" style={{ borderColor: 'var(--border)' }}>Rule</th>
                  </tr>
                </thead>
                <tbody>
                  {PART_DEFS.map((p) => (
                    <tr key={p.key} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="px-3 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>{p.shortLabel}</td>
                      <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>{p.tabLabel.match(/\(([^)]+)\)/)?.[1]}</td>
                      <td className="px-3 py-2 border" style={{ borderColor: 'var(--border-subtle)' }}>{p.markingLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1.5">
                <div className="font-bold">5-State Palette Legend</div>
                <ul className="list-disc pl-5 space-y-1 text-secondary">
                  <li><b>Green (Answered):</b> Response recorded for evaluation.</li>
                  <li><b>Red (Not Answered):</b> Visited without selecting an option.</li>
                  <li><b>Grey (Not Visited):</b> Question has not been opened yet.</li>
                  <li><b>Purple (Marked for Review):</b> Flagged for review without an answer.</li>
                  <li><b>Indigo + Green Dot (Answered &amp; Marked):</b> Answered and flagged for final check.</li>
                </ul>
              </div>
            </div>
            <div className="px-5 py-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <button onClick={handleDiscardAndRestart} className="btn-ghost text-xs text-rose-700 dark:text-rose-400">
                Discard &amp; Restart
              </button>
              <button onClick={() => setShowInstructionsModal(false)} className="btn-primary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Question Paper Modal (Read-Only, ZERO Answers/Explanations) */}
      {showPaperModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowPaperModal(false)}>
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Question Paper"
          >
            <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-bold text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" /> Question Paper (Read-Only)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPaperModalScope('section')}
                  className={paperModalScope === 'section' ? 'btn-primary py-1 px-2.5 text-xs' : 'btn-ghost py-1 px-2.5 text-xs'}
                >
                  {activePart}
                </button>
                <button
                  onClick={() => setPaperModalScope('all')}
                  className={paperModalScope === 'all' ? 'btn-primary py-1 px-2.5 text-xs' : 'btn-ghost py-1 px-2.5 text-xs'}
                >
                  All {mock.questions.length} Qs
                </button>
                <button onClick={() => setShowPaperModal(false)} className="p-1 rounded hover:opacity-80" aria-label="Close question paper">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {mock.questions
                .map((mq, i) => ({ mq, i, n: getQuestionNumber(mq, i), part: getQuestionPart(mq, i) }))
                .filter((item) => paperModalScope === 'all' || item.part === activePart)
                .map(({ mq, i, n, part }) => (
                  <div key={mq.id} className="pb-3 border-b space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold badge-theme px-2 py-0.5 rounded">
                        Q{n} &middot; {part}
                      </span>
                      <button
                        onClick={() => {
                          gotoQ(i);
                          setShowPaperModal(false);
                        }}
                        className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                      >
                        Jump to Q{n}
                      </button>
                    </div>
                    {mq.passage && <PassageCard title={mq.passageTitle} passage={mq.passage} compact />}
                  <div className={`text-sm font-semibold ${hasHindi(mq.stem) ? 'hindi' : ''}`}>
                      {mq.stem}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-secondary">
                      {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
                        const txt = k === 'E' ? 'Not Attempted (0 penalty)' : mq.options[k] || '';
                        return (
                          <div key={k} className={hasHindi(txt) ? 'hindi' : ''}>
                            <b>({k})</b> {txt}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Pre-Submit Summary Modal (Replaces window.confirm) */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowSubmitModal(false)}>
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Exam Submission Summary"
          >
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-bold text-sm">Confirm Examination Submission</div>
              <button onClick={() => setShowSubmitModal(false)} className="p-1 rounded hover:opacity-80" aria-label="Close submission summary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {totalMeritBlankCount > 0 && (
                <div className="callout-warn-theme flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <b>Blank Penalty Warning:</b> You have <b>{totalMeritBlankCount}</b> merit question(s) in Part-II /
                    Part-III left blank without selecting <b>Option (E)</b>. Blank responses without Option (E) incur{' '}
                    <b>−1/3 negative marking</b> each!
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                      <th className="text-left px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Section</th>
                      <th className="text-center px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Total</th>
                      <th className="text-center px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Answered</th>
                      <th className="text-center px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Option (E)</th>
                      <th className="text-center px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Not Answered (Blank −1/3)</th>
                      <th className="text-center px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Not Visited</th>
                      <th className="text-center px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Marked for Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PART_DEFS.map((p) => {
                      const pc = paletteStats.partCounts[p.key];
                      return (
                        <tr key={p.key} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="px-2.5 py-2 font-semibold border" style={{ borderColor: 'var(--border-subtle)' }}>{p.shortLabel}</td>
                          <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border-subtle)' }}>{pc.total}</td>
                          <td className="px-2.5 py-2 text-center font-semibold text-emerald-700 dark:text-emerald-400 border" style={{ borderColor: 'var(--border-subtle)' }}>{pc.answeredAD}</td>
                          <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border-subtle)' }}>{pc.optionE}</td>
                          <td className="px-2.5 py-2 text-center font-semibold text-rose-700 dark:text-rose-400 border" style={{ borderColor: 'var(--border-subtle)' }}>{pc.blankVisited}</td>
                          <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border-subtle)' }}>{pc.notVisited}</td>
                          <td className="px-2.5 py-2 text-center font-semibold text-purple-700 dark:text-purple-300 border" style={{ borderColor: 'var(--border-subtle)' }}>{pc.marked}</td>
                        </tr>
                      );
                    })}
                    <tr className="font-bold" style={{ backgroundColor: 'var(--elevated)' }}>
                      <td className="px-2.5 py-2 border" style={{ borderColor: 'var(--border)' }}>Total</td>
                      <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border)' }}>{mock.questions.length}</td>
                      <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border)' }}>
                        {paletteStats.partCounts['Part-I'].answeredAD +
                          paletteStats.partCounts['Part-II'].answeredAD +
                          paletteStats.partCounts['Part-III'].answeredAD}
                      </td>
                      <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border)' }}>
                        {paletteStats.partCounts['Part-I'].optionE +
                          paletteStats.partCounts['Part-II'].optionE +
                          paletteStats.partCounts['Part-III'].optionE}
                      </td>
                      <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border)' }}>
                        {paletteStats.partCounts['Part-I'].blankVisited +
                          paletteStats.partCounts['Part-II'].blankVisited +
                          paletteStats.partCounts['Part-III'].blankVisited}
                      </td>
                      <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border)' }}>
                        {paletteStats.partCounts['Part-I'].notVisited +
                          paletteStats.partCounts['Part-II'].notVisited +
                          paletteStats.partCounts['Part-III'].notVisited}
                      </td>
                      <td className="px-2.5 py-2 text-center border" style={{ borderColor: 'var(--border)' }}>
                        {paletteStats.marked + paletteStats.answeredMarked}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {submitError && (
              <div className="mx-5 mb-2 callout-err-theme text-xs font-semibold" role="alert">
                {submitError}
              </div>
            )}
            <div className="px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <button onClick={() => setShowSubmitModal(false)} className="btn-ghost text-xs">
                Return to Test
              </button>
              <button onClick={() => finalizeSubmit()} className="btn-teal text-xs font-bold">
                {submitError ? 'Retry Submit' : 'Confirm & Submit Test'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
