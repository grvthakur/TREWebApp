import type { Lesson, Question, TeachingLevel } from '../types';

export interface PracticeFilterCriteria {
  section: string;
  topic?: string;
  topics?: string[];
  subtopic?: string;
  subtopicPrefixes?: string[];
  chapterId?: string;
  level?: TeachingLevel;
}

export function getQuestionTopic(q: Pick<Question, 'topic' | 'subtopic'>): string {
  return (q.topic || q.subtopic || 'General').trim();
}

export function getQuestionChapterId(q: Pick<Question, 'chapterId' | 'subtopic'>): string {
  return (q.chapterId || q.subtopic || 'General').trim();
}

export function getQuestionChapterTitle(q: Pick<Question, 'chapterTitle' | 'subtopic' | 'chapterId'>): string {
  return (q.chapterTitle || q.subtopic || q.chapterId || 'General').trim();
}

export function dedupeQuestionsById<T extends { id: string }>(questions: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const q of questions) {
    if (!seen.has(q.id)) {
      seen.add(q.id);
      out.push(q);
    }
  }
  return out;
}

/**
 * Single source of truth for matching a question against a lesson or Topic-Wise Practice filter.
 * - Never falls back to lesson.id as chapterId.
 * - Supports multiple exact topic names (`topics[]`) without comma splitting (safe for "Speed, Time and Distance").
 * - Supports optional `subtopicPrefixes[]` for clean subject splits (e.g. Physics/Chemistry vs Biology).
 */
export function matchesPracticeFilter(
  q: Question,
  filter: PracticeFilterCriteria,
  options?: { ignoreLevel?: boolean },
): boolean {
  if (!options?.ignoreLevel && filter.level && filter.level !== 'all') {
    if (q.levels && q.levels.length > 0 && !q.levels.includes(filter.level)) {
      return false;
    }
  }

  if (filter.chapterId && filter.chapterId !== 'all') {
    if (getQuestionChapterId(q).toLowerCase() !== filter.chapterId.toLowerCase()) {
      return false;
    }
  }

  const topicList = filter.topics?.length
    ? filter.topics.map((t) => t.trim().toLowerCase()).filter(Boolean)
    : filter.topic && filter.topic !== 'all'
      ? [filter.topic.trim().toLowerCase()]
      : [];

  if (topicList.length > 0) {
    const qTopic = getQuestionTopic(q).toLowerCase();
    if (!topicList.includes(qTopic)) {
      return false;
    }
  }

  if (filter.subtopic && filter.subtopic !== 'all') {
    if ((q.subtopic || '').trim().toLowerCase() !== filter.subtopic.trim().toLowerCase()) {
      return false;
    }
  }

  if (filter.subtopicPrefixes?.length) {
    const qSub = (q.subtopic || '').trim().toLowerCase();
    const matchedPrefix = filter.subtopicPrefixes.some((p) => qSub.startsWith(p.trim().toLowerCase()));
    if (!matchedPrefix) {
      return false;
    }
  }

  return true;
}

/**
 * Resolves a lesson's canonical practice filter without ever forcing `lesson.id` as `chapterId`.
 * Returns `null` when a lesson has no practiceFilter (e.g. overview/reference-only lessons).
 */
export function resolveCanonicalPracticeFilter(
  lesson: Pick<Lesson, 'practiceFilter'>,
  explicitLevel?: TeachingLevel,
): PracticeFilterCriteria | null {
  const pf = lesson.practiceFilter;
  if (!pf?.section) return null;

  const topics = pf.topics?.length
    ? pf.topics.map((t) => t.trim()).filter(Boolean)
    : undefined;

  return {
    section: pf.section,
    topic: !topics && (pf.topic || pf.subtopic) ? (pf.topic || pf.subtopic) : undefined,
    topics,
    subtopic: pf.subtopic,
    subtopicPrefixes: pf.subtopicPrefixes?.length
      ? pf.subtopicPrefixes.map((p) => p.trim()).filter(Boolean)
      : undefined,
    chapterId: pf.chapterId ? pf.chapterId : undefined,
    level: explicitLevel && explicitLevel !== 'all'
      ? explicitLevel
      : pf.levels?.length === 1
        ? (pf.levels[0] as TeachingLevel)
        : undefined,
  };
}

/**
 * Builds a backward-compatible Topic-Wise Practice URL using repeated `topic` params
 * (never comma-joined, so topics like "Speed, Time and Distance" round-trip losslessly).
 */
export function buildCanonicalTopicPracticeUrl(
  moduleSlug: string,
  lesson: Pick<Lesson, 'id' | 'practiceFilter'>,
  explicitLevel?: TeachingLevel,
): string | null {
  const filter = resolveCanonicalPracticeFilter(lesson, explicitLevel);
  if (!filter) return null;

  const qs = new URLSearchParams();
  qs.set('module', moduleSlug);
  qs.set('lesson', lesson.id);
  qs.set('section', filter.section);

  if (filter.topics?.length) {
    for (const t of filter.topics) {
      qs.append('topic', t);
    }
  } else if (filter.topic) {
    qs.set('topic', filter.topic);
  }

  if (filter.subtopicPrefixes?.length) {
    for (const p of filter.subtopicPrefixes) {
      qs.append('subtopicPrefix', p);
    }
  }

  if (filter.chapterId) {
    qs.set('chapter', filter.chapterId);
  }

  qs.set('level', explicitLevel || filter.level || 'all');
  qs.set('autostart', '1');
  qs.set('returnTo', `/study/${moduleSlug}/${lesson.id}`);
  return `/topic-practice?${qs.toString()}`;
}

/**
 * Builds a deterministic storage key fragment for multi-topic/prefix practice sessions
 * so different chapters never collide in localStorage.
 */
export function buildTopicsKeySegment(topics: string[], subtopicPrefixes: string[] = []): string {
  const tPart = topics.length ? [...topics].sort().join('|') : 'all';
  const pPart = subtopicPrefixes.length ? `::pfx=${[...subtopicPrefixes].sort().join('|')}` : '';
  return `${tPart}${pPart}`;
}
