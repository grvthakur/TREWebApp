import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle, BookOpen, Bookmark, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  Clock, Download, ExternalLink, Eye, EyeOff, Flag, Highlighter, Maximize2, Minimize2, PanelLeftClose,
  PanelLeftOpen, PenTool, Redo2, Search, ShieldAlert, Sparkles, StickyNote, Trash2, Undo2, X,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import { downloadLessonPdf, downloadLessonRevisionPdf } from '../services/pdfService';
import { getReferencesForModule } from '../data/textbookReferences';
import { TextbookReferenceCard } from '../components/TextbookReferenceCard';
import { renderFormattedInline } from '../utils/inlineFormat';
import {
  dedupeQuestionsById,
  matchesPracticeFilter,
  resolveCanonicalPracticeFilter,
} from '../utils/practiceFilter';
import { db, getActiveDbUserId } from '../storage/db';
import type { Lesson, LessonBlock, LessonModuleData, TeachingLevel } from '../types';

interface InkStroke {
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

interface LessonAnnotation {
  id: string;
  blockIndex: number;
  kind: 'highlight' | 'note';
  color: string;
  text: string;
  updatedAt: number;
}

function annotationStorageKey(lessonId: string): string {
  return `tre_lesson_ann_${getActiveDbUserId() || 'guest'}_${lessonId}`;
}

function inkStorageKey(lessonId: string): string {
  return `tre_lesson_ink_${getActiveDbUserId() || 'guest'}_${lessonId}`;
}

/** Cleans repeated Devanagari combining marks introduced during PDF text extraction. Null-safe. */
export function cleanDevanagariArtifacts(text: string | undefined | null): string {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\u0902{2,}/g, '\u0902')
    .replace(/\u093e{2,}/g, '\u093e')
    .replace(/\u093f{2,}/g, '\u093f')
    .replace(/\u0940{2,}/g, '\u0940')
    .replace(/\u0941{2,}/g, '\u0941')
    .replace(/\u0942{2,}/g, '\u0942')
    .replace(/\u0947{2,}/g, '\u0947')
    .replace(/\u0948{2,}/g, '\u0948')
    .replace(/\u094d{2,}/g, '\u094d')
    .replace(/([क-ह])\s+([ा-ौ्])/g, '$1$2')
    .trim();
}

export type SemanticKind =
  | 'objective' | 'def' | 'rule' | 'ok' | 'err' | 'trap' | 'warn' | 'rev' | 'pyq' | 'answer-key' | null;

export function classifyAcademicCallout(text: string | undefined | null): { kind: SemanticKind; cls: string; label: string } | null {
  const t = (text ?? '').trim();
  // Never turn bare heading-only labels into duplicate empty callout cards!
  if (/^(Commonly Confused Facts\s*&\s*Exam Traps|Verified Official BPSC PYQ Evidence|Exam Traps?|Quick Revision|Important Context\s*\/\s*Note|Key Rules\s*&\s*Structures)$/i.test(t)) {
    return null;
  }
  if (/^(All Levels|Learning Objective)\b/i.test(t) || /Learning Objective:/i.test(t)) {
    return { kind: 'objective', cls: 'acad-box acad-def', label: 'Learning Objective' };
  }
  if (/^(Core Concept|Definition|Meaning)\s*[:—-]/i.test(t)) {
    return { kind: 'def', cls: 'acad-box acad-def', label: 'Definition / Core Concept' };
  }
  if (/^(Rule|Grammar Rule|Important Rule|Formula|Key Literary Characteristics)\b/i.test(t)) {
    return { kind: 'rule', cls: 'acad-box acad-rule', label: 'Important Rule & Structure' };
  }
  if (/^(Simple|Correct|Right Example)\s*[:—-]/i.test(t)) {
    return { kind: 'ok', cls: 'acad-box acad-ok', label: 'Correct / Standard Example' };
  }
  if (/^(Advanced)\s*[:—-]/i.test(t)) {
    return { kind: 'rule', cls: 'acad-box acad-rule', label: 'Advanced Example' };
  }
  if (/^(Incorrect|Wrong|Common Error|Avoid|Writing .*?(?:incorrect|wrong|→))/i.test(t)) {
    return { kind: 'err', cls: 'acad-box acad-err', label: 'Common Error to Avoid' };
  }
  if (/^(Do NOT|Exam Trap|Trap|Warning|Caution|Commonly Confused)/i.test(t)) {
    return { kind: 'trap', cls: 'acad-box acad-trap', label: 'Exam Trap' };
  }
  if (/^(Exception|Note|Important Note|Social & Political Context|Historical, Social)/i.test(t)) {
    return { kind: 'warn', cls: 'acad-box acad-warn', label: 'Important Context / Note' };
  }
  if (/^(Verified Official BPSC PYQ|TRE-[123]\b)/i.test(t)) {
    return { kind: 'pyq', cls: 'acad-box acad-def', label: 'Verified Official BPSC PYQ Evidence' };
  }
  // Only classify genuine compact revision callouts — never turn answer headings or MCQ key dumps into repeated Reveal boxes.
  if (/^(Quick Revision|Cheat-Sheet|One-Look Revision|Memory Trick|Tip|Exam Tip|Key Takeaway|Summary)\b/i.test(t)) {
    return { kind: 'rev', cls: 'acad-box acad-rev', label: 'Quick Revision' };
  }
  return null;
}

/**
 * Renders safe inline emphasis (**bold**, *italic*) plus optional bold lead-in label.
 * Replaces legacy global NOT/NEVER chip highlighting with restrained textbook emphasis.
 */
function renderRichText(raw: string): React.ReactNode {
  const text = cleanDevanagariArtifacts(raw);
  const labelMatch = text.match(/^([A-Za-z][A-Za-z0-9 /&'()–-]{1,42}:)(\s+.*)?$/);
  if (labelMatch && !labelMatch[1].startsWith('**')) {
    return (
      <>
        <strong className="font-semibold text-slate-900 dark:text-white">{labelMatch[1]}</strong>
        {labelMatch[2] ? renderFormattedInline(labelMatch[2]) : null}
      </>
    );
  }
  return renderFormattedInline(text);
}

/** Parses legacy "Rule N — Title: body" list items into crisp visual rule entries so no chapter blends together. */
function parseLegacyRuleItem(item: string): { number: string; title: string; body: string } | null {
  const m = item.trim().match(/^Rule\s+(\d+)\s*[—–-]\s*([^:]{3,80}):\s*(.+)$/i);
  if (!m) return null;
  return { number: m[1].padStart(2, '0'), title: m[2].trim(), body: m[3].trim() };
}

function readingPosStorageKey(lessonId: string): string {
  return `tre_lesson_pos_${getActiveDbUserId() || 'guest'}_${lessonId}`;
}

function getSectionTheme(heading: string): { bar: string; badge?: string } {
  const h = heading.toLowerCase();
  if (h.includes('mistake') || h.includes('error')) return { bar: 'border-rose-500 text-rose-700 dark:text-rose-300', badge: 'Mistakes' };
  if (h.includes('exception') || h.includes('trap') || h.includes('confused')) return { bar: 'border-amber-500 text-amber-700 dark:text-amber-300', badge: 'Exam Trap' };
  if (h.includes('rule') || h.includes('structure') || h.includes('form')) return { bar: 'border-violet-500 text-violet-700 dark:text-violet-300', badge: 'Rules' };
  if (h.includes('example')) return { bar: 'border-emerald-500 text-emerald-700 dark:text-emerald-300', badge: 'Examples' };
  if (h.includes('pyq') || h.includes('practice') || h.includes('mcq')) return { bar: 'border-indigo-500 text-indigo-700 dark:text-indigo-300', badge: 'Practice' };
  if (h.includes('revision') || h.includes('summary')) return { bar: 'border-teal-500 text-teal-700 dark:text-teal-300', badge: 'Revise' };
  return { bar: 'border-teal-600 text-teal-800 dark:text-teal-300' };
}

/** Detects obsolete PDF static Table-of-Contents tables (chapter titles paired only with page numbers). */
function isPdfTocTable(b: LessonBlock): boolean {
  if (b.type !== 'table' || b.headers.length !== 2) return false;
  const h1IsPage = /^\d{1,3}$/.test(b.headers[1].trim()) || /^page$/i.test(b.headers[1].trim());
  const rowsLookLikePages = b.rows.length >= 2 && b.rows.filter((r) => /^\d{1,3}$/.test((r[1] || '').trim())).length >= Math.ceil(b.rows.length * 0.6);
  return h1IsPage && rowsLookLikePages;
}

/** Merges consecutive broken PDF lines inside the same paragraph and strips dead PDF TOC tables. */
function normalizeLessonBlocks(blocks: LessonBlock[]): LessonBlock[] {
  const out: LessonBlock[] = [];
  let activeHindi: string[] = [];

  const flushHindi = () => {
    if (activeHindi.length > 0) {
      const cleaned = activeHindi.map(cleanDevanagariArtifacts).filter((t) => !/^सरल हि.*Hindi (?:Explanation|Summary)\)?$/i.test(t));
      if (cleaned.length > 0) out.push({ type: 'hindi', text: cleaned.join(' ') });
      activeHindi = [];
    }
  };

  for (const b of blocks) {
    if (isPdfTocTable(b)) continue;
    if (b.type === 'hindi') {
      activeHindi.push(b.text);
      continue;
    }
    flushHindi();
    if (b.type === 'p') {
      const txt = cleanDevanagariArtifacts(b.text);
      const prev = out[out.length - 1];
      const looksLikeContinuation =
        prev &&
        prev.type === 'p' &&
        !classifyAcademicCallout(txt) &&
        !/[.!?।:;]$/.test(prev.text.trim()) &&
        !/^[A-Z][a-z]+:/.test(txt);
      if (looksLikeContinuation) {
        prev.text = `${prev.text.trim()} ${txt}`;
        continue;
      }
      out.push({ type: 'p', text: txt });
    } else {
      out.push(b);
    }
  }
  flushHindi();
  return out;
}

const KindIcon: React.FC<{ kind: SemanticKind }> = ({ kind }) => {
  if (kind === 'def' || kind === 'objective') return <BookOpen className="w-3.5 h-3.5 shrink-0" />;
  if (kind === 'trap' || kind === 'warn') return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
  if (kind === 'err') return <ShieldAlert className="w-3.5 h-3.5 shrink-0" />;
  if (kind === 'ok' || kind === 'rev' || kind === 'answer-key') return <Sparkles className="w-3.5 h-3.5 shrink-0" />;
  return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
};

export interface LessonPracticeMapping {
  section: string;
  topic?: string;
  topics?: string[];
  subtopic?: string;
  subtopicPrefixes?: string[];
  chapterId?: string;
  level?: string;
}

const EXACT_LESSON_PRACTICE_MAP: Record<string, LessonPracticeMapping> = {
  // 1. Grammar (18 lessons)
  'grammar-01': { section: 'grammar', chapterId: 'grammar-01' },
  'grammar-02': { section: 'grammar', topic: 'Pronouns & Antecedent Agreement', chapterId: 'grammar-02' },
  'grammar-03': { section: 'grammar', chapterId: 'grammar-03' },
  'grammar-04': { section: 'grammar', topic: 'Parts of Speech & Adverbs', chapterId: 'grammar-04' },
  'grammar-05': { section: 'grammar', chapterId: 'grammar-05' },
  'grammar-06': { section: 'grammar', topic: 'Tenses & Conditionals', chapterId: 'grammar-06' },
  'grammar-07': { section: 'grammar', topic: 'Subject-Verb Agreement', chapterId: 'grammar-07' },
  'grammar-08': { section: 'grammar', topic: 'Articles & Determiners', chapterId: 'grammar-08' },
  'grammar-09': { section: 'grammar', topic: 'Prepositions & Fixed Usage', chapterId: 'grammar-09' },
  'grammar-10': { section: 'grammar', topic: 'Conjunctions & Correlatives', chapterId: 'grammar-10' },
  'grammar-11': { section: 'grammar', topic: 'Active & Passive Voice', chapterId: 'grammar-11' },
  'grammar-12': { section: 'grammar', topic: 'Direct & Indirect Speech', chapterId: 'grammar-12' },
  'grammar-13': { section: 'grammar', topic: 'Phrases & Clauses', chapterId: 'grammar-13' },
  'grammar-14': { section: 'grammar', topic: 'Non-Finite Verbs', chapterId: 'grammar-14' },
  'grammar-15': { section: 'grammar', topic: 'Sentence Transformation', chapterId: 'grammar-15' },
  'grammar-16': { section: 'grammar', topic: 'Conditionals & Question Tags', chapterId: 'grammar-16' },
  'grammar-17': { section: 'grammar', topic: 'Punctuation & Mechanics', chapterId: 'grammar-17' },
  'grammar-18': { section: 'grammar', topic: 'Error Detection & Correction', chapterId: 'grammar-18' },

  // 2. Literature (13 lessons)
  'literature-01': { section: 'literature', topic: 'Old English / Anglo-Saxon Period', chapterId: 'literature-01' },
  'literature-02': { section: 'literature', topic: 'Middle English Period & Chaucer', chapterId: 'literature-02' },
  'literature-03': { section: 'literature', topic: 'Renaissance & Early Tudor Period', chapterId: 'literature-03' },
  'literature-04': { section: 'literature', topic: 'Elizabethan Age & William Shakespeare', chapterId: 'literature-04' },
  'literature-05': { section: 'literature', topic: 'Jacobean, Caroline, Metaphysical & Cavalier Age', chapterId: 'literature-05' },
  'literature-06': { section: 'literature', topic: 'Puritan, Commonwealth & Restoration Age', chapterId: 'literature-06' },
  'literature-07': { section: 'literature', topic: 'Neoclassical, Augustan & Age of Sensibility', chapterId: 'literature-07' },
  'literature-08': { section: 'literature', topic: 'The Romantic Age', chapterId: 'literature-08' },
  'literature-09': { section: 'literature', topic: 'The Victorian Age', chapterId: 'literature-09' },
  'literature-10': { section: 'literature', topic: 'Modern Age (1901–1945)', chapterId: 'literature-10' },
  'literature-11': { section: 'literature', topic: 'Postmodern & Contemporary British Literature', chapterId: 'literature-11' },
  'literature-12': { section: 'literature', topic: 'American Literature', chapterId: 'literature-12' },
  'literature-13': { section: 'literature', topic: 'Indian English & Postcolonial Literature', chapterId: 'literature-13' },

  // 3. Timeline (2 lessons)
  'timeline-01': { section: 'literature', chapterId: 'timeline-01' },
  'timeline-02': { section: 'literature', chapterId: 'timeline-02' },

  // 4. Literary Terms (2 lessons)
  'terms-01': { section: 'literary-terms', topic: 'Literary Terms & Devices', chapterId: 'terms-01' },
  'terms-02': { section: 'literary-terms', topic: 'Criticism & Movements', chapterId: 'terms-02' },

  // 5. Linguistics & Criticism (3 lessons)
  'linguistics-01': { section: 'pg-advanced', topic: 'Literary Theory & Criticism', level: '11-12', chapterId: 'linguistics-01' },
  'linguistics-02': { section: 'pg-advanced', topic: 'Phonetics & IPA', level: '11-12', chapterId: 'linguistics-02' },
  'linguistics-03': { section: 'pg-advanced', topic: 'Prosody, Meter & Stanzas', level: '11-12', chapterId: 'linguistics-03' },

  // 6. Pedagogy (1 lesson)
  'pedagogy-01': { section: 'literary-terms', topic: 'Linguistics', chapterId: 'pedagogy-01' },

  // 7–8. Comprehension (2 lessons)
  'comprehension-01': { section: 'comprehension', topic: 'Prose & Poetry Analysis', chapterId: 'comprehension-01' },
  'comprehension-adv-01': { section: 'comprehension', level: '9-10', chapterId: 'comprehension-adv-01' },

  // 9. Revision (3 lessons)
  'revision-01': { section: 'grammar', chapterId: 'revision-01' },
  'revision-02': { section: 'literature', topic: 'Literary Period', chapterId: 'revision-02' },
  'revision-03': { section: 'literary-terms', topic: 'Literary Terms & Devices', chapterId: 'revision-03' },

  // 10. NCERT & Bihar SCERT (4 lessons)
  'ncert-scert-01': { section: 'textbooks-68', level: '6-8', chapterId: 'ncert-scert-01' },
  'ncert-scert-02': { section: 'textbooks-910', level: '9-10', chapterId: 'ncert-scert-02' },
  'ncert-scert-03': { section: 'textbooks-1112', level: '11-12', chapterId: 'ncert-scert-03' },
  'ncert-scert-04': { section: 'textbooks-shared', chapterId: 'ncert-scert-04' },

  // 11. General Studies (4 lessons)
  'general-studies-01': { section: 'general-studies', topic: 'Elementary Math', chapterId: 'general-studies-01' },
  'general-studies-02': { section: 'general-studies', topic: 'Math & Reasoning', chapterId: 'general-studies-02' },
  'general-studies-03': { section: 'general-studies', topic: 'General Science', chapterId: 'general-studies-03' },
  'general-studies-04': { section: 'general-studies', topic: 'Geography', chapterId: 'general-studies-04' },

  // 12. Bihar Special & Current Affairs (2 lessons)
  'bihar-ca-01': { section: 'general-studies', topic: 'Bihar Special', chapterId: 'bihar-ca-01' },
  'bihar-ca-02': { section: 'general-studies', topic: 'Current Affairs 2026', chapterId: 'bihar-ca-02' },

  // 13. Qualifying Language (1 lesson)
  'qualifying-language-01': { section: 'qualifying', chapterId: 'qualifying-language-01' },

  // 14. Exam Info (1 lesson)
  'exam-info-01': { section: 'qualifying', chapterId: 'exam-info-01' },

  // 15. Syllabus Detail (2 lessons)
  'syllabus-detail-01': { section: 'grammar', chapterId: 'syllabus-detail-01' },
  'syllabus-detail-02': { section: 'literature', chapterId: 'syllabus-detail-02' },
};

/**
 * Resolves the Topic-Wise Practice filter for any study lesson, honoring `lesson.practiceFilter`
 * when present and applying a deterministic fallback across all 58 existing lessons (and future modules).
 */
export function resolveLessonPracticeFilter(
  moduleSlug: string,
  lesson: Pick<Lesson, 'id' | 'title' | 'module' | 'levels' | 'practiceFilter'>,
): LessonPracticeMapping {
  if (lesson.practiceFilter?.section) {
    const canonical = resolveCanonicalPracticeFilter(lesson);
    if (canonical) {
      return {
        section: canonical.section,
        topic: canonical.topic,
        topics: canonical.topics,
        subtopic: canonical.subtopic,
        subtopicPrefixes: canonical.subtopicPrefixes,
        // NEVER force lesson.id as chapterId when practiceFilter omits chapterId!
        chapterId: canonical.chapterId,
        level: canonical.level,
      };
    }
  }

  const exact = EXACT_LESSON_PRACTICE_MAP[lesson.id];
  if (exact) return exact;

  const mod = (moduleSlug || lesson.module || '').toLowerCase();
  const titleLower = lesson.title.toLowerCase();

  if (mod === 'mathematics') return { section: 'mathematics', chapterId: lesson.id };
  if (mod === 'grammar') return { section: 'grammar', chapterId: lesson.id };
  if (mod === 'literature' || mod === 'timeline') return { section: 'literature', chapterId: lesson.id };
  if (mod === 'terms' || mod === 'pedagogy') return { section: 'literary-terms', chapterId: lesson.id };
  if (mod === 'linguistics') return { section: 'pg-advanced', level: '11-12', chapterId: lesson.id };
  if (mod === 'comprehension' || mod === 'comprehension-adv') return { section: 'comprehension', chapterId: lesson.id };
  if (mod === 'qualifying-language') return { section: 'qualifying', chapterId: lesson.id };
  if (mod === 'ncert-scert') {
    if (titleLower.includes('9–10') || titleLower.includes('9-10')) return { section: 'textbooks-910', level: '9-10', chapterId: lesson.id };
    if (titleLower.includes('11–12') || titleLower.includes('11-12')) return { section: 'textbooks-1112', level: '11-12', chapterId: lesson.id };
    if (titleLower.includes('6–8') || titleLower.includes('6-8')) return { section: 'textbooks-68', level: '6-8', chapterId: lesson.id };
    return { section: 'textbooks-shared', chapterId: lesson.id };
  }
  if (mod === 'bihar-ca') {
    if (titleLower.includes('current affairs')) return { section: 'current-affairs', chapterId: lesson.id };
    return { section: 'general-studies', topic: 'Bihar Special', chapterId: lesson.id };
  }
  if (mod === 'general-studies') {
    if (titleLower.includes('science')) return { section: 'general-studies', topic: 'General Science', chapterId: lesson.id };
    if (titleLower.includes('geography') || titleLower.includes('polity')) return { section: 'general-studies', topic: 'Geography', chapterId: lesson.id };
    if (titleLower.includes('reasoning')) return { section: 'general-studies', topic: 'Math & Reasoning', chapterId: lesson.id };
    return { section: 'general-studies', chapterId: lesson.id };
  }

  return { section: 'grammar', chapterId: lesson.id };
}

export function buildTopicPracticeUrl(
  moduleSlug: string,
  lesson: Pick<Lesson, 'id' | 'title' | 'module' | 'levels' | 'practiceFilter'>,
  explicitLevel?: TeachingLevel,
): string {
  const mapping = resolveLessonPracticeFilter(moduleSlug, lesson);
  const qs = new URLSearchParams();
  const lvl: TeachingLevel = explicitLevel || 'all';
  qs.set('module', moduleSlug);
  qs.set('lesson', lesson.id);
  qs.set('section', mapping.section);
  // Use repeated `topic` params (NEVER comma-split, since topics like "Speed, Time and Distance" contain commas).
  if (mapping.topics?.length) {
    for (const t of mapping.topics) qs.append('topic', t);
  } else if (mapping.topic) {
    qs.set('topic', mapping.topic);
  }
  if (mapping.subtopicPrefixes?.length) {
    for (const p of mapping.subtopicPrefixes) qs.append('subtopicPrefix', p);
  }
  if (mapping.chapterId) qs.set('chapter', mapping.chapterId);
  qs.set('level', lvl);
  qs.set('autostart', '1');
  qs.set('returnTo', `/study/${moduleSlug}/${lesson.id}`);
  return `/topic-practice?${qs.toString()}`;
}

export interface StudyLessonProps {
  defaultModuleSlug?: string;
}

export const StudyLessonPage: React.FC<StudyLessonProps> = ({ defaultModuleSlug }) => {
  const params = useParams();
  const moduleSlug = params.moduleSlug ?? defaultModuleSlug ?? '';
  const lessonId = params.lessonId;
  const navigate = useNavigate();
  const [mod, setMod] = useState<LessonModuleData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [bookmarked, setBookmarked] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const prefKey = () => `tre_reader_prefs_${getActiveDbUserId() || 'guest'}`;
  const [fontSize, setFontSize] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(prefKey()) || '{}');
      return typeof saved.fontSize === 'number' ? Math.max(14, Math.min(22, saved.fontSize)) : 17;
    } catch { return 17; }
  });
  const [indexOpen, setIndexOpen] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(prefKey()) || '{}');
      if (typeof saved.indexOpen === 'boolean') return saved.indexOpen;
    } catch { /* ignore */ }
    return localStorage.getItem('tre_lesson_idx_open') !== '0';
  });
  const [focusMode, setFocusMode] = useState(false);
  const [viewMode, setViewMode] = useState<'read' | 'revision'>('read');
  const [tocOpen, setTocOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCursor, setSearchCursor] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportSaved, setReportSaved] = useState(false);
  const [savedSection, setSavedSection] = useState<string | null>(null);
  const [swipeEnabled, setSwipeEnabled] = useState(() => localStorage.getItem('tre_swipe_nav') !== '0');

  useEffect(() => {
    try {
      localStorage.setItem(prefKey(), JSON.stringify({ fontSize, indexOpen, swipeEnabled }));
    } catch { /* ignore */ }
  }, [fontSize, indexOpen, swipeEnabled]);
  const touchStartRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Set<number>>(new Set());
  const [highlightMode, setHighlightMode] = useState(false);
  const [annotations, setAnnotations] = useState<LessonAnnotation[]>([]);
  const [inkOpen, setInkOpen] = useState(false);
  const [showInk, setShowInk] = useState(true);
  const [inkTool, setInkTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [inkStrokes, setInkStrokes] = useState<InkStroke[]>([]);
  const [inkRedo, setInkRedo] = useState<InkStroke[]>([]);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkContainerRef = useRef<HTMLDivElement | null>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);

  useEffect(() => {
    if (!moduleSlug) {
      setErr('No study module selected. Choose a module from the sidebar.');
      return;
    }
    setErr(null);
    contentService.getLessonModule(moduleSlug).then(setMod).catch((e) => setErr(e.message));
    db.completed.where('kind').equals('lesson').toArray().then((arr) => setDoneIds(new Set(arr.map((a) => a.id))));
  }, [moduleSlug]);

  const lessons = mod?.lessons ?? [];
  const activeIdx = lessonId ? Math.max(0, lessons.findIndex((l) => l.id === lessonId)) : 0;
  const lesson: Lesson | undefined = lessons[activeIdx];
  const displayBlocks = useMemo(() => (lesson ? normalizeLessonBlocks(lesson.blocks) : []), [lesson]);

  const headings = useMemo(() => {
    const out: Array<{ id: string; text: string; level: 2 | 3 }> = [];
    displayBlocks.forEach((b, i) => {
      if (b.type === 'h2' || b.type === 'h3') {
        const id = b.id || `sec-${i}-${b.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`;
        out.push({ id, text: cleanDevanagariArtifacts(b.text), level: b.type === 'h2' ? 2 : 3 });
      }
    });
    return out;
  }, [displayBlocks]);

  const revisionCards = useMemo(() => {
    const cards: Array<{ kind: 'rule' | 'hindi' | 'summary' | 'table'; title: string; body: string; targetId: string }> = [];
    let lastHeadingId = headings[0]?.id || '';
    let lastHeadingText = headings[0]?.text || 'Chapter Notes';
    displayBlocks.forEach((b, i) => {
      if (b.type === 'h2' || b.type === 'h3') {
        lastHeadingId = b.id || `sec-${i}-${b.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`;
        lastHeadingText = cleanDevanagariArtifacts(b.text);
      } else if (b.type === 'rule') {
        cards.push({
          kind: 'rule',
          title: `${b.number ? `${b.number} · ` : ''}${b.title}`,
          body: `${b.coreRule}${b.exception ? ` — Caution: ${b.exception}` : ''}`,
          targetId: b.id || `rule-${i}`,
        });
      } else if (b.type === 'hindi') {
        cards.push({ kind: 'hindi', title: 'हिंदी में समझें', body: b.text, targetId: lastHeadingId });
      } else if (b.type === 'list') {
        const isRevisionSection = /revision|summary|takeaway|mistake|cheat|checklist|formula|key|trap/i.test(lastHeadingText);
        b.items.forEach((it) => {
          const parsed = parseLegacyRuleItem(it);
          if (parsed) {
            cards.push({ kind: 'rule', title: `${parsed.number} · ${parsed.title}`, body: parsed.body, targetId: lastHeadingId });
          } else if (isRevisionSection && cards.length < 28) {
            cards.push({ kind: 'summary', title: lastHeadingText, body: it, targetId: lastHeadingId });
          }
        });
      } else if (b.type === 'table' && b.rows.length > 0 && cards.length < 28) {
        const isKeyTable = /revision|formula|error|mistake|timeline|chronolog|comparison|summary|rule|author|work|date|type|trap|fact/i.test(
          `${lastHeadingText} ${b.headers.join(' ')}`,
        );
        if (isKeyTable) {
          const preview = b.rows.slice(0, 4).map((r) => `${r[0]} → ${r[1] || r[2] || ''}`).join(' · ');
          cards.push({ kind: 'table', title: lastHeadingText, body: preview, targetId: lastHeadingId });
        }
      }
    });
    return cards;
  }, [displayBlocks, headings]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [] as number[];
    const matches: number[] = [];
    displayBlocks.forEach((b, i) => {
      if (JSON.stringify(b).toLowerCase().includes(q)) matches.push(i);
    });
    return matches;
  }, [displayBlocks, searchQuery]);

  useEffect(() => {
    setSearchCursor(0);
  }, [searchQuery, lesson?.id]);

  const jumpToSearchMatch = (delta: number) => {
    if (searchMatches.length === 0) return;
    const nextIdx = (searchCursor + delta + searchMatches.length) % searchMatches.length;
    setSearchCursor(nextIdx);
    const blockIndex = searchMatches[nextIdx];
    const el = document.querySelector(`[data-block-idx="${blockIndex}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const bookmarkRuleOrSection = async (id: string, title: string) => {
    if (!lesson) return;
    await db.bookmarks.put({
      id: `${lesson.id}::${id}`,
      type: 'lesson',
      title: `${lesson.title} — ${title}`,
      route: `/study/${moduleSlug}/${lesson.id}`,
      createdAt: Date.now(),
    });
  };

  const submitLessonReport = () => {
    if (!lesson || !reportText.trim()) return;
    try {
      const k = `tre_content_reports_${getActiveDbUserId() || 'guest'}`;
      const existing = JSON.parse(localStorage.getItem(k) || '[]');
      existing.unshift({
        id: `rep-${Date.now()}`,
        lessonId: lesson.id,
        moduleSlug,
        lessonTitle: lesson.title,
        section: savedSection || headings[0]?.text || 'top',
        note: reportText.trim(),
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(k, JSON.stringify(existing.slice(0, 100)));
      setReportSaved(true);
      setReportText('');
      window.setTimeout(() => { setReportSaved(false); setReportOpen(false); }, 1200);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('tre:focus-reading', { detail: { active: focusMode } }));
    return () => {
      window.dispatchEvent(new CustomEvent('tre:focus-reading', { detail: { active: false } }));
    };
  }, [focusMode]);

  useEffect(() => {
    if (!lesson) return;
    setRevealedKeys(new Set());
    setViewMode('read');
    setTocOpen(false);
    try {
      setSavedSection(localStorage.getItem(readingPosStorageKey(lesson.id)));
    } catch { setSavedSection(null); }
    db.bookmarks.get(lesson.id).then((b) => setBookmarked(Boolean(b)));
    db.notes.get(`note-${lesson.id}`).then((n) => setNoteText(n?.content ?? ''));
    try {
      const raw = localStorage.getItem(annotationStorageKey(lesson.id));
      setAnnotations(raw ? JSON.parse(raw) : []);
    } catch { setAnnotations([]); }
    try {
      const rawInk = localStorage.getItem(inkStorageKey(lesson.id));
      setInkStrokes(rawInk ? JSON.parse(rawInk) : []);
    } catch { setInkStrokes([]); }
    setInkRedo([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [lesson?.id]);

  const toggleIndex = () => {
    setIndexOpen((v: boolean) => {
      const next = !v;
      localStorage.setItem('tre_lesson_idx_open', next ? '1' : '0');
      return next;
    });
  };

  const persistInk = (next: InkStroke[]) => {
    if (!lesson) return;
    setInkStrokes(next);
    try { localStorage.setItem(inkStorageKey(lesson.id), JSON.stringify(next)); } catch { /* ignore */ }
  };

  useEffect(() => {
    const c = inkCanvasRef.current;
    const box = inkContainerRef.current;
    if (!c || !box) return;
    const redraw = () => {
      const rect = box.getBoundingClientRect();
      c.width = Math.max(1, Math.floor(rect.width));
      c.height = Math.max(1, Math.floor(rect.height));
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      if (!showInk) return;
      const list = activeStrokeRef.current ? [...inkStrokes, activeStrokeRef.current] : inkStrokes;
      for (const s of list) {
        if (s.points.length < 2) continue;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (s.tool === 'eraser') {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.lineWidth = s.width * 4;
          ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else if (s.tool === 'highlighter') {
          ctx.globalAlpha = 0.32;
          ctx.lineWidth = s.width * 4.5;
          ctx.strokeStyle = s.color;
        } else {
          ctx.globalAlpha = 0.92;
          ctx.lineWidth = s.width;
          ctx.strokeStyle = s.color;
        }
        ctx.beginPath();
        ctx.moveTo(s.points[0].x * c.width, s.points[0].y * c.height);
        for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x * c.width, s.points[i].y * c.height);
        ctx.stroke();
        ctx.restore();
      }
    };
    redraw();
    window.addEventListener('resize', redraw);
    return () => window.removeEventListener('resize', redraw);
  }, [inkStrokes, showInk, fontSize, lesson?.id, indexOpen, focusMode]);

  const onInkDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!inkOpen) return;
    const c = inkCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = {
      tool: inkTool, color: inkTool === 'highlighter' ? '#facc15' : '#4f46e5', width: inkTool === 'pen' ? 2.5 : 3.5,
      points: [{ x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height }],
    };
    setInkRedo([]);
  };
  const onInkMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current || !inkOpen) return;
    const c = inkCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    activeStrokeRef.current.points.push({ x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height });
    setInkStrokes((prev) => [...prev]);
  };
  const onInkUp = () => {
    if (!activeStrokeRef.current) return;
    const s = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (s.points.length >= 2) persistInk([...inkStrokes, s]);
  };

  const persistAnnotations = (next: LessonAnnotation[]) => {
    if (!lesson) return;
    setAnnotations(next);
    try { localStorage.setItem(annotationStorageKey(lesson.id), JSON.stringify(next)); } catch { /* ignore */ }
  };

  const toggleBlockHighlight = (blockIndex: number) => {
    if (!highlightMode || !lesson) return;
    const existing = annotations.find((a) => a.blockIndex === blockIndex && a.kind === 'highlight');
    if (existing) persistAnnotations(annotations.filter((a) => a.id !== existing.id));
    else persistAnnotations([...annotations, { id: `hl-${lesson.id}-${blockIndex}-${Date.now()}`, blockIndex, kind: 'highlight', color: '#fef08a', text: '', updatedAt: Date.now() }]);
  };

  const toggleDone = async () => {
    if (!lesson) return;
    if (doneIds.has(lesson.id)) {
      await db.completed.delete(lesson.id);
      const next = new Set(doneIds); next.delete(lesson.id); setDoneIds(next);
    } else {
      await db.completed.put({ id: lesson.id, kind: 'lesson', completedAt: Date.now() });
      const next = new Set(doneIds); next.add(lesson.id); setDoneIds(next);
    }
  };

  const toggleBookmark = async () => {
    if (!lesson) return;
    if (bookmarked) { await db.bookmarks.delete(lesson.id); setBookmarked(false); }
    else {
      await db.bookmarks.put({ id: lesson.id, type: 'lesson', title: lesson.title, route: `/study/${moduleSlug}/${lesson.id}`, createdAt: Date.now() });
      setBookmarked(true);
    }
  };

  const saveNote = async () => {
    if (!lesson) return;
    await db.notes.put({ id: `note-${lesson.id}`, targetId: lesson.id, title: lesson.title, content: noteText, updatedAt: Date.now() });
    setNoteOpen(false);
  };

  if (err) return <div className="card p-6 text-sm text-rose-600">{err}</div>;
  const [relatedMcqCount, setRelatedMcqCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const filter = lesson ? resolveCanonicalPracticeFilter(lesson) : null;
    if (!filter || filter.section === 'all' || typeof contentService.getQuestionSection !== 'function') {
      setRelatedMcqCount(null);
      return;
    }
    contentService
      .getQuestionSection(filter.section)
      .then((qs) => {
        if (!active) return;
        const matched = dedupeQuestionsById(qs.filter((q) => matchesPracticeFilter(q, filter, { ignoreLevel: true })));
        setRelatedMcqCount(matched.length);
      })
      .catch(() => { if (active) setRelatedMcqCount(null); });
    return () => { active = false; };
  }, [
    lesson?.id,
    lesson?.practiceFilter?.section,
    lesson?.practiceFilter?.chapterId,
    lesson?.practiceFilter?.topic,
    lesson?.practiceFilter?.topics?.join('\u0000'),
    lesson?.practiceFilter?.subtopic,
    lesson?.practiceFilter?.subtopicPrefixes?.join('\u0000'),
  ]);

  if (!mod || !lesson) return <div className="card p-6 text-sm text-muted">Loading lesson...</div>;

  const isDone = doneIds.has(lesson.id);
  const prevLesson = activeIdx > 0 ? lessons[activeIdx - 1] : null;
  const nextLesson = activeIdx < lessons.length - 1 ? lessons[activeIdx + 1] : null;
  const showSidebar = indexOpen && !focusMode;
  const refs = getReferencesForModule(moduleSlug);
  const topicPracticeUrl = buildTopicPracticeUrl(moduleSlug, lesson);

  const onTouchStartLesson = (e: React.TouchEvent<HTMLElement>) => {
    if (!swipeEnabled || inkOpen || highlightMode || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const ignore = Boolean(target?.closest('table, input, textarea, select, canvas, button, a'));
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, ignore };
  };

  const onTouchEndLesson = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignore || !swipeEnabled || inkOpen || highlightMode) return;
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.55) return;
    if (dx < 0 && nextLesson) navigate(`/study/${moduleSlug}/${nextLesson.id}`);
    else if (dx > 0 && prevLesson) navigate(`/study/${moduleSlug}/${prevLesson.id}`);
  };

  const slugify = (s: string, i: number) =>
    `sec-${i}-${s.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`;

  const jumpToSection = (id: string) => {
    setViewMode('read');
    setTocOpen(false);
    try {
      localStorage.setItem(readingPosStorageKey(lesson.id), id);
      setSavedSection(id);
    } catch { /* ignore */ }
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const renderBlock = (b: LessonBlock, i: number) => {
    if (b.type === 'h2') {
      const id = b.id || slugify(b.text, i);
      return (
        <h2
          id={id}
          key={i}
          onClick={() => { try { localStorage.setItem(readingPosStorageKey(lesson.id), id); setSavedSection(id); } catch { /* ignore */ } }}
          className="scroll-mt-32 group text-[22px] sm:text-[25px] font-bold tracking-tight text-indigo-900 dark:text-indigo-200 border-b pb-2 mt-9 mb-4 flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <span>{cleanDevanagariArtifacts(b.text)}</span>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); bookmarkRuleOrSection(id, cleanDevanagariArtifacts(b.text)); }}
            className="opacity-50 hover:opacity-100 transition p-1 rounded hover:bg-indigo-500/10 shrink-0"
            title="Bookmark this section to My Revision"
            aria-label={`Bookmark section ${cleanDevanagariArtifacts(b.text)}`}
          >
            <Bookmark className="w-4 h-4" />
          </button>
        </h2>
      );
    }
    if (b.type === 'h3') {
      const id = b.id || slugify(b.text, i);
      const th = getSectionTheme(b.text);
      return (
        <h3 id={id} key={i} className={`scroll-mt-32 text-[18px] sm:text-[19px] font-bold border-l-[3px] pl-3 mt-7 mb-3 flex flex-wrap items-center gap-2 ${th.bar}`}>
          <span>{cleanDevanagariArtifacts(b.text)}</span>
          {th.badge && <span className="text-[11px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full badge-theme">{th.badge}</span>}
        </h3>
      );
    }
    if (b.type === 'rule') {
      const id = b.id || `rule-${i}`;
      return (
        <section id={id} key={i} className="rule-block scroll-mt-32 space-y-2.5 textbook-prose">
          <div className="flex flex-wrap items-center gap-2.5">
            {b.number && <span className="rule-num-badge">{b.number}</span>}
            <h3 className="text-[18px] sm:text-[19px] font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
              {cleanDevanagariArtifacts(b.title)}
            </h3>
          </div>
          <div className="text-[0.98em] leading-relaxed">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mr-2">Core rule</span>
            {renderFormattedInline(cleanDevanagariArtifacts(b.coreRule))}
          </div>
          {b.examples && b.examples.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {b.examples.map((ex, ei) => {
                const cls = ex.tone === 'correct' ? 'rule-example-ok' : ex.tone === 'incorrect' ? 'rule-example-err' : 'rule-example-neutral';
                const defaultLabel = ex.tone === 'correct' ? 'Correct' : ex.tone === 'incorrect' ? 'Incorrect' : 'Example';
                return (
                  <div key={ei} className={`${cls} text-[0.95em] leading-relaxed flex flex-wrap items-baseline gap-2`}>
                    <span className="text-[11px] font-bold uppercase tracking-wider shrink-0 opacity-90">
                      {ex.tone === 'correct' ? '✓ ' : ex.tone === 'incorrect' ? '✕ ' : ''}{ex.label || defaultLabel}
                    </span>
                    <span className="min-w-0 flex-1">{renderFormattedInline(cleanDevanagariArtifacts(ex.text))}</span>
                  </div>
                );
              })}
            </div>
          )}
          {b.why && (
            <div className="pt-1 text-[0.94em] leading-relaxed text-slate-700 dark:text-slate-300">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-0.5">Why it works</div>
              <div>{renderFormattedInline(cleanDevanagariArtifacts(b.why))}</div>
            </div>
          )}
          {b.exception && (
            <div className="rule-caution text-[0.93em] leading-relaxed">
              <span className="text-[11px] font-bold uppercase tracking-wider mr-2">Caution / Exception</span>
              {renderFormattedInline(cleanDevanagariArtifacts(b.exception))}
            </div>
          )}
          {b.hindi && (
            <div className="hindi-helper text-[0.93em]">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-80 mb-0.5">हिंदी में समझें</div>
              <div>{renderFormattedInline(cleanDevanagariArtifacts(b.hindi))}</div>
            </div>
          )}
          {b.note && (
            <p className="text-[0.88em] text-muted italic leading-relaxed">{renderFormattedInline(cleanDevanagariArtifacts(b.note))}</p>
          )}
        </section>
      );
    }
    if (b.type === 'formula') {
      const id = b.id || `formula-${i}`;
      const rawText = (b as { text?: string }).text;
      // UX-11: Support compact { type: 'formula', text: '...' } blocks (used in mathematics & physics/chemistry)
      // without ever rendering "undefined divided by 1" for missing structured numerator/denominator fields.
      if (!b.numerator && rawText) {
        const items = rawText.split(/\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
        return (
          <section
            id={id}
            key={i}
            className="scroll-mt-32 my-5 rounded-xl border p-4 sm:p-5 space-y-3 textbook-prose"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[17px] sm:text-[18px] font-bold text-indigo-800 dark:text-indigo-200">
                {cleanDevanagariArtifacts(b.title || 'Key Formulas')}
              </h3>
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded badge-theme">Formula</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {items.map((item, fi) => (
                <div
                  key={fi}
                  className="rounded-lg border px-3.5 py-2.5 text-sm font-semibold leading-snug"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  {cleanDevanagariArtifacts(item)}
                </div>
              ))}
            </div>
          </section>
        );
      }
      return (
        <section
          id={id}
          key={i}
          className="scroll-mt-32 my-5 rounded-xl border p-4 sm:p-5 space-y-3 textbook-prose"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[17px] sm:text-[18px] font-bold text-indigo-800 dark:text-indigo-200">{cleanDevanagariArtifacts(b.title || 'Formula')}</h3>
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded badge-theme">Formula</span>
          </div>
          <div
            className="flex flex-wrap items-center justify-center gap-2 rounded-lg border px-4 py-3 text-base sm:text-lg font-semibold"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            aria-label={`${b.lhs || ''} ${b.numerator}${b.denominator ? ` divided by ${b.denominator}` : ''} ${b.suffix || ''}`.trim()}
          >
            {b.lhs && <span>{b.lhs}</span>}
            {b.denominator ? (
              <span className="inline-flex flex-col items-center leading-tight mx-1">
                <span className="px-2 pb-0.5 border-b-2 border-indigo-600 dark:border-indigo-400">{b.numerator}</span>
                <span className="px-2 pt-0.5">{b.denominator}</span>
              </span>
            ) : (
              <span>{b.numerator}</span>
            )}
            {b.suffix && <span>{b.suffix}</span>}
          </div>
          {b.variables && b.variables.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              {b.variables.map((v, vi) => (
                <span key={vi}><strong className="text-slate-900 dark:text-white">{v.symbol}</strong> = {v.meaning}</span>
              ))}
            </div>
          )}
          {b.whenToUse && (
            <p className="text-xs leading-relaxed text-muted"><strong>When to use:</strong> {b.whenToUse}</p>
          )}
          {b.steps && b.steps.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {b.steps.map((st, si) => (
                <div key={si} className="rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-subtle)' }}>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">{st.label}</div>
                  <div className="font-mono text-[13px] sm:text-sm mt-0.5">{st.expr}</div>
                </div>
              ))}
            </div>
          )}
          {b.finalAnswer && (
            <div className="rule-example-ok text-sm font-bold">
              Final Answer — {b.finalAnswer}
            </div>
          )}
          {b.caution && (
            <div className="rule-caution text-xs leading-relaxed">
              <strong>Common Mistake:</strong> {renderFormattedInline(b.caution)}
            </div>
          )}
          {b.hindi && (
            <div className="hindi-helper text-xs">{renderFormattedInline(cleanDevanagariArtifacts(b.hindi))}</div>
          )}
        </section>
      );
    }
    if (b.type === 'hindi') {
      return (
        <div key={i} className="hindi-helper my-4 textbook-prose">
          <div className="text-[11px] font-bold uppercase tracking-wider opacity-80 mb-1 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> हिंदी में समझें (Hindi Explanation)
          </div>
          <div>{renderFormattedInline(cleanDevanagariArtifacts(b.text))}</div>
        </div>
      );
    }
    if (b.type === 'list' || (b as unknown as { type: string }).type === 'bullets') {
      const items = Array.isArray((b as { items?: string[] }).items) ? (b as { items: string[] }).items : [];
      const hasLegacyRules = items.some((it) => Boolean(parseLegacyRuleItem(it)));
      if (hasLegacyRules) {
        return (
          <div key={i} className="my-3 textbook-prose">
            {items.map((it, j) => {
              const parsed = parseLegacyRuleItem(it);
              if (parsed) {
                return (
                  <div key={j} className="rule-block space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rule-num-badge">{parsed.number}</span>
                      <h4 className="text-[17px] font-bold text-slate-900 dark:text-white leading-snug">{parsed.title}</h4>
                    </div>
                    <p className="leading-relaxed text-[0.97em]">{renderFormattedInline(cleanDevanagariArtifacts(parsed.body))}</p>
                  </div>
                );
              }
              return <p key={j} className="py-1.5 leading-relaxed">&bull; {renderRichText(it)}</p>;
            })}
          </div>
        );
      }
      return (
        <ul key={i} className="list-disc pl-6 my-3 space-y-2 textbook-prose">
          {items.map((it, j) => <li key={j} className="leading-relaxed">{renderRichText(it)}</li>)}
        </ul>
      );
    }
    if (b.type === 'table') {
      return (
        <div key={i} className="overflow-x-auto my-4 rounded-xl border shadow-sm" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                {b.headers.map((h, hi) => (
                  <th key={hi} className="text-left px-3.5 py-2.5 font-semibold border-r border-white/10 last:border-r-0">
                    {cleanDevanagariArtifacts(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, ri) => (
                <tr key={ri} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={`px-3.5 py-2.5 border-t align-top ${ci === 0 ? 'font-bold text-indigo-800 dark:text-indigo-200' : ''} ${/[\u0900-\u097F]/.test(cell) ? 'hindi' : ''}`}
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {renderRichText(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    const callout = classifyAcademicCallout(b.text);
    if (callout?.kind === 'answer-key') {
      const open = revealedKeys.has(i);
      return (
        <div key={i} className="acad-box acad-rev space-y-1.5">
          <button
            type="button"
            onClick={() => setRevealedKeys((prev) => {
              const next = new Set(prev);
              if (next.has(i)) next.delete(i); else next.add(i);
              return next;
            })}
            className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider"
          >
            <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> {open ? 'Hide Answers & Explanations' : 'Reveal Answers & Explanations'}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          {open && <div className="pt-1 leading-relaxed">{renderRichText(b.text)}</div>}
        </div>
      );
    }
    if (callout) {
      return (
        <div key={i} className={callout.cls}>
          <div className="text-[11px] font-bold uppercase tracking-wider opacity-90 mb-1 flex items-center gap-1.5">
            <KindIcon kind={callout.kind} /> {callout.label}
          </div>
          <div className="leading-relaxed">{renderRichText(b.text)}</div>
        </div>
      );
    }
    if (typeof (b as { text?: string }).text !== 'string') {
      return null;
    }
    return <p key={i} className="my-3 leading-relaxed textbook-prose">{renderRichText(b.text)}</p>;
  };

  return (
    <div className={`grid grid-cols-1 gap-5 ${showSidebar ? 'lg:grid-cols-12' : 'lg:grid-cols-1'}`}>
      {/* Collapsible Chapter Index */}
      {showSidebar && (
        <aside className="card p-3.5 lg:col-span-3 lg:sticky lg:top-16 self-start max-h-[82vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 mb-2 px-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 truncate">{mod.title}</div>
            <button onClick={toggleIndex} className="btn-ghost py-0.5 px-2 text-[11px] flex items-center gap-1" title="Hide chapter index">
              <PanelLeftClose className="w-3.5 h-3.5" /> Hide
            </button>
          </div>
          <div className="space-y-1">
            {lessons.map((l, idx) => (
              <button
                key={l.id}
                onClick={() => navigate(`/study/${moduleSlug}/${l.id}`)}
                className={`w-full text-left flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                  idx === activeIdx
                    ? 'bg-indigo-700 text-white shadow-sm'
                    : 'hover:bg-indigo-500/10'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${doneIds.has(l.id) ? 'text-emerald-400' : idx === activeIdx ? 'text-white/60' : 'text-slate-300'}`} />
                <span className="leading-snug">{l.title}</span>
              </button>
            ))}
          </div>
        </aside>
      )}

      {/* Main Digital Textbook Reader */}
      <article
        onTouchStart={onTouchStartLesson}
        onTouchEnd={onTouchEndLesson}
        className={`card ${showSidebar ? 'lg:col-span-9' : 'max-w-5xl mx-auto w-full'}`}
      >
        {/* Sticky Compact Reading Toolbar — rounded-t-xl cleanly without overflow-hidden breaking sticky */}
        <div
          className="sticky top-14 z-20 rounded-t-xl px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 backdrop-blur"
          style={{ backgroundColor: 'var(--header-bg)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {!showSidebar && !focusMode && (
              <button onClick={toggleIndex} className="btn-ghost py-1 px-2 text-xs shrink-0" title="Show chapter index">
                <PanelLeftOpen className="w-3.5 h-3.5" /> Show Chapters
              </button>
            )}
            <span className="text-xs font-bold truncate max-w-[200px] sm:max-w-xs">{lesson.title}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {revisionCards.length > 0 && (
              <div className="inline-flex rounded-lg border p-0.5 mr-1" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }} role="tablist" aria-label="Reading mode">
                <button
                  onClick={() => setViewMode('read')}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition ${viewMode === 'read' ? 'bg-indigo-600 text-white shadow-sm' : 'text-muted'}`}
                >
                  Read
                </button>
                <button
                  onClick={() => setViewMode('revision')}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition ${viewMode === 'revision' ? 'bg-teal-700 text-white shadow-sm' : 'text-muted'}`}
                >
                  Quick Revision
                </button>
              </div>
            )}
            {headings.length > 1 && (
              <div className="relative">
                <button onClick={() => setTocOpen((v) => !v)} className="btn-ghost py-1 px-2 text-xs" title="Jump to section">
                  On this page <ChevronDown className="w-3 h-3" />
                </button>
                {tocOpen && (
                  <div className="absolute right-0 mt-1 w-64 max-h-72 overflow-y-auto card p-2 z-30 shadow-lg space-y-0.5">
                    {headings.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => jumpToSection(h.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-indigo-500/10 transition ${h.level === 3 ? 'pl-5 text-muted' : 'font-semibold'}`}
                      >
                        {h.text}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button onClick={() => setSearchOpen((v) => !v)} className={`py-1 px-2 text-xs ${searchOpen ? 'btn-teal' : 'btn-ghost'}`} title="Search inside chapter">
              <Search className="w-3.5 h-3.5" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                className={`py-1 px-2.5 text-xs ${toolsOpen || highlightMode || inkOpen || noteOpen ? 'btn-teal' : 'btn-ghost'}`}
                title="Reading & annotation tools"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Tools</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {toolsOpen && (
                <div className="absolute right-0 mt-1.5 w-52 card p-2 z-30 shadow-xl space-y-1 text-xs">
                  <div className="flex items-center justify-between px-2 py-1 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-muted font-semibold">Text Size</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => setFontSize((f) => Math.max(14, f - 1))} className="btn-ghost py-0.5 px-2 text-xs">A−</button>
                      <button onClick={() => setFontSize((f) => Math.min(22, f + 1))} className="btn-ghost py-0.5 px-2 text-xs">A+</button>
                    </div>
                  </div>
                  <button
                    onClick={() => { setHighlightMode((v) => !v); setToolsOpen(false); }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-500/10 ${highlightMode ? 'font-bold text-teal-700 dark:text-teal-300' : ''}`}
                  >
                    <Highlighter className="w-3.5 h-3.5" /> {highlightMode ? 'Stop Highlighting' : 'Highlight Text'}
                  </button>
                  <button
                    onClick={() => { setInkOpen((v) => !v); setToolsOpen(false); }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-500/10 ${inkOpen ? 'font-bold text-teal-700 dark:text-teal-300' : ''}`}
                  >
                    <PenTool className="w-3.5 h-3.5" /> {inkOpen ? 'Close Drawing Pen' : 'Study Ink / Draw'}
                  </button>
                  <button
                    onClick={() => { toggleBookmark(); setToolsOpen(false); }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-500/10 ${bookmarked ? 'text-amber-600 font-bold' : ''}`}
                  >
                    <Bookmark className="w-3.5 h-3.5" /> {bookmarked ? 'Bookmarked' : 'Bookmark Chapter'}
                  </button>
                  <button
                    onClick={() => { setNoteOpen((v) => !v); setToolsOpen(false); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-500/10"
                  >
                    <StickyNote className="w-3.5 h-3.5" /> Personal Note
                  </button>
                  <button
                    onClick={() => { setFocusMode((v) => !v); setToolsOpen(false); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-500/10"
                  >
                    {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    {focusMode ? 'Exit Focus Mode' : 'Focus Mode'}
                  </button>
                  <button
                    onClick={() => { setReportOpen((v) => !v); setToolsOpen(false); }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-500/10 text-rose-600 dark:text-rose-400"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report Issue
                  </button>
                </div>
              )}
            </div>
            <button onClick={toggleDone} className={isDone ? 'btn-teal py-1 px-2.5 text-xs' : 'btn-primary py-1 px-2.5 text-xs'} title="Mark chapter complete">
              <CheckCircle2 className="w-3.5 h-3.5" /> <span className="hidden md:inline">{isDone ? 'Completed' : 'Mark Complete'}</span>
            </button>
            <button onClick={() => downloadLessonPdf(mod.title, lesson)} className="btn-ghost py-1 px-2.5 text-xs" title="Download chapter as PDF">
              <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">PDF</span>
            </button>
            <button
              onClick={() => {
                setSwipeEnabled((v) => {
                  const n = !v;
                  localStorage.setItem('tre_swipe_nav', n ? '1' : '0');
                  return n;
                });
              }}
              className={`lg:hidden py-1 px-2 text-[11px] font-semibold rounded border ${swipeEnabled ? 'badge-theme' : 'btn-ghost'}`}
              title="Toggle touch swipe left/right chapter navigation"
            >
              Swipe {swipeEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="p-5 pt-6 lg:p-8 lg:pt-7">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b pb-4 mb-5 scroll-mt-36" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted mb-1">
                <span className="badge-theme px-2 py-0.5 rounded-full font-bold text-[11px] uppercase">{mod.title}</span>
                <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> ~{lesson.readingMinutes} min read</span>
                <span>&middot;</span>
                <span>Levels: {lesson.levels.join(', ')}</span>
              </div>
              <h1 className="text-[24px] sm:text-[32px] font-bold tracking-tight leading-tight break-words">{lesson.title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pt-1">
              {savedSection && viewMode === 'read' && (
                <button onClick={() => jumpToSection(savedSection)} className="btn-ghost py-1.5 px-3 text-xs">
                  Continue reading
                </button>
              )}
              {lesson.practiceFilter?.section ? (
                relatedMcqCount === 0 ? (
                  <button type="button" disabled className="btn-ghost py-1.5 px-3.5 text-xs whitespace-nowrap opacity-60 cursor-not-allowed" title="No matching MCQs available for this lesson yet">
                    <Sparkles className="w-4 h-4 shrink-0" /> Practise Related MCQs (0)
                  </button>
                ) : (
                  <Link to={topicPracticeUrl} className="btn-teal py-1.5 px-3.5 text-xs whitespace-nowrap">
                    <Sparkles className="w-4 h-4 shrink-0" /> Practise Related MCQs{relatedMcqCount !== null ? ` (${relatedMcqCount})` : ''}
                  </Link>
                )
              ) : null}
            </div>
          </div>

          {noteOpen && (
            <div className="acad-box acad-warn mb-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Personal Chapter Note</span>
                <button onClick={() => setNoteOpen(false)} className="p-0.5"><X className="w-3.5 h-3.5" /></button>
              </div>
              <textarea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Write your revision note for this chapter..." className="w-full rounded border p-2 text-sm" />
              <div className="flex justify-end gap-2">
                <button onClick={saveNote} className="btn-teal py-1 px-3 text-xs">Save Note</button>
              </div>
            </div>
          )}

          {inkOpen && (
            <div className="mb-5 rounded-lg border border-indigo-400/50 p-3 space-y-2" style={{ backgroundColor: 'var(--elevated)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold mr-1">Study Ink:</span>
                  {(['pen', 'highlighter', 'eraser'] as const).map((t) => (
                    <button key={t} onClick={() => setInkTool(t)} className={`py-1 px-2.5 rounded text-xs capitalize ${inkTool === t ? 'btn-primary' : 'btn-ghost'}`}>{t}</button>
                  ))}
                  <button onClick={() => { if (!inkStrokes.length) return; setInkRedo((r) => [...r, inkStrokes[inkStrokes.length - 1]]); persistInk(inkStrokes.slice(0, -1)); }} className="btn-ghost p-1" title="Undo"><Undo2 className="w-3.5 h-3.5" /></button>
                  <button onClick={() => { if (!inkRedo.length) return; const pop = inkRedo[inkRedo.length - 1]; setInkRedo((r) => r.slice(0, -1)); persistInk([...inkStrokes, pop]); }} className="btn-ghost p-1" title="Redo"><Redo2 className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setShowInk((v) => !v)} className="btn-ghost py-1 px-2 text-xs">{showInk ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}</button>
                  <button onClick={() => persistInk([])} className="btn-ghost py-1 px-2 text-xs text-rose-600" title="Clear Ink"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <button onClick={() => setInkOpen(false)} className="btn-ghost py-0.5 px-2 text-xs">Done</button>
              </div>
              <p className="text-[11px] text-muted">Write directly over the textbook below with finger, stylus, or mouse ({inkStrokes.length} strokes).</p>
            </div>
          )}

          {searchOpen && (
            <div className="mb-4 rounded-xl border p-2.5 flex flex-wrap items-center gap-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}>
              <Search className="w-4 h-4 text-muted shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find inside this chapter..."
                className="flex-1 min-w-[160px] rounded border px-2.5 py-1 text-xs"
              />
              <span className="text-[11px] font-semibold text-muted tabular-nums">
                {searchMatches.length ? `${searchCursor + 1} / ${searchMatches.length}` : searchQuery.trim().length >= 2 ? '0 matches' : ''}
              </span>
              <button onClick={() => jumpToSearchMatch(-1)} disabled={!searchMatches.length} className="btn-ghost py-1 px-2 text-xs">Prev</button>
              <button onClick={() => jumpToSearchMatch(1)} disabled={!searchMatches.length} className="btn-ghost py-1 px-2 text-xs">Next</button>
              <button onClick={() => { setSearchOpen(false); setSearchQuery(''); }} className="btn-ghost p-1" aria-label="Close search"><X className="w-3.5 h-3.5" /></button>
            </div>
          )}

          {reportOpen && (
            <div className="acad-box acad-warn mb-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Report Fact Error / Broken Link — {lesson.title}</span>
                <button onClick={() => setReportOpen(false)} className="p-0.5"><X className="w-3.5 h-3.5" /></button>
              </div>
              <textarea
                rows={2}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                placeholder="Describe the error, missing detail, or broken link..."
                className="w-full rounded border p-2 text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-muted">Saved locally on this device (not synced to administrator yet): {moduleSlug} / {lesson.id}{savedSection ? ` #${savedSection}` : ''}</span>
                <button onClick={submitLessonReport} className="btn-primary py-1 px-3 text-xs">
                  {reportSaved ? 'Saved locally!' : 'Save Local Report'}
                </button>
              </div>
            </div>
          )}

          {viewMode === 'revision' && revisionCards.length > 0 && (
            <section aria-label="Quick Revision" className="mb-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                <h2 className="text-lg font-bold text-teal-800 dark:text-teal-300">Quick Revision — {revisionCards.length} Key Items</h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => downloadLessonRevisionPdf(mod.title, lesson.title, revisionCards)}
                    className="btn-teal py-1 px-2.5 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Revision PDF
                  </button>
                  <button onClick={() => setViewMode('read')} className="btn-ghost py-1 px-2.5 text-xs">Back to Full Read</button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {revisionCards.map((rc, ri) => (
                  <div
                    key={ri}
                    className={`rounded-lg border p-3.5 ${rc.kind === 'hindi' ? 'hindi-helper border-transparent' : ''}`}
                    style={rc.kind === 'hindi' ? undefined : { borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => jumpToSection(rc.targetId)} className="text-left flex-1 min-w-0">
                        <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1">{rc.title}</div>
                        <div className="text-sm leading-relaxed">{renderFormattedInline(cleanDevanagariArtifacts(rc.body))}</div>
                        <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 mt-1.5">Jump to full explanation &rarr;</div>
                      </button>
                      <button
                        onClick={() => bookmarkRuleOrSection(rc.targetId, rc.title)}
                        className="btn-ghost p-1 shrink-0"
                        title="Save to My Revision bookmarks"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div ref={inkContainerRef} className={`relative ${viewMode === 'revision' ? 'hidden' : ''}`} style={{ fontSize: `${fontSize}px` }}>
            {displayBlocks.map((b, i) => {
              const hl = annotations.some((a) => a.blockIndex === i && a.kind === 'highlight');
              const isMatch = searchMatches.includes(i);
              const isActiveMatch = searchMatches[searchCursor] === i;
              return (
                <div
                  key={i}
                  data-block-idx={i}
                  onClick={() => toggleBlockHighlight(i)}
                  className={`${highlightMode ? 'cursor-pointer hover:ring-1 hover:ring-amber-400 rounded px-1' : ''} ${hl ? 'bg-amber-200/60 dark:bg-amber-500/25 rounded px-1.5 py-0.5 -mx-1' : ''} ${isActiveMatch ? 'ring-2 ring-indigo-500 bg-indigo-500/10 rounded px-1.5 py-0.5' : isMatch ? 'bg-amber-200/40 dark:bg-amber-500/15 rounded px-1' : ''}`}
                >
                  {renderBlock(b, i)}
                </div>
              );
            })}
            <canvas
              ref={inkCanvasRef}
              onPointerDown={onInkDown}
              onPointerMove={onInkMove}
              onPointerUp={onInkUp}
              onPointerCancel={onInkUp}
              className={`absolute inset-0 w-full h-full ${inkOpen ? 'pointer-events-auto cursor-crosshair touch-none' : 'pointer-events-none'}`}
            />
          </div>

          <div className="mt-8 pt-4 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
            {prevLesson ? (
              <Link to={`/study/${moduleSlug}/${prevLesson.id}`} className="btn-ghost text-xs"><ChevronLeft className="w-4 h-4" /> Previous</Link>
            ) : <span />}
            {lesson.practiceFilter?.section ? (
              relatedMcqCount === 0 ? (
                <button type="button" disabled className="btn-ghost text-xs opacity-60 cursor-not-allowed">
                  <Sparkles className="w-3.5 h-3.5" /> Practise Related MCQs (0)
                </button>
              ) : (
                <Link to={topicPracticeUrl} className="btn-teal text-xs">
                  <Sparkles className="w-3.5 h-3.5" /> Practise Related MCQs{relatedMcqCount !== null ? ` (${relatedMcqCount})` : ''}
                </Link>
              )
            ) : <span />}
            {nextLesson ? (
              <Link to={`/study/${moduleSlug}/${nextLesson.id}`} className="btn-primary text-xs">Next <ChevronRight className="w-4 h-4" /></Link>
            ) : <span />}
          </div>

          {lesson.externalReferences && lesson.externalReferences.length > 0 && (
            <div className="mt-8 pt-5 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Verified Topic-Specific External References
                </h2>
                <span className="text-[11px] text-muted">Curated direct study guides — opens in a new tab</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lesson.externalReferences.map((ref) => (
                  <div
                    key={ref.url}
                    className="rounded-xl border p-3.5 space-y-1.5"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-bold text-indigo-700 dark:text-indigo-300 hover:underline inline-flex items-start gap-1.5"
                      >
                        <span>{ref.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      </a>
                      <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${ref.status === 'Verified' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                        {ref.status}
                      </span>
                    </div>
                    <div className="text-xs text-muted">
                      <b>{ref.publisher}</b> &middot; {ref.resourceType} &middot; {ref.language} &middot; {ref.freeAccess ? 'Free Access' : 'Paid'}
                    </div>
                    {ref.note && <p className="text-xs leading-relaxed text-muted">{ref.note}</p>}
                    <div className="text-[11px] text-muted">Last verified: {ref.lastVerified}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {refs.length > 0 && (
            <div className="mt-8 pt-5 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Official Textbook &amp; Original Literature References
                </h2>
                <Link to="/references" className="text-xs font-semibold text-teal-700 hover:underline">View All</Link>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {refs.slice(0, 3).map((ref) => <TextbookReferenceCard key={ref.id} reference={ref} />)}
              </div>
            </div>
          )}
          {/* Related Topics & Quick Navigation */}
          <div className="mt-8 pt-5 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">Related Topics &amp; Next Steps</h2>
            <div className="flex flex-wrap gap-2">
              {prevLesson && (
                <Link to={`/study/${moduleSlug}/${prevLesson.id}`} className="btn-ghost py-1.5 px-3 text-xs">
                  &larr; {prevLesson.title}
                </Link>
              )}
              {nextLesson && (
                <Link to={`/study/${moduleSlug}/${nextLesson.id}`} className="btn-ghost py-1.5 px-3 text-xs">
                  {nextLesson.title} &rarr;
                </Link>
              )}
              <Link to={topicPracticeUrl} className="btn-teal py-1.5 px-3 text-xs">
                <Sparkles className="w-3.5 h-3.5" /> Topic-Wise Practice
              </Link>
              <Link to="/syllabus" className="btn-ghost py-1.5 px-3 text-xs">Complete Syllabus</Link>
              <Link to="/textbooks" className="btn-ghost py-1.5 px-3 text-xs">Textbook Library</Link>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
