import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileQuestion,
  Filter,
  Flag,
  Grid,
  Layers,
  RotateCcw,
  SkipForward,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import { downloadQuestionsPdf } from '../services/pdfService';
import { QuestionBookView } from '../components/QuestionBookView';
import { PassageCard } from '../components/PassageCard';
import {
  buildTopicsKeySegment,
  dedupeQuestionsById,
} from '../utils/practiceFilter';
import { db, getActiveDbUserId } from '../storage/db';
import type {
  AttemptRecord,
  OptionKey,
  PYQItem,
  Question,
  QuestionSectionMeta,
  TeachingLevel,
} from '../types';

export type AttemptStatusFilter = 'all' | 'unattempted' | 'incorrect';
export type SessionSizeOption = 5 | 10 | 15 | 20 | 25 | 30 | 40 | 50 | 100 | 'all';
const VALID_SESSION_SIZES: readonly number[] = [5, 10, 15, 20, 25, 30, 40, 50, 100];
export type ResultReviewTab = 'all' | 'incorrect' | 'unattempted';

export interface ReportedQuestionEntry {
  questionId: string;
  reason: string;
  note: string;
  reportedAt: number;
}

export interface TopicSessionMetrics {
  total: number;
  correct: number;
  incorrect: number;
  attempted: number;
  unattempted: number;
  remaining: number;
  accuracyPercent: number;
  overallScorePercent: number;
}

interface PersistedTopicSession {
  questionIds: string[];
  answers: Record<number, OptionKey>;
  revealed: Record<number, boolean>;
  skipped: Record<number, boolean>;
  idx: number;
  mode: 'learning' | 'test';
  level: TeachingLevel;
  sessionSize: SessionSizeOption;
  elapsedSeconds: number;
  submitted: boolean;
  isIncorrectRetry?: boolean;
}

const DEVANAGARI_RE = /[\u0900-\u097F]/;

export function formatMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function getReportedQuestionsStorageKey(userId?: string | null): string {
  return `tre_reported_questions_${userId || 'guest'}`;
}

export function getTopicSessionStorageKey(
  userId: string | null | undefined,
  section: string,
  topic: string,
  chapter: string,
  lesson: string | null,
): string {
  return `tre_tp_session_${userId || 'guest'}_${section || 'all'}_${topic || 'all'}_${chapter || 'all'}_${lesson || 'none'}`;
}

export function isValidExternalHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

/** Validates internal return routes and rejects external URLs, protocol-relative paths, or scripts. */
export function isValidReturnTo(route: string | null | undefined): route is string {
  if (!route) return false;
  const trimmed = route.trim();
  const allowedPrefixes = ['/study/', '/mathematics', '/general-studies', '/textbooks', '/practice', '/revision'];
  if (!allowedPrefixes.some((p) => trimmed === p || trimmed.startsWith(p))) return false;
  if (trimmed.startsWith('//') || trimmed.includes('://') || /javascript:/i.test(trimmed)) return false;
  if (/[\r\n<>]/.test(trimmed)) return false;
  return true;
}

/** Resolves a safe internal `/study/...` return path from query params (`returnTo` or `lesson`/`chapter`). */
export function resolveLessonReturnRoute(
  returnToParam: string | null,
  lessonParam: string | null,
  chapterParam: string | null,
): string | null {
  if (isValidReturnTo(returnToParam)) return returnToParam;
  if (returnToParam && !isValidReturnTo(returnToParam)) return null;
  const candidate = (lessonParam || chapterParam || '').trim();
  if (!candidate) return null;
  const m = candidate.match(/^([a-z-]+)-\d+$/);
  if (m) return `/study/${m[1]}/${candidate}`;
  return null;
}

/**
 * Reduces append-only `db.attempts` records to the latest attempt per `questionId`,
 * ordered by `timestamp` descending (tie-breaking by highest numeric `id`).
 */
export function reduceLatestAttempts(attempts: AttemptRecord[]): Map<string, AttemptRecord> {
  const latest = new Map<string, AttemptRecord>();
  for (const att of attempts) {
    if (!att.questionId) continue;
    const prev = latest.get(att.questionId);
    if (!prev) {
      latest.set(att.questionId, att);
      continue;
    }
    if (att.timestamp > prev.timestamp) {
      latest.set(att.questionId, att);
    } else if (att.timestamp === prev.timestamp && (att.id ?? 0) > (prev.id ?? 0)) {
      latest.set(att.questionId, att);
    }
  }
  return latest;
}

export function normalizeLevelParam(raw: string | null): TeachingLevel {
  if (raw === '6-8' || raw === '9-10' || raw === '11-12' || raw === 'all') return raw;
  return 'all';
}

export function filterQuestionsByLevel(questions: Question[], level: TeachingLevel): Question[] {
  if (level === 'all') return questions;
  return questions.filter((q) => Array.isArray(q.levels) && q.levels.includes(level));
}

export function getQuestionTopic(q: Question): string {
  return (q.topic || q.subtopic || 'General').trim();
}

export function getQuestionChapterId(q: Question): string {
  return (q.chapterId || q.subtopic || 'General').trim();
}

export function getQuestionChapterTitle(q: Question): string {
  return (q.chapterTitle || q.subtopic || q.chapterId || 'General').trim();
}

export interface DynamicFacetOption {
  value: string;
  label: string;
  count: number;
}

export interface DynamicTopicFacets {
  sections: DynamicFacetOption[];
  topics: DynamicFacetOption[];
  chapters: DynamicFacetOption[];
  resolvedSection: string;
  resolvedTopic: string;
  resolvedChapter: string;
  matchingQuestions: Question[];
}

/**
 * Computes cascading Section, Topic (`q.topic || q.subtopic`), and Chapter (`q.chapterId`/`q.chapterTitle`,
 * falling back to `q.subtopic`) options and exact available counts dynamically from level-filtered `Question[]`.
 */
export function computeDynamicFacets(
  allQuestions: Question[],
  sectionMeta: QuestionSectionMeta[],
  level: TeachingLevel,
  requestedSection: string,
  requestedTopic: string,
  requestedChapter: string,
  requestedTopics?: string[],
  requestedSubtopicPrefixes?: string[],
): DynamicTopicFacets {
  const levelPool = filterQuestionsByLevel(allQuestions, level);

  // Section counts from level-filtered questions
  const secCounts = new Map<string, number>();
  const secLabels = new Map<string, string>();
  for (const m of sectionMeta) secLabels.set(m.slug, m.label);
  for (const q of levelPool) {
    secCounts.set(q.section, (secCounts.get(q.section) ?? 0) + 1);
    if (!secLabels.has(q.section)) secLabels.set(q.section, q.sectionLabel || q.section);
  }

  const sections: DynamicFacetOption[] = Array.from(secLabels.entries())
    .map(([slug, label]) => ({
      value: slug,
      label,
      count: secCounts.get(slug) ?? 0,
    }))
    .filter((s) => s.count > 0 || s.value === requestedSection);

  const resolvedSection =
    requestedSection === 'all' || secCounts.has(requestedSection)
      ? requestedSection
      : 'all';

  const sectionPool =
    resolvedSection === 'all'
      ? levelPool
      : levelPool.filter((q) => q.section === resolvedSection);

  // Topic counts from level + section filtered pool
  const topicCounts = new Map<string, number>();
  for (const q of sectionPool) {
    const t = getQuestionTopic(q);
    topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
  }
  const topics: DynamicFacetOption[] = Array.from(topicCounts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([val, count]) => ({ value: val, label: val, count }));

  const activeMultiTopics = (requestedTopics ?? [])
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t && t !== 'all');
  const activePrefixes = (requestedSubtopicPrefixes ?? [])
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  let resolvedTopic = 'all';
  if (activeMultiTopics.length === 1) {
    const single = activeMultiTopics[0];
    const ci = topics.find((t) => t.value.toLowerCase() === single);
    if (ci) resolvedTopic = ci.value;
  } else if (activeMultiTopics.length === 0 && requestedTopic && requestedTopic !== 'all') {
    if (topicCounts.has(requestedTopic)) {
      resolvedTopic = requestedTopic;
    } else {
      const ci = topics.find((t) => t.value.toLowerCase() === requestedTopic.toLowerCase());
      if (ci) resolvedTopic = ci.value;
    }
  }

  let topicPool = sectionPool;
  if (activeMultiTopics.length > 1) {
    const wantedSet = new Set(activeMultiTopics);
    topicPool = sectionPool.filter((q) => wantedSet.has(getQuestionTopic(q).toLowerCase()));
  } else if (resolvedTopic !== 'all') {
    topicPool = sectionPool.filter((q) => getQuestionTopic(q) === resolvedTopic);
  } else if (activeMultiTopics.length === 1) {
    // Explicit single requested topic does not exist in this section -> empty (never broaden silently!)
    topicPool = [];
  }

  if (activePrefixes.length > 0) {
    topicPool = topicPool.filter((q) => {
      const sub = (q.subtopic || '').trim().toLowerCase();
      return activePrefixes.some((p) => sub.startsWith(p));
    });
  }

  // Chapter counts from level + section + topic filtered pool
  const chapterCounts = new Map<string, { label: string; count: number }>();
  for (const q of topicPool) {
    const cid = getQuestionChapterId(q);
    const ctitle = getQuestionChapterTitle(q);
    const prev = chapterCounts.get(cid);
    chapterCounts.set(cid, {
      label: prev?.label || ctitle,
      count: (prev?.count ?? 0) + 1,
    });
  }
  const chapters: DynamicFacetOption[] = Array.from(chapterCounts.entries())
    .sort((a, b) => a[1].label.localeCompare(b[1].label))
    .map(([value, info]) => ({ value, label: info.label, count: info.count }));

  let resolvedChapter = 'all';
  let explicitChapterMissing = false;
  if (requestedChapter && requestedChapter !== 'all') {
    if (chapterCounts.has(requestedChapter)) {
      resolvedChapter = requestedChapter;
    } else {
      const byTitle = chapters.find((c) => c.label.toLowerCase() === requestedChapter.toLowerCase());
      if (byTitle) resolvedChapter = byTitle.value;
      else explicitChapterMissing = true;
    }
  }

  const matchingQuestions = dedupeQuestionsById(
    explicitChapterMissing
      ? []
      : resolvedChapter === 'all'
        ? topicPool
        : topicPool.filter((q) => getQuestionChapterId(q) === resolvedChapter),
  );

  return {
    sections,
    topics,
    chapters,
    resolvedSection,
    resolvedTopic,
    resolvedChapter,
    matchingQuestions,
  };
}

export function applyAttemptStatusFilter(
  questions: Question[],
  statusFilter: AttemptStatusFilter,
  latestAttempts: Map<string, AttemptRecord>,
): Question[] {
  if (statusFilter === 'all') return questions;
  if (statusFilter === 'unattempted') {
    return questions.filter((q) => !latestAttempts.has(q.id));
  }
  return questions.filter((q) => {
    const latest = latestAttempts.get(q.id);
    return Boolean(latest && !latest.isCorrect);
  });
}

export function sliceSessionQuestions(questions: Question[], size: SessionSizeOption): Question[] {
  if (size === 'all') return [...questions];
  const limit = Math.min(size, questions.length);
  return questions.slice(0, limit);
}

/** Unbiased Fisher-Yates shuffle (returns a new array). */
export function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getPracticeCycleStorageKey(
  userId: string | null | undefined,
  level: string,
  section: string,
  topic: string,
  chapter: string,
): string {
  return `tre_tp_cycle_${userId || 'guest'}_${level}_${section || 'all'}_${topic || 'all'}_${chapter || 'all'}`;
}

/**
 * Selects up to `size` unserved fresh questions from `pool` using Fisher-Yates randomization,
 * without repeating any ID already inside `servedIds` until the pool is exhausted.
 */
export function selectFreshPracticeBatch(
  pool: Question[],
  size: SessionSizeOption,
  servedIds: Set<string>,
): { chosen: Question[]; remainingAfter: number; exhaustedBefore: boolean } {
  const fresh = pool.filter((q) => !servedIds.has(q.id));
  if (fresh.length === 0) {
    return { chosen: [], remainingAfter: 0, exhaustedBefore: true };
  }
  const shuffled = fisherYatesShuffle(fresh);
  const chosen = size === 'all' ? shuffled : shuffled.slice(0, Math.min(size, shuffled.length));
  const remainingAfter = Math.max(0, fresh.length - chosen.length);
  return { chosen, remainingAfter, exhaustedBefore: false };
}

export function computeSessionMetrics(
  session: Question[],
  answers: Record<number, OptionKey>,
): TopicSessionMetrics {
  const total = session.length;
  let correct = 0;
  let incorrect = 0;
  for (let i = 0; i < total; i++) {
    const chosen = answers[i];
    if (!chosen) continue;
    if (chosen !== 'E' && chosen === session[i].answer) {
      correct += 1;
    } else {
      incorrect += 1;
    }
  }
  const attempted = correct + incorrect;
  const unattempted = Math.max(0, total - attempted);
  const remaining = unattempted;
  const accuracyPercent = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  const overallScorePercent = total > 0 ? Math.round((correct / total) * 100) : 0;
  return {
    total,
    correct,
    incorrect,
    attempted,
    unattempted,
    remaining,
    accuracyPercent,
    overallScorePercent,
  };
}

/** Filters official PYQs ignoring placeholders/empty stems/instruction artifacts and ranks matches by level, section, and topic. */
export function matchRelatedPYQs(
  pyqs: PYQItem[],
  criteria: { level: TeachingLevel; section: string; topic: string },
  limit = 6,
): PYQItem[] {
  const valid = pyqs.filter(
    (p) =>
      !p.isPlaceholder &&
      Boolean(p.stem && p.stem.trim()) &&
      Boolean(p.answer && p.answer.trim()) &&
      !/^Each question comprises of five responses/i.test(p.stem.trim()),
  );

  const secNorm = criteria.section.toLowerCase();
  const topicTokens = criteria.topic
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097F]+/)
    .filter((t) => t.length >= 3);

  const scored = valid
    .map((p) => {
      let score = 0;
      const pyqLevel = (p.levelCode || '').toLowerCase();
      if (criteria.level !== 'all') {
        if (pyqLevel === criteria.level) score += 4;
        else if (pyqLevel === 'common') score += 1;
        else return { item: p, score: -1 };
      }

      const pyqText = `${p.section || ''} ${p.topic || ''} ${p.subtopic || ''} ${p.chapter || ''} ${p.relatedPracticeSection || ''}`.toLowerCase();

      if (criteria.section !== 'all') {
        if ((p.relatedPracticeSection || '').toLowerCase() === secNorm || (p.section || '').toLowerCase() === secNorm) {
          score += 5;
        } else if (secNorm === 'grammar' && pyqText.includes('grammar')) {
          score += 4;
        } else if (secNorm === 'literature' && pyqText.includes('literature')) {
          score += 4;
        } else if (secNorm === 'literary-terms' && (pyqText.includes('literary terms') || pyqText.includes('criticism'))) {
          score += 4;
        } else if (secNorm === 'pg-advanced' && (pyqText.includes('linguistics') || pyqText.includes('phonetics') || pyqText.includes('criticism'))) {
          score += 4;
        } else if (secNorm === 'vocabulary' && pyqText.includes('vocabulary')) {
          score += 4;
        } else if (secNorm === 'comprehension' && pyqText.includes('comprehension')) {
          score += 4;
        } else if (secNorm === 'qualifying' && (pyqText.includes('hindi') || pyqText.includes('qualifying') || p.part.toLowerCase().includes('part-i'))) {
          score += 4;
        }
      }

      if (criteria.topic !== 'all' && topicTokens.length > 0) {
        let tokenHits = 0;
        for (const tok of topicTokens) {
          if (pyqText.includes(tok) || p.stem.toLowerCase().includes(tok)) tokenHits += 1;
        }
        if (tokenHits > 0) score += 3 + tokenHits;
      }

      return { item: p, score };
    })
    .filter((entry) => entry.score > 0 || (criteria.level === 'all' && criteria.section === 'all' && criteria.topic === 'all' && entry.score >= 0))
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((e) => e.item);
}

const REPORT_REASONS = [
  'Incorrect answer key',
  'Ambiguous or unclear wording',
  'Typo or formatting error',
  'Wrong or incomplete explanation',
  'Other issue',
] as const;

export const TopicPracticePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialLevel = normalizeLevelParam(searchParams.get('level'));
  const initialSection = searchParams.get('section') || 'all';
  const initialTopics = useMemo(
    () => searchParams.getAll('topic').map((t) => t.trim()).filter((t) => t && t !== 'all'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const initialSubtopicPrefixes = useMemo(
    () => searchParams.getAll('subtopicPrefix').map((p) => p.trim()).filter(Boolean),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const initialTopic = initialTopics.length === 1 ? initialTopics[0] : 'all';
  const initialChapter = searchParams.get('chapter') || 'all';
  const moduleParam = searchParams.get('module');
  const lessonParam = searchParams.get('lesson');
  const returnToParam = searchParams.get('returnTo');
  const autostartParam = searchParams.get('autostart') === '1';
  const mathOnlyParam = searchParams.get('mathOnly') === '1';
  const retryMistakesParam = searchParams.get('retryMistakes') === '1';
  const retryIdsParam = searchParams.get('retryIds');
  const requestedSizeParam = searchParams.get('size');
  const requestedModeParam = searchParams.get('mode');

  const backToLessonRoute = useMemo(
    () => resolveLessonReturnRoute(returnToParam, lessonParam, searchParams.get('chapter')),
    [returnToParam, lessonParam, searchParams],
  );

  const [sectionMeta, setSectionMeta] = useState<QuestionSectionMeta[]>([]);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [pyqs, setPyqs] = useState<PYQItem[]>([]);
  const [latestAttempts, setLatestAttempts] = useState<Map<string, AttemptRecord>>(new Map());
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [level, setLevel] = useState<TeachingLevel>(initialLevel);
  const [selectedSection, setSelectedSection] = useState<string>(initialSection);
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(initialTopics.length > 1 ? initialTopics : []);
  const [selectedSubtopicPrefixes, setSelectedSubtopicPrefixes] = useState<string[]>(initialSubtopicPrefixes);
  const [selectedChapter, setSelectedChapter] = useState<string>(initialChapter);
  const [statusFilter, setStatusFilter] = useState<AttemptStatusFilter>('all');
  const [sessionSize, setSessionSize] = useState<SessionSizeOption>(() => {
    if (requestedSizeParam === 'all') return 'all';
    const n = Number(requestedSizeParam);
    if (VALID_SESSION_SIZES.includes(n)) return n as SessionSizeOption;
    return autostartParam ? 'all' : 25;
  });
  const [mode, setMode] = useState<'learning' | 'test'>(
    requestedModeParam === 'test' ? 'test' : 'learning',
  );
  const [shuffleOrder, setShuffleOrder] = useState(false);

  // Active session state (overall session stopwatch only — ZERO per-question timing!)
  const [session, setSession] = useState<Question[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, OptionKey>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [skipped, setSkipped] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isIncorrectRetry, setIsIncorrectRetry] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [practiceView, setPracticeView] = useState<'book' | 'single'>(() => {
    try {
      const saved = localStorage.getItem('tre_tp_view_mode');
      return saved === 'single' ? 'single' : 'book';
    } catch { return 'book'; }
  });
  const setViewAndSave = (v: 'book' | 'single') => {
    setPracticeView(v);
    try { localStorage.setItem('tre_tp_view_mode', v); } catch { /* ignore */ }
  };
  const [reviewTab, setReviewTab] = useState<ResultReviewTab>('all');
  const [autostartEmptyNotice, setAutostartEmptyNotice] = useState(false);

  // Local questionable-answer reporting (localStorage only, never Supabase)
  const [reportedMap, setReportedMap] = useState<Record<string, ReportedQuestionEntry>>(() => {
    try {
      const raw = localStorage.getItem(getReportedQuestionsStorageKey(getActiveDbUserId()));
      if (!raw) return {};
      const parsed = JSON.parse(raw) as ReportedQuestionEntry[];
      const map: Record<string, ReportedQuestionEntry> = {};
      for (const item of parsed) {
        if (item?.questionId) map[item.questionId] = item;
      }
      return map;
    } catch {
      return {};
    }
  });
  const [reportFormOpen, setReportFormOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportNote, setReportNote] = useState('');

  const [openPyqKeys, setOpenPyqKeys] = useState<Set<string>>(new Set());
  const [pdfBusy, setPdfBusy] = useState(false);

  const initDoneRef = useRef(false);

  const sessionStorageKey = useMemo(
    () =>
      getTopicSessionStorageKey(
        getActiveDbUserId(),
        selectedSection,
        selectedTopics.length > 1 || selectedSubtopicPrefixes.length > 0
          ? buildTopicsKeySegment(selectedTopics, selectedSubtopicPrefixes)
          : selectedTopic,
        selectedChapter,
        lessonParam,
      ),
    [selectedSection, selectedTopic, selectedTopics, selectedSubtopicPrefixes, selectedChapter, lessonParam],
  );

  const clearPersistedSession = useCallback(
    (keyOverride?: string) => {
      try {
        sessionStorage.removeItem(keyOverride || sessionStorageKey);
      } catch {
        // ignore storage restrictions
      }
    },
    [sessionStorageKey],
  );

  const refreshAttemptsAndBookmarks = useCallback(async () => {
    try {
      const [attempts, bookmarks] = await Promise.all([
        db.attempts.toArray(),
        db.bookmarks.where('type').equals('question').toArray(),
      ]);
      setLatestAttempts(reduceLatestAttempts(attempts));
      setBookmarkedIds(new Set(bookmarks.map((b) => b.id)));
    } catch {
      // ignore IndexedDB errors in non-browser contexts
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      contentService.getQuestionIndex(),
      contentService.getPYQs().catch(() => ({ total: 0, items: [], missingRegister: [] })),
    ])
      .then(async ([idxData, pyqData]) => {
        if (!active) return;
        setSectionMeta(idxData.sections);
        setPyqs(pyqData.items ?? []);
        const slugs = idxData.sections.map((s) => s.slug);
        const loaded = await contentService.getQuestionsBySections(slugs);
        if (!active) return;
        setAllQuestions(loaded);
        setLoading(false);
      })
      .catch((e) => {
        if (active) {
          setLoadError(e instanceof Error ? e.message : 'Failed to load question bank');
          setLoading(false);
        }
      });

    refreshAttemptsAndBookmarks();
    return () => {
      active = false;
    };
  }, [refreshAttemptsAndBookmarks]);

  // Sync URL query params when filters change (only after initial load/autostart completes)
  useEffect(() => {
    if (loading || !initDoneRef.current) return;
    const next = new URLSearchParams();
    if (moduleParam) next.set('module', moduleParam);
    if (lessonParam) next.set('lesson', lessonParam);
    if (level !== 'all') next.set('level', level);
    if (selectedSection !== 'all') next.set('section', selectedSection);
    if (selectedTopics.length > 1) {
      for (const t of selectedTopics) next.append('topic', t);
    } else if (selectedTopic !== 'all') {
      next.set('topic', selectedTopic);
    }
    for (const p of selectedSubtopicPrefixes) {
      next.append('subtopicPrefix', p);
    }
    if (selectedChapter !== 'all') next.set('chapter', selectedChapter);
    if (autostartParam && session !== null) next.set('autostart', '1');
    if (backToLessonRoute) next.set('returnTo', backToLessonRoute);
    setSearchParams(next, { replace: true });
  }, [
    loading,
    moduleParam,
    lessonParam,
    level,
    selectedSection,
    selectedTopic,
    selectedTopics,
    selectedSubtopicPrefixes,
    selectedChapter,
    autostartParam,
    session,
    backToLessonRoute,
    setSearchParams,
  ]);

  const facets = useMemo(
    () => computeDynamicFacets(allQuestions, sectionMeta, level, selectedSection, selectedTopic, selectedChapter, selectedTopics, selectedSubtopicPrefixes),
    [allQuestions, sectionMeta, level, selectedSection, selectedTopic, selectedChapter, selectedTopics, selectedSubtopicPrefixes],
  );

  // All-levels facets for current section/topic/chapter (used for dynamic inline level pill counts!)
  const allLevelsFacets = useMemo(
    () => computeDynamicFacets(allQuestions, sectionMeta, 'all', selectedSection, selectedTopic, selectedChapter, selectedTopics, selectedSubtopicPrefixes),
    [allQuestions, sectionMeta, selectedSection, selectedTopic, selectedChapter, selectedTopics, selectedSubtopicPrefixes],
  );

  const inlineLevelCounts = useMemo(() => {
    const basePool = applyAttemptStatusFilter(allLevelsFacets.matchingQuestions, statusFilter, latestAttempts);
    return {
      all: basePool.length,
      '6-8': filterQuestionsByLevel(basePool, '6-8').length,
      '9-10': filterQuestionsByLevel(basePool, '9-10').length,
      '11-12': filterQuestionsByLevel(basePool, '11-12').length,
    };
  }, [allLevelsFacets.matchingQuestions, statusFilter, latestAttempts]);

  const statusCounts = useMemo(() => {
    const pool = facets.matchingQuestions;
    const unattempted = applyAttemptStatusFilter(pool, 'unattempted', latestAttempts).length;
    const incorrect = applyAttemptStatusFilter(pool, 'incorrect', latestAttempts).length;
    return { total: pool.length, unattempted, incorrect };
  }, [facets.matchingQuestions, latestAttempts]);

  const filteredQuestions = useMemo(
    () => applyAttemptStatusFilter(facets.matchingQuestions, statusFilter, latestAttempts),
    [facets.matchingQuestions, statusFilter, latestAttempts],
  );

  const relatedPyqs = useMemo(
    () =>
      matchRelatedPYQs(pyqs, {
        level,
        section: facets.resolvedSection,
        topic: facets.resolvedTopic,
      }),
    [pyqs, level, facets.resolvedSection, facets.resolvedTopic],
  );

  // Restore saved session from sessionStorage or execute autostart=1 once data loads
  useEffect(() => {
    if (loading || allQuestions.length === 0 || initDoneRef.current) return;
    initDoneRef.current = true;

    try {
      const rawSaved = sessionStorage.getItem(sessionStorageKey);
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved) as PersistedTopicSession;
        if (Array.isArray(parsed.questionIds) && parsed.questionIds.length > 0) {
          const byId = new Map(allQuestions.map((q) => [q.id, q]));
          const restoredQs = parsed.questionIds
            .map((id) => byId.get(id))
            .filter((q): q is Question => Boolean(q));
          if (restoredQs.length > 0) {
            setLevel(normalizeLevelParam(parsed.level));
            setMode(parsed.mode === 'test' ? 'test' : 'learning');
            setSessionSize(parsed.sessionSize ?? 'all');
            setSession(restoredQs);
            setAnswers(parsed.answers || {});
            setRevealed(parsed.revealed || {});
            setSkipped(parsed.skipped || {});
            setIdx(Math.min(Math.max(0, parsed.idx || 0), restoredQs.length - 1));
            setElapsedSeconds(Math.max(0, parsed.elapsedSeconds || 0));
            setSubmitted(Boolean(parsed.submitted));
            setIsIncorrectRetry(Boolean(parsed.isIncorrectRetry));
            return;
          }
        }
      }
    } catch {
      // ignore corrupted sessionStorage
    }

    const hasDirectFilter = Boolean(
      (initialSection && initialSection !== 'all') ||
        (initialTopic && initialTopic !== 'all') ||
        initialTopics.length > 0 ||
        initialSubtopicPrefixes.length > 0 ||
        (initialChapter && initialChapter !== 'all') ||
        lessonParam ||
        mathOnlyParam ||
        retryMistakesParam ||
        retryIdsParam,
    );

    if (autostartParam && hasDirectFilter) {
      const reqN = Number(requestedSizeParam);
      const launchSize: SessionSizeOption = VALID_SESSION_SIZES.includes(reqN)
        ? (reqN as SessionSizeOption)
        : 'all';
      let chosen: Question[] = [];
      if (retryIdsParam) {
        const wanted = new Set(retryIdsParam.split(',').map((s) => s.trim()).filter(Boolean));
        chosen = allQuestions.filter((q) => wanted.has(q.id));
      } else if (retryMistakesParam) {
        const wrongIds = new Set<string>();
        latestAttempts.forEach((att, qid) => {
          if (!att.isCorrect) wrongIds.add(qid);
        });
        chosen = allQuestions.filter((q) => wrongIds.has(q.id));
      } else if (mathOnlyParam) {
        const mathPool = filteredQuestions.filter((q) => {
          const s = `${q.topic || ''} ${q.subtopic || ''}`.toLowerCase();
          return (q as Question & { mathCategory?: boolean }).mathCategory === true ||
            /math|quant|reason|number|percent|profit|loss|discount|interest|ratio|proportion|average|partner|time|work|pipe|cistern|speed|train|boat|stream|age|algebra|geometry|mensuration|fraction|decimal|simplif|hcf|lcm|equation|series|coding|data interpretation/.test(s);
        });
        chosen = sliceSessionQuestions(mathPool, launchSize);
      } else {
        const sectionMatched = initialSection === 'all' || facets.resolvedSection === initialSection;
        chosen = sectionMatched ? sliceSessionQuestions(filteredQuestions, launchSize) : [];
      }
      if (chosen.length > 0) {
        setMode(requestedModeParam === 'test' ? 'test' : 'learning');
        setSessionSize(launchSize);
        setSession(chosen);
        setIdx(0);
        setAnswers({});
        setRevealed({});
        setSkipped({});
        setElapsedSeconds(0);
        setSubmitted(false);
        setIsIncorrectRetry(Boolean(retryMistakesParam || retryIdsParam));
      } else {
        setAutostartEmptyNotice(true);
      }
    }
  }, [
    loading,
    allQuestions,
    sessionStorageKey,
    autostartParam,
    mathOnlyParam,
    retryMistakesParam,
    retryIdsParam,
    latestAttempts,
    initialSection,
    initialTopic,
    initialChapter,
    lessonParam,
    requestedSizeParam,
    requestedModeParam,
    facets.resolvedSection,
    filteredQuestions,
  ]);

  // Persist active session state to sessionStorage (refresh-safe)
  useEffect(() => {
    if (!session || session.length === 0) return;
    try {
      const payload: PersistedTopicSession = {
        questionIds: session.map((q) => q.id),
        answers,
        revealed,
        skipped,
        idx,
        mode,
        level,
        sessionSize,
        elapsedSeconds,
        submitted,
        isIncorrectRetry,
      };
      sessionStorage.setItem(sessionStorageKey, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [
    session,
    answers,
    revealed,
    skipped,
    idx,
    mode,
    level,
    sessionSize,
    elapsedSeconds,
    submitted,
    isIncorrectRetry,
    sessionStorageKey,
  ]);

  // Simple session elapsed stopwatch (MM:SS) — zero per-question timing!
  useEffect(() => {
    if (!session || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, submitted]);

  // Reset inline report box when switching questions
  useEffect(() => {
    setReportFormOpen(false);
    setReportReason(REPORT_REASONS[0]);
    setReportNote('');
  }, [idx, session]);

  // Persistent fresh-question cycle per user/level/section/topic/chapter
  const cycleStorageKey = useMemo(
    () => getPracticeCycleStorageKey(getActiveDbUserId(), level, selectedSection, selectedTopic, selectedChapter),
    [level, selectedSection, selectedTopic, selectedChapter],
  );
  const [servedCycleIds, setServedCycleIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(cycleStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setServedCycleIds(parsed.filter((x): x is string => typeof x === 'string'));
          return;
        }
      }
    } catch { /* ignore */ }
    setServedCycleIds([]);
  }, [cycleStorageKey]);

  const servedCycleSet = useMemo(() => new Set(servedCycleIds), [servedCycleIds]);
  const freshRemainingCount = useMemo(
    () => filteredQuestions.filter((q) => !servedCycleSet.has(q.id)).length,
    [filteredQuestions, servedCycleSet],
  );

  const resetPracticeCycle = () => {
    setServedCycleIds([]);
    try { localStorage.removeItem(cycleStorageKey); } catch { /* ignore */ }
  };

  const startFreshTest = () => {
    const { chosen, exhaustedBefore } = selectFreshPracticeBatch(filteredQuestions, sessionSize, servedCycleSet);
    if (exhaustedBefore || chosen.length === 0) {
      resetPracticeCycle();
      const restarted = selectFreshPracticeBatch(filteredQuestions, sessionSize, new Set());
      if (restarted.chosen.length === 0) return;
      const nextServed = restarted.chosen.map((q) => q.id);
      setServedCycleIds(nextServed);
      try { localStorage.setItem(cycleStorageKey, JSON.stringify(nextServed)); } catch { /* ignore */ }
      clearPersistedSession();
      setAutostartEmptyNotice(false);
      setSession(restarted.chosen);
      setIdx(0); setAnswers({}); setRevealed({}); setSkipped({}); setElapsedSeconds(0); setSubmitted(false); setIsIncorrectRetry(false); setReviewTab('all');
      return;
    }
    const nextServed = Array.from(new Set([...servedCycleIds, ...chosen.map((q) => q.id)]));
    setServedCycleIds(nextServed);
    try { localStorage.setItem(cycleStorageKey, JSON.stringify(nextServed)); } catch { /* ignore */ }
    clearPersistedSession();
    setAutostartEmptyNotice(false);
    setSession(chosen);
    setIdx(0); setAnswers({}); setRevealed({}); setSkipped({}); setElapsedSeconds(0); setSubmitted(false); setIsIncorrectRetry(false); setReviewTab('all');
  };

  const startSession = () => {
    const pool = shuffleOrder ? fisherYatesShuffle(filteredQuestions) : filteredQuestions;
    const chosen = sliceSessionQuestions(pool, sessionSize);
    if (chosen.length === 0) return;
    clearPersistedSession();
    setAutostartEmptyNotice(false);
    setSession(chosen);
    setIdx(0);
    setAnswers({});
    setRevealed({});
    setSkipped({});
    setElapsedSeconds(0);
    setSubmitted(false);
    setIsIncorrectRetry(false);
    setReviewTab('all');
  };

  const exitSession = async () => {
    clearPersistedSession();
    setSession(null);
    setSubmitted(false);
    setIsIncorrectRetry(false);
    await refreshAttemptsAndBookmarks();
  };

  const switchInlineLevel = (nextLevel: TeachingLevel) => {
    setLevel(nextLevel);
    const nextFacets = computeDynamicFacets(
      allQuestions,
      sectionMeta,
      nextLevel,
      selectedSection,
      selectedTopic,
      selectedChapter,
    );
    const nextPool = applyAttemptStatusFilter(nextFacets.matchingQuestions, statusFilter, latestAttempts);
    const chosen = sliceSessionQuestions(nextPool, sessionSize);
    if (chosen.length === 0) return;
    setSession(chosen);
    setIdx(0);
    setAnswers({});
    setRevealed({});
    setSkipped({});
    setElapsedSeconds(0);
    setSubmitted(false);
    setIsIncorrectRetry(false);
    setReviewTab('all');
  };

  const switchInlineSessionSize = (nextSize: SessionSizeOption) => {
    setSessionSize(nextSize);
    const chosen = sliceSessionQuestions(filteredQuestions, nextSize);
    if (chosen.length === 0) return;
    setSession(chosen);
    setIdx(0);
    setAnswers({});
    setRevealed({});
    setSkipped({});
    setElapsedSeconds(0);
    setSubmitted(false);
    setIsIncorrectRetry(false);
    setReviewTab('all');
  };

  const chooseOptionAt = async (q: Question, targetIdx: number, key: OptionKey) => {
    if (mode === 'learning') {
      if (revealed[targetIdx]) return;
      setAnswers((prev) => ({ ...prev, [targetIdx]: key }));
      setRevealed((prev) => ({ ...prev, [targetIdx]: true }));
      setSkipped((prev) => {
        if (!prev[targetIdx]) return prev;
        const copy = { ...prev };
        delete copy[targetIdx];
        return copy;
      });
      const isCorrect = key !== 'E' && key === q.answer;
      await db.attempts.add({
        questionId: q.id,
        section: q.section,
        subtopic: q.subtopic,
        selected: key,
        correct: q.answer,
        isCorrect,
        timestamp: Date.now(),
        source: 'practice',
      });
      await refreshAttemptsAndBookmarks();
      return;
    }
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [targetIdx]: key }));
    setSkipped((prev) => {
      if (!prev[targetIdx]) return prev;
      const copy = { ...prev };
      delete copy[targetIdx];
      return copy;
    });
  };

  const chooseOption = async (q: Question, key: OptionKey) => {
    return chooseOptionAt(q, idx, key);
  };

  const handleSkipQuestion = () => {
    if (!session || submitted) return;
    if (!answers[idx] && !revealed[idx]) {
      setSkipped((prev) => ({ ...prev, [idx]: true }));
    }
    if (idx < session.length - 1) {
      setIdx((i) => i + 1);
    }
  };

  const handleFinishPractice = async () => {
    if (!session) return;
    if (mode === 'test' && !submitted) {
      const baseTs = Date.now();
      for (let i = 0; i < session.length; i++) {
        const q = session[i];
        const chosen = answers[i] ?? null;
        await db.attempts.add({
          questionId: q.id,
          section: q.section,
          subtopic: q.subtopic,
          selected: chosen,
          correct: q.answer,
          isCorrect: Boolean(chosen && chosen !== 'E' && chosen === q.answer),
          timestamp: baseTs + i,
          source: 'practice',
        });
      }
      await refreshAttemptsAndBookmarks();
    }
    setSubmitted(true);
    setReviewTab('all');
  };

  const handleRetryIncorrect = () => {
    if (!session) return;
    const missed = session.filter((q, i) => {
      const chosen = answers[i];
      return Boolean(chosen && !(chosen !== 'E' && chosen === q.answer));
    });
    if (missed.length === 0) return;
    setSession(missed);
    setIdx(0);
    setAnswers({});
    setRevealed({});
    setSkipped({});
    setElapsedSeconds(0);
    setSubmitted(false);
    setIsIncorrectRetry(true);
    setReviewTab('all');
  };

  const handleRetryFullTopic = () => {
    clearPersistedSession();
    const pool = shuffleOrder ? [...filteredQuestions].sort(() => Math.random() - 0.5) : filteredQuestions;
    const chosen = sliceSessionQuestions(pool, sessionSize);
    if (chosen.length === 0) {
      setSession(null);
      return;
    }
    setSession(chosen);
    setIdx(0);
    setAnswers({});
    setRevealed({});
    setSkipped({});
    setElapsedSeconds(0);
    setSubmitted(false);
    setIsIncorrectRetry(false);
    setReviewTab('all');
  };

  // Determine next topic/chapter in the current section for "Start Next Topic"
  const nextTopicAction = useMemo(() => {
    if (facets.resolvedSection === 'all') return null;
    const secFacets = computeDynamicFacets(allQuestions, sectionMeta, level, facets.resolvedSection, 'all', 'all');
    if (facets.resolvedChapter !== 'all' && secFacets.chapters.length > 1) {
      const curIdx = secFacets.chapters.findIndex((c) => c.value === facets.resolvedChapter);
      if (curIdx >= 0) {
        const nextChap = secFacets.chapters[(curIdx + 1) % secFacets.chapters.length];
        return { kind: 'chapter' as const, value: nextChap.value, label: nextChap.label };
      }
    }
    if (secFacets.topics.length > 1) {
      const curIdx = secFacets.topics.findIndex((t) => t.value === facets.resolvedTopic);
      const nextTop = secFacets.topics[(curIdx >= 0 ? curIdx + 1 : 0) % secFacets.topics.length];
      return { kind: 'topic' as const, value: nextTop.value, label: nextTop.label };
    }
    return null;
  }, [allQuestions, sectionMeta, level, facets.resolvedSection, facets.resolvedTopic, facets.resolvedChapter]);

  const handleStartNextTopic = () => {
    if (!nextTopicAction) return;
    clearPersistedSession();
    const nextTopic = nextTopicAction.kind === 'topic' ? nextTopicAction.value : 'all';
    const nextChapter = nextTopicAction.kind === 'chapter' ? nextTopicAction.value : 'all';
    const newKey = getTopicSessionStorageKey(
      getActiveDbUserId(),
      facets.resolvedSection,
      nextTopic,
      nextChapter,
      null,
    );
    clearPersistedSession(newKey);
    setSelectedSection(facets.resolvedSection);
    setSelectedTopic(nextTopic);
    setSelectedChapter(nextChapter);

    const nextFacets = computeDynamicFacets(
      allQuestions,
      sectionMeta,
      level,
      facets.resolvedSection,
      nextTopic,
      nextChapter,
    );
    const nextPool = applyAttemptStatusFilter(nextFacets.matchingQuestions, statusFilter, latestAttempts);
    const chosen = sliceSessionQuestions(nextPool, sessionSize);
    if (chosen.length === 0) {
      setSession(null);
      return;
    }
    setSession(chosen);
    setIdx(0);
    setAnswers({});
    setRevealed({});
    setSkipped({});
    setElapsedSeconds(0);
    setSubmitted(false);
    setIsIncorrectRetry(false);
    setReviewTab('all');
  };

  const handleReportSubmit = (q: Question) => {
    const entry: ReportedQuestionEntry = {
      questionId: q.id,
      reason: reportReason,
      note: reportNote.trim(),
      reportedAt: Date.now(),
    };
    const nextMap = { ...reportedMap, [q.id]: entry };
    setReportedMap(nextMap);
    try {
      localStorage.setItem(
        getReportedQuestionsStorageKey(getActiveDbUserId()),
        JSON.stringify(Object.values(nextMap)),
      );
    } catch {
      // ignore storage failure
    }
    setReportFormOpen(false);
    setReportNote('');
  };

  const toggleBookmark = async (q: Question) => {
    if (bookmarkedIds.has(q.id)) {
      await db.bookmarks.delete(q.id);
    } else {
      await db.bookmarks.put({
        id: q.id,
        type: 'question',
        title: q.stem.slice(0, 80),
        route: `/topic-practice?section=${encodeURIComponent(q.section)}&topic=${encodeURIComponent(getQuestionTopic(q))}`,
        createdAt: Date.now(),
      });
    }
    await refreshAttemptsAndBookmarks();
  };

  const handleDownloadPdf = async (qs: Question[]) => {
    if (qs.length === 0) return;
    setPdfBusy(true);
    try {
      const secTitle =
        facets.resolvedSection === 'all'
          ? 'All_Sections'
          : facets.sections.find((s) => s.value === facets.resolvedSection)?.label || facets.resolvedSection;
      const topicPart = facets.resolvedTopic === 'all' ? '' : `_${facets.resolvedTopic}`;
      await downloadQuestionsPdf(`Topic_Practice_${secTitle}${topicPart}`, qs, true);
    } finally {
      setPdfBusy(false);
    }
  };

  // Derive active session title
  const sessionHeaderTitle = useMemo(() => {
    if (isIncorrectRetry) return 'Retry Incorrect Questions';
    if (facets.resolvedChapter !== 'all') {
      return facets.chapters.find((c) => c.value === facets.resolvedChapter)?.label || facets.resolvedChapter;
    }
    if (facets.resolvedTopic !== 'all') return facets.resolvedTopic;
    if (facets.resolvedSection !== 'all') {
      return facets.sections.find((s) => s.value === facets.resolvedSection)?.label || facets.resolvedSection;
    }
    return 'All Topics Practice';
  }, [isIncorrectRetry, facets]);

  // =========================================================================
  // ACTIVE SESSION / RESULT DASHBOARD VIEW
  // =========================================================================
  if (session) {
    const metrics = computeSessionMetrics(session, answers);
    const skippedCount = session.filter((_, i) => !answers[i] && Boolean(skipped[i])).length;

    // -----------------------------------------------------------------------
    // FINAL RESULT DASHBOARD (when submitted === true)
    // -----------------------------------------------------------------------
    if (submitted) {
      const reviewItems = session
        .map((q, i) => {
          const chosen = answers[i];
          const isUnattempted = !chosen;
          const isCorrect = Boolean(chosen && chosen !== 'E' && chosen === q.answer);
          const isIncorrect = !isUnattempted && !isCorrect;
          return { q, index: i, chosen, isUnattempted, isCorrect, isIncorrect };
        })
        .filter((item) => {
          if (reviewTab === 'incorrect') return item.isIncorrect;
          if (reviewTab === 'unattempted') return item.isUnattempted;
          return true;
        });

      const correctPct = metrics.total > 0 ? (metrics.correct / metrics.total) * 100 : 0;
      const incorrectPct = metrics.total > 0 ? (metrics.incorrect / metrics.total) * 100 : 0;
      const unattemptedPct = metrics.total > 0 ? (metrics.unattempted / metrics.total) * 100 : 0;

      return (
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="badge-theme px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase">
                Practice Complete
              </span>
              <h1 className="text-2xl font-bold mt-1">{sessionHeaderTitle} — Result Dashboard</h1>
              <p className="text-xs text-muted">
                Session time: {formatMMSS(elapsedSeconds)} &middot; Mode:{' '}
                <span className="capitalize">{mode}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {backToLessonRoute && (
                <Link to={backToLessonRoute} className="btn-ghost py-1.5 px-3 text-xs">
                  <ArrowLeft className="w-3.5 h-3.5" /> Return to Study Notes
                </Link>
              )}
              <button
                type="button"
                onClick={() => handleDownloadPdf(session)}
                disabled={pdfBusy}
                className="btn-ghost py-1.5 px-3 text-xs"
              >
                <Download className="w-3.5 h-3.5" /> {pdfBusy ? 'Exporting...' : 'Download Practice PDF'}
              </button>
              <button type="button" onClick={exitSession} className="btn-ghost py-1.5 px-3 text-xs">
                <RotateCcw className="w-3.5 h-3.5" /> Exit
              </button>
            </div>
          </div>

          {/* Core Score & Accuracy Metrics */}
          <div className="card p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="card-elevated p-3 text-center">
                <div className="text-xl font-bold">{metrics.total}</div>
                <div className="text-[11px] text-muted font-medium">Total</div>
              </div>
              <div className="card-elevated p-3 text-center">
                <div className="text-xl font-bold">{metrics.attempted}</div>
                <div className="text-[11px] text-muted font-medium">Attempted</div>
              </div>
              <div className="card-elevated p-3 text-center">
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{metrics.correct}</div>
                <div className="text-[11px] text-muted font-medium">Correct</div>
              </div>
              <div className="card-elevated p-3 text-center">
                <div className="text-xl font-bold text-rose-600 dark:text-rose-400">{metrics.incorrect}</div>
                <div className="text-[11px] text-muted font-medium">Incorrect</div>
              </div>
              <div className="card-elevated p-3 text-center">
                <div className="text-xl font-bold text-indigo-700 dark:text-indigo-300">
                  {metrics.accuracyPercent}%
                </div>
                <div className="text-[11px] text-muted font-medium">Accuracy</div>
              </div>
              <div className="card-elevated p-3 text-center">
                <div className="text-xl font-bold text-teal-700 dark:text-teal-300">
                  {metrics.overallScorePercent}%
                </div>
                <div className="text-[11px] text-muted font-medium">Overall Score</div>
              </div>
            </div>

            {/* Segmented Green / Red / Gray Stacked Bar */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between text-xs font-medium">
                <span>Performance Breakdown</span>
                <span className="text-muted">
                  Correct {metrics.correct} &middot; Incorrect {metrics.incorrect} &middot; Unattempted{' '}
                  {metrics.unattempted}
                </span>
              </div>
              <div
                aria-label="Performance Breakdown Bar"
                className="w-full h-3.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700"
              >
                {correctPct > 0 && (
                  <div
                    className="bg-emerald-500 h-full transition-all"
                    style={{ width: `${correctPct}%` }}
                    title={`Correct: ${metrics.correct}`}
                  />
                )}
                {incorrectPct > 0 && (
                  <div
                    className="bg-rose-500 h-full transition-all"
                    style={{ width: `${incorrectPct}%` }}
                    title={`Incorrect: ${metrics.incorrect}`}
                  />
                )}
                {unattemptedPct > 0 && (
                  <div
                    className="bg-slate-400 dark:bg-slate-500 h-full transition-all"
                    style={{ width: `${unattemptedPct}%` }}
                    title={`Unattempted: ${metrics.unattempted}`}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Correct ({metrics.correct})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> Incorrect ({metrics.incorrect})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block" /> Unattempted (
                  {metrics.unattempted})
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              {metrics.incorrect > 0 && (
                <button type="button" onClick={handleRetryIncorrect} className="btn-primary text-xs">
                  <RotateCcw className="w-3.5 h-3.5" /> Retry Incorrect Questions ({metrics.incorrect})
                </button>
              )}
              <button type="button" onClick={handleRetryFullTopic} className="btn-teal text-xs">
                <Sparkles className="w-3.5 h-3.5" /> Retry Full Topic
              </button>
              <Link to="/practice" className="btn-ghost text-xs">
                <BookOpen className="w-3.5 h-3.5" /> Mistake Notebook
              </Link>
              {backToLessonRoute && (
                <Link to={backToLessonRoute} className="btn-ghost text-xs">
                  <ArrowLeft className="w-3.5 h-3.5" /> Return to Study Notes
                </Link>
              )}
              {nextTopicAction && (
                <button type="button" onClick={handleStartNextTopic} className="btn-ghost text-xs">
                  Start Next Topic ({nextTopicAction.label}) <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-muted">
              Missed questions are automatically logged to your Mistake Notebook in{' '}
              <Link to="/practice" className="font-semibold underline">
                Practice Zone (/practice)
              </Link>{' '}
              and clear automatically once answered correctly.
            </p>
          </div>

          {/* Review Filter Tabs & Detailed Review Cards */}
          <div className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Answer Review &amp; Explanations</h2>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Review Filter">
                {(
                  [
                    { key: 'all', label: `All (${metrics.total})` },
                    { key: 'incorrect', label: `Incorrect (${metrics.incorrect})` },
                    { key: 'unattempted', label: `Unattempted (${metrics.unattempted})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={reviewTab === tab.key}
                    onClick={() => setReviewTab(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      reviewTab === tab.key ? 'btn-primary' : 'btn-ghost'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {reviewItems.length === 0 ? (
              <div className="text-xs text-muted py-4 text-center">
                No questions in this review filter.
              </div>
            ) : (
              <div className="space-y-3">
                {reviewItems.map(({ q, index, chosen, isCorrect, isUnattempted }) => (
                  <div
                    key={`${q.id}-${index}`}
                    className="card-elevated p-4 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        Q{index + 1} &middot; {getQuestionTopic(q)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                          isCorrect
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : isUnattempted
                            ? 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {isCorrect ? 'Correct' : isUnattempted ? 'Unattempted' : 'Incorrect'}
                      </span>
                    </div>
                    <div className={`text-sm font-semibold ${DEVANAGARI_RE.test(q.stem) ? 'hindi' : ''}`}>
                      {q.stem}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <span>
                        <b>Your Choice:</b>{' '}
                        {chosen ? `(${chosen}) ${q.options[chosen] || ''}` : 'Unattempted'}
                      </span>
                      <span style={{ color: 'var(--correct-text)' }}>
                        <b>Correct Key:</b> ({q.answer}) {q.options[q.answer as OptionKey] || ''}
                      </span>
                    </div>
                    {q.explanation && (
                      <div className={DEVANAGARI_RE.test(q.explanation) ? 'hindi' : ''}>
                        <b>Explanation:</b> {q.explanation}
                      </div>
                    )}
                    {q.solutionSteps && q.solutionSteps.length > 0 && (
                      <ol className="list-decimal pl-5 space-y-0.5">
                        {q.solutionSteps.map((s, si) => (
                          <li key={si}>{s}</li>
                        ))}
                      </ol>
                    )}
                    {(q.sourceRef || isValidExternalHttpUrl(q.sourceUrl)) && (
                      <div className="text-[11px] text-muted flex flex-wrap items-center gap-2">
                        {q.sourceRef && <span>Source: {q.sourceRef}</span>}
                        {isValidExternalHttpUrl(q.sourceUrl) && (
                          <a
                            href={q.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-300 underline"
                          >
                            Verify Source <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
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

    // -----------------------------------------------------------------------
    // ACTIVE QUESTION VIEW
    // -----------------------------------------------------------------------
    const q = session[idx];
    const chosen = answers[idx];
    const showAns = mode === 'learning' && Boolean(revealed[idx]);
    const isBookmarked = bookmarkedIds.has(q.id);
    const isReported = Boolean(reportedMap[q.id]);

    return (
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Session Header Bar */}
        <div className="card p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="badge-theme px-2 py-0.5 rounded font-bold">
                  {q.sectionLabel || q.section}
                </span>
                <span className="capitalize font-semibold" style={{ color: 'var(--selected-border)' }}>
                  {mode === 'learning' ? 'Instant Answer Mode' : 'Test Mode'}
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-muted" aria-label="Session Stopwatch">
                  <Clock className="w-3.5 h-3.5" /> {formatMMSS(elapsedSeconds)}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold mt-1">{sessionHeaderTitle}</h1>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {backToLessonRoute && (
                <Link to={backToLessonRoute} className="btn-ghost py-1 px-2.5 text-xs">
                  <ArrowLeft className="w-3.5 h-3.5" /> Return to Study Notes
                </Link>
              )}
              <button
                type="button"
                onClick={() => handleDownloadPdf(session)}
                disabled={pdfBusy}
                className="btn-ghost py-1 px-2.5 text-xs"
              >
                <Download className="w-3.5 h-3.5" /> {pdfBusy ? 'Exporting...' : 'PDF'}
              </button>
              <button type="button" onClick={exitSession} className="btn-ghost py-1 px-2.5 text-xs">
                <RotateCcw className="w-3.5 h-3.5" /> Exit
              </button>
            </div>
          </div>

          {/* Inline Teaching-Level Filter Pills & Session Size Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Inline Teaching Level Filter">
              {(
                [
                  { value: 'all', label: 'All Levels', count: inlineLevelCounts.all },
                  { value: '6-8', label: 'Classes 6–8', count: inlineLevelCounts['6-8'] },
                  { value: '9-10', label: 'Classes 9–10', count: inlineLevelCounts['9-10'] },
                  { value: '11-12', label: 'Classes 11–12', count: inlineLevelCounts['11-12'] },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.value}
                  type="button"
                  disabled={pill.count === 0 && level !== pill.value}
                  onClick={() => switchInlineLevel(pill.value)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                    level === pill.value ? 'btn-primary' : 'btn-ghost'
                  }`}
                >
                  {pill.label} ({pill.count})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Inline Session Size">
              <span className="text-[11px] font-semibold text-muted mr-1">Size:</span>
              {([5, 10, 15, 20, 25, 30, 40, 50, 100] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  disabled={sz > filteredQuestions.length}
                  onClick={() => switchInlineSessionSize(sz)}
                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    sessionSize === sz ? 'btn-teal' : 'btn-ghost'
                  }`}
                >
                  {sz}
                </button>
              ))}
              <button
                type="button"
                onClick={() => switchInlineSessionSize('all')}
                className={`px-2 py-0.5 rounded text-xs font-semibold ${
                  sessionSize === 'all' ? 'btn-teal' : 'btn-ghost'
                }`}
              >
                All ({filteredQuestions.length})
              </button>
            </div>
          </div>

          {/* Live Unique Counters */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">
                Question {idx + 1} of {metrics.total}
              </span>
              <span className="badge-theme px-2 py-0.5 rounded font-semibold">Total: {metrics.total}</span>
              <span className="px-2 py-0.5 rounded font-semibold bg-indigo-500/15 text-indigo-800 dark:text-indigo-200">
                Attempted: {metrics.attempted}
              </span>
              {mode === 'learning' ? (
                <>
                  <span className="px-2 py-0.5 rounded font-semibold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200">
                    Correct: {metrics.correct}
                  </span>
                  <span className="px-2 py-0.5 rounded font-semibold bg-rose-500/15 text-rose-800 dark:text-rose-200">
                    Incorrect: {metrics.incorrect}
                  </span>
                </>
              ) : (
                <span className="px-2 py-0.5 rounded font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-200">
                  Skipped: {skippedCount}
                </span>
              )}
              <span className="px-2 py-0.5 rounded font-semibold bg-slate-500/15 text-slate-700 dark:text-slate-300">
                Remaining: {metrics.remaining}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border)' }} role="group" aria-label="Practice View Mode">
                <button
                  type="button"
                  onClick={() => setViewAndSave('book')}
                  className={`px-2.5 py-1 text-xs font-semibold ${practiceView === 'book' ? 'bg-indigo-700 text-white' : 'hover:opacity-80'}`}
                >
                  Book Mode
                </button>
                <button
                  type="button"
                  onClick={() => setViewAndSave('single')}
                  className={`px-2.5 py-1 text-xs font-semibold ${practiceView === 'single' ? 'bg-indigo-700 text-white' : 'hover:opacity-80'}`}
                >
                  Single Q
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen((o) => !o)}
                className="btn-ghost py-1 px-2.5 text-xs"
              >
                <Grid className="w-3.5 h-3.5" /> {paletteOpen ? 'Hide Palette' : 'Question Palette'}
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Question Palette */}
        {paletteOpen && (
          <div className="card p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span className="font-bold uppercase tracking-wider">Question Palette</span>
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-slate-200 dark:bg-slate-700 mr-1" />
                  Not attempted
                </span>
                {mode === 'learning' ? (
                  <>
                    <span>
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500 mr-1" />
                      Correct
                    </span>
                    <span>
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-rose-500 mr-1" />
                      Incorrect
                    </span>
                  </>
                ) : (
                  <span>
                    <span className="inline-block w-2.5 h-2.5 rounded-sm bg-indigo-500 mr-1" />
                    Answered
                  </span>
                )}
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-400 mr-1" />
                  Skipped
                </span>
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm ring-2 ring-indigo-500 mr-1" />
                  Current
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {session.map((item, qIdx) => {
                const ans = answers[qIdx];
                const isRevealedItem = mode === 'learning' && Boolean(revealed[qIdx]);
                const isCorrectItem = Boolean(ans && ans !== 'E' && ans === item.answer);
                const isSkippedItem = !ans && Boolean(skipped[qIdx]);
                const isCurrent = qIdx === idx;

                let stateCls = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600';
                if (isRevealedItem) {
                  stateCls = isCorrectItem
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-rose-600 text-white border-rose-600';
                } else if (ans) {
                  stateCls = 'bg-indigo-600 text-white border-indigo-600';
                } else if (isSkippedItem) {
                  stateCls = 'bg-amber-400 text-slate-900 border-amber-500';
                }

                return (
                  <button
                    key={`${item.id}-${qIdx}`}
                    type="button"
                    aria-label={`Jump to question ${qIdx + 1}`}
                    onClick={() => setIdx(qIdx)}
                    className={`w-8 h-8 rounded-md border text-xs font-bold transition ${stateCls} ${
                      isCurrent ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                    }`}
                  >
                    {qIdx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {practiceView === 'book' ? (
          <>
            <QuestionBookView
              questions={session}
              answers={answers}
              revealed={revealed}
              mode={mode}
              bookmarkedIds={bookmarkedIds}
              reportedIds={new Set(Object.keys(reportedMap))}
              onChoose={chooseOptionAt}
              onToggleBookmark={toggleBookmark}
              onReport={(rq) => {
                setIdx(Math.max(0, session.findIndex((x) => x.id === rq.id)));
                setViewAndSave('single');
                setReportFormOpen(true);
              }}
            />
            <div className="flex justify-end">
              <button type="button" onClick={handleFinishPractice} className="btn-teal text-xs px-5 py-2">
                {mode === 'test' ? 'Submit Test' : 'Finish Practice'}
              </button>
            </div>
          </>
        ) : (
        <>
        {/* Active Question Card */}
        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted">
              <span className="badge-theme px-2 py-0.5 rounded">{q.sectionLabel || q.section}</span>
              <span>{getQuestionTopic(q)}</span>
              {q.chapterTitle && <span>&middot; {q.chapterTitle}</span>}
              {q.levels?.length > 0 && <span>&middot; Levels: {q.levels.join(', ')}</span>}
              {q.sourceRef && (
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                  Source: {q.sourceRef}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleBookmark(q)}
                className={`btn-ghost py-1 px-2 text-xs ${isBookmarked ? 'text-amber-600 font-semibold' : ''}`}
              >
                <Bookmark className="w-3.5 h-3.5" /> {isBookmarked ? 'Saved' : 'Bookmark'}
              </button>
              <button
                type="button"
                onClick={() => setReportFormOpen((v) => !v)}
                className={`btn-ghost py-1 px-2 text-xs ${isReported ? 'text-amber-700 dark:text-amber-300 font-semibold' : ''}`}
              >
                <Flag className="w-3.5 h-3.5" /> {isReported ? 'Reported' : 'Report'}
              </button>
            </div>
          </div>

          {reportFormOpen && (
            <div className="card-elevated p-3.5 space-y-2.5 text-xs">
              <div className="font-bold flex items-center justify-between">
                <span>Report questionable answer or wording</span>
                <button type="button" onClick={() => setReportFormOpen(false)} className="text-muted hover:underline">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Report Reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Report Note"
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  placeholder="Optional note (saved locally)..."
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">Saved locally for your review list.</span>
                <button type="button" onClick={() => handleReportSubmit(q)} className="btn-primary py-1 px-3 text-xs">
                  Submit Report
                </button>
              </div>
            </div>
          )}

          {q.passage && <PassageCard title={q.passageTitle} passage={q.passage} />}

          <div className={`text-base font-semibold leading-relaxed ${DEVANAGARI_RE.test(q.stem) ? 'hindi' : ''}`}>
            {q.stem}
          </div>

          <div className="space-y-2">
            {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
              const txt = q.options[k] || (k === 'E' ? 'Not Attempted' : '');
              if (!txt) return null;
              const isChosen = chosen === k;
              const isRight = k === q.answer;
              let cls = 'opt-btn';
              if (showAns && isRight) cls = 'opt-btn opt-btn-correct';
              else if (showAns && isChosen && !isRight) cls = 'opt-btn opt-btn-wrong';
              else if (isChosen) cls = 'opt-btn opt-btn-selected';
              return (
                <button
                  key={k}
                  type="button"
                  disabled={showAns && mode === 'learning'}
                  onClick={() => chooseOption(q, k)}
                  className={`${cls} ${DEVANAGARI_RE.test(txt) ? 'hindi' : ''}`}
                >
                  <span>
                    <b>({k})</b> {txt}
                  </span>
                  {showAns && isRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  {showAns && isChosen && !isRight && <XCircle className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {showAns && (
            <div className="card-elevated p-4 text-sm space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold" style={{ color: 'var(--correct-text)' }}>
                  &#10003; Correct Answer: ({q.answer})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {q.sourceRef && (
                    <span className="text-[11px] font-semibold badge-theme px-2 py-0.5 rounded">
                      Ref: {q.sourceRef}
                    </span>
                  )}
                  {isValidExternalHttpUrl(q.sourceUrl) && (
                    <a
                      href={q.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 underline inline-flex items-center gap-1"
                    >
                      Source Link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
              {q.explanation && (
                <div className={DEVANAGARI_RE.test(q.explanation) ? 'hindi' : ''}>
                  <b>Explanation:</b> {q.explanation}
                </div>
              )}
              {q.solutionSteps && q.solutionSteps.length > 0 && (
                <div className="pt-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1">
                    Step-by-Step Solution
                  </div>
                  <ol className="list-decimal pl-5 space-y-1 text-xs leading-relaxed">
                    {q.solutionSteps.map((step, sIdx) => (
                      <li key={sIdx} className={DEVANAGARI_RE.test(step) ? 'hindi' : ''}>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Navigation & Finish Practice Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => setIdx((i) => i - 1)}
              className="btn-ghost text-xs"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={handleSkipQuestion}
              className="btn-ghost text-xs"
            >
              <SkipForward className="w-3.5 h-3.5" /> Skip
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={idx === session.length - 1}
              onClick={() => setIdx((i) => i + 1)}
              className="btn-primary text-xs"
            >
              Next Question
            </button>
            <button
              type="button"
              onClick={handleFinishPractice}
              className="btn-teal text-xs"
            >
              {mode === 'test' && idx === session.length - 1 ? 'Submit Test' : 'Finish Practice'}
            </button>
          </div>
        </div>
        </>
        )}
      </div>
    );
  }

  // =========================================================================
  // TOPIC-WISE FILTER DASHBOARD VIEW (Sidebar / Direct Browse)
  // =========================================================================
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {backToLessonRoute && (
              <Link to={backToLessonRoute} className="btn-ghost py-1 px-2.5 text-xs">
                <ArrowLeft className="w-3.5 h-3.5" /> &larr; Back to Lesson
              </Link>
            )}
            <Link to="/practice" className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline">
              &larr; Practice Zone (Daily Quizzes &amp; Weekly Tests)
            </Link>
          </div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600" /> Topic-Wise Question Practice
          </h1>
          <p className="text-xs text-muted">
            Drill by Teaching Level, Subject, Topic, Chapter, and Attempt Status (Unattempted / Mistakes Only) with
            explanations, step-by-step solutions, and official PYQ alignment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleDownloadPdf(sliceSessionQuestions(filteredQuestions, sessionSize))}
          disabled={loading || pdfBusy || filteredQuestions.length === 0}
          className="btn-ghost py-2 px-3 text-xs"
        >
          <Download className="w-3.5 h-3.5" /> {pdfBusy ? 'Exporting PDF...' : 'Download Practice PDF'}
        </button>
      </div>

      {loadError && <div className="card p-4 text-sm text-rose-600">{loadError}</div>}

      {autostartEmptyNotice && (
        <div className="callout-warn-theme">
          No matching questions found for that exact filter combination yet. Adjust the Teaching Level, Topic, or
          Chapter filters below to launch a session.
        </div>
      )}

      {/* Cascading Topic Filters */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Filter className="w-4 h-4 text-teal-600" /> Filter Questions
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="badge-theme px-2.5 py-1 rounded-full font-semibold">
              Available: {statusCounts.total}
            </span>
            <span className="px-2.5 py-1 rounded-full font-semibold bg-sky-500/15 text-sky-800 dark:text-sky-200">
              Unattempted: {statusCounts.unattempted}
            </span>
            <span className="px-2.5 py-1 rounded-full font-semibold bg-rose-500/15 text-rose-800 dark:text-rose-200">
              Incorrect: {statusCounts.incorrect}
            </span>
          </div>
        </div>

        {(selectedTopics.length > 1 || selectedSubtopicPrefixes.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
            <span className="font-semibold text-muted mr-1">
              {selectedTopics.length > 1 ? 'Included Topics:' : 'Subtopic Scope:'}
            </span>
            {selectedTopics.length > 1 && selectedTopics.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setSelectedTopic(t);
                  setSelectedTopics([]);
                  setSelectedChapter('all');
                }}
                className="px-2.5 py-0.5 rounded-full font-medium bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                title={`Filter to ${t} only`}
              >
                {t}
              </button>
            ))}
            {selectedSubtopicPrefixes.map((p) => (
              <span
                key={p}
                className="px-2.5 py-0.5 rounded-full font-medium bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20"
              >
                {p}
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="tp-level" className="block text-xs font-semibold mb-1">
              Teaching Level
            </label>
            <select
              id="tp-level"
              aria-label="Teaching Level"
              value={level}
              onChange={(e) => {
                setLevel(normalizeLevelParam(e.target.value));
              }}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">All Levels ({allQuestions.length})</option>
              <option value="6-8">Classes 6–8 ({filterQuestionsByLevel(allQuestions, '6-8').length})</option>
              <option value="9-10">Classes 9–10 ({filterQuestionsByLevel(allQuestions, '9-10').length})</option>
              <option value="11-12">Classes 11–12 ({filterQuestionsByLevel(allQuestions, '11-12').length})</option>
            </select>
          </div>

          <div>
            <label htmlFor="tp-section" className="block text-xs font-semibold mb-1">
              Subject / Section
            </label>
            <select
              id="tp-section"
              aria-label="Subject / Section"
              value={facets.resolvedSection}
              onChange={(e) => {
                setSelectedSection(e.target.value);
                setSelectedTopic('all');
                setSelectedTopics([]);
                setSelectedSubtopicPrefixes([]);
                setSelectedChapter('all');
              }}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">
                All Subjects ({filterQuestionsByLevel(allQuestions, level).length})
              </option>
              {facets.sections.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label} ({s.count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-topic" className="block text-xs font-semibold mb-1">
              Topic
            </label>
            <select
              id="tp-topic"
              aria-label="Topic"
              value={facets.resolvedTopic}
              onChange={(e) => {
                setSelectedTopic(e.target.value);
                setSelectedTopics([]);
                setSelectedSubtopicPrefixes([]);
                setSelectedChapter('all');
              }}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">
                All Topics ({facets.topics.reduce((s, t) => s + t.count, 0)})
              </option>
              {facets.topics.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label} ({t.count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-chapter" className="block text-xs font-semibold mb-1">
              Chapter
            </label>
            <select
              id="tp-chapter"
              aria-label="Chapter"
              value={facets.resolvedChapter}
              onChange={(e) => setSelectedChapter(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">All Chapters ({facets.matchingQuestions.length})</option>
              {facets.chapters.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Attempt Status, Mode & Session Size */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
          <div>
            <label htmlFor="tp-status" className="block text-xs font-semibold mb-1">
              Attempt Status
            </label>
            <select
              id="tp-status"
              aria-label="Attempt Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AttemptStatusFilter)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">All Questions ({statusCounts.total})</option>
              <option value="unattempted">Unattempted Only ({statusCounts.unattempted})</option>
              <option value="incorrect">Incorrect / Mistakes Only ({statusCounts.incorrect})</option>
            </select>
          </div>

          <div>
            <label htmlFor="tp-size" className="block text-xs font-semibold mb-1">
              Session Size
            </label>
            <select
              id="tp-size"
              aria-label="Session Size"
              value={String(sessionSize)}
              onChange={(e) => {
                const v = e.target.value;
                setSessionSize(v === 'all' ? 'all' : (Number(v) as SessionSizeOption));
              }}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {([5, 10, 15, 20, 25, 30, 40, 50, 100] as const).map((n) => (
                <option key={n} value={String(n)} disabled={n > filteredQuestions.length}>
                  {n} Questions ({Math.min(n, filteredQuestions.length)} available)
                </option>
              ))}
              <option value="all">All Matching ({filteredQuestions.length})</option>
            </select>
          </div>

          <div>
            <label htmlFor="tp-mode" className="block text-xs font-semibold mb-1">
              Practice Mode
            </label>
            <select
              id="tp-mode"
              aria-label="Practice Mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as 'learning' | 'test')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="learning">Learning Mode (instant feedback)</option>
              <option value="test">Test Mode (end-of-session review)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleOrder}
              onChange={(e) => setShuffleOrder(e.target.checked)}
              className="rounded"
            />
            <span>Shuffle question order</span>
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs text-muted font-medium">
              Fresh Remaining: <b>{freshRemainingCount}</b> / {filteredQuestions.length}
            </span>
            {servedCycleIds.length > 0 && (
              <button
                type="button"
                onClick={resetPracticeCycle}
                className="btn-ghost py-1.5 px-2.5 text-xs"
                title="Reset fresh-question cycle (preserves all past attempts & scores)"
              >
                Reset Practice Cycle
              </button>
            )}
            <button
              type="button"
              onClick={startFreshTest}
              disabled={loading || filteredQuestions.length === 0}
              className="btn-teal"
            >
              <Sparkles className="w-4 h-4" />
              {freshRemainingCount === 0 && filteredQuestions.length > 0
                ? 'Restart Fresh Cycle'
                : `Start Fresh Test (${
                    sessionSize === 'all'
                      ? Math.max(freshRemainingCount, filteredQuestions.length)
                      : Math.min(sessionSize, freshRemainingCount || filteredQuestions.length)
                  } Qs)`}
            </button>
            <button
              type="button"
              onClick={startSession}
              disabled={loading || filteredQuestions.length === 0}
              className="btn-primary"
            >
              <Sparkles className="w-4 h-4" />
              {loading
                ? 'Loading Question Bank...'
                : filteredQuestions.length === 0
                ? 'No Matching Questions'
                : `Start Practice (${
                    sessionSize === 'all'
                      ? filteredQuestions.length
                      : Math.min(sessionSize, filteredQuestions.length)
                  } Qs)`}
            </button>
          </div>
        </div>
      </div>

      {/* Related Official PYQs Panel */}
      <div className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <FileQuestion className="w-4 h-4 text-indigo-600" /> Related Official BPSC PYQs ({relatedPyqs.length})
            </h2>
            <p className="text-xs text-muted">
              Verified official exam questions matching your selected level, subject, or topic.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/pyq" className="btn-ghost py-1.5 px-3 text-xs">
              <BookOpen className="w-3.5 h-3.5" /> Explore PYQs
            </Link>
            <Link to="/pyq-trends" className="btn-teal py-1.5 px-3 text-xs">
              <ExternalLink className="w-3.5 h-3.5" /> PYQ Exam Trends
            </Link>
          </div>
        </div>

        {relatedPyqs.length === 0 ? (
          <div className="text-xs text-muted py-2">
            No verified official PYQ items match this exact narrow filter yet. Switch to All Levels or open the PYQ
            Explorer to browse all official papers.
          </div>
        ) : (
          <div className="space-y-2.5">
            {relatedPyqs.map((pyq) => {
              const keyOpen = openPyqKeys.has(pyq.id);
              return (
                <div key={pyq.id} className="card-elevated p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge-theme px-2 py-0.5 rounded font-bold text-[10px]">{pyq.cycle}</span>
                      <span className="font-semibold text-muted">
                        {pyq.level} &middot; {pyq.part} &middot; Q{pyq.qno || '—'}
                      </span>
                      <span className="text-teal-700 dark:text-teal-300 font-semibold">{pyq.topic}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenPyqKeys((prev) => {
                          const next = new Set(prev);
                          if (next.has(pyq.id)) next.delete(pyq.id);
                          else next.add(pyq.id);
                          return next;
                        })
                      }
                      className="btn-ghost py-1 px-2 text-[11px]"
                    >
                      {keyOpen ? (
                        <>
                          Hide Official Key <ChevronUp className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          Show Official Key <ChevronDown className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  </div>
                  <div className={`font-semibold text-sm ${DEVANAGARI_RE.test(pyq.stem) ? 'hindi' : ''}`}>
                    {pyq.stem}
                  </div>
                  {keyOpen && (
                    <div className="pt-1.5 border-t space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="font-bold" style={{ color: 'var(--correct-text)' }}>
                        Official Key: ({pyq.answer}) {pyq.options[pyq.answer as OptionKey] || ''}
                      </div>
                      <div className="text-muted">
                        {pyq.keyStatus} &middot; {pyq.source}
                      </div>
                      {pyq.explanation && <div>{pyq.explanation}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
