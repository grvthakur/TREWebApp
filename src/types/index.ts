export type TeachingLevel = '6-8' | '9-10' | '11-12' | 'all';
export type ThemeMode = 'light' | 'dark' | 'sepia' | 'system';
export type UserRole = 'student' | 'admin';
export type ContentStatus = 'draft' | 'validated' | 'published' | 'archived';
export type SyncState = 'local-only' | 'offline' | 'syncing' | 'synced' | 'error';
export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export type QuestionVerificationStatus = 'structural' | 'needs-review' | 'academic-verified';

export interface Question {
  id: string;
  section: string;
  sectionLabel: string;
  subtopic: string;
  levels: string[];
  difficulty: string;
  stem: string;
  options: Record<OptionKey, string>;
  answer: OptionKey | string;
  explanation: string;
  mockNo?: number;
  part?: 'Part-I' | 'Part-II' | 'Part-III';
  partLabel?: string;
  subject?: string;
  topic?: string;
  chapterId?: string;
  chapterTitle?: string;
  classLabel?: string;
  sourceRef?: string;
  sourceUrl?: string;
  passageId?: string;
  passageTitle?: string;
  passage?: string;
  solutionSteps?: string[];
  verificationStatus?: QuestionVerificationStatus;
  academicReviewNote?: string;
  lastVerified?: string;
}

export interface QuestionSectionMeta {
  slug: string;
  label: string;
  count: number;
  levels: string[];
  topics: string[];
  sizeKB: number;
}

export interface PYQItem {
  id: string;
  cycle: string;
  year: number;
  examDate: string;
  level: string;
  levelCode: string;
  part: string;
  qno: string;
  stem: string;
  options: Record<OptionKey, string>;
  answer: string;
  topic: string;
  source: string;
  keyStatus: string;
  verification: string;
  section?: string;
  subtopic?: string;
  chapter?: string;
  officialPaperId?: string;
  marks?: number;
  explanation?: string;
  relatedLessonRoute?: string;
  relatedPracticeSection?: string;
  isPlaceholder?: boolean;
}

export interface PYQMissingRegisterEntry {
  cycle: string;
  level: string;
  status: string;
  note: string;
}

export interface PYQDatasetNotes {
  availableCount: number;
  recoverableNote: string;
  cyclesCovered: string[];
}

export interface PYQDataset {
  total: number;
  items: PYQItem[];
  missingRegister: PYQMissingRegisterEntry[];
  datasetNotes?: PYQDatasetNotes;
}

export interface VocabItem {
  id: string;
  word: string;
  category: string;
  meaning: string;
  hindi: string;
  synonyms: string;
  antonyms: string;
  synAntRaw: string;
  example: string;
  letter: string;
  ipaUs?: string;
  priorityTier?: number;
  revisionDay?: number;
  partOfSpeech?: string;
  pyqIds?: string[];
}

export interface LessonRuleExample {
  label?: string;
  text: string;
  tone?: 'correct' | 'incorrect' | 'neutral';
}

export type LessonBlock =
  | { type: 'h2'; text: string; id?: string }
  | { type: 'h3'; text: string; id?: string }
  | { type: 'p'; text: string; id?: string }
  | { type: 'hindi'; text: string; id?: string }
  | { type: 'list'; items: string[]; id?: string }
  | { type: 'table'; headers: string[]; rows: string[][]; id?: string }
  | {
      type: 'rule';
      id?: string;
      number?: string;
      title: string;
      coreRule: string;
      examples?: LessonRuleExample[];
      why?: string;
      exception?: string;
      hindi?: string;
      note?: string;
    }
  | {
      type: 'formula';
      id?: string;
      title: string;
      lhs?: string;
      numerator: string;
      denominator?: string;
      suffix?: string;
      variables?: Array<{ symbol: string; meaning: string }>;
      whenToUse?: string;
      steps?: Array<{ label: string; expr: string }>;
      finalAnswer?: string;
      caution?: string;
      hindi?: string;
    };

export interface LessonExternalReference {
  title: string;
  publisher: string;
  url: string;
  resourceType: string;
  language: string;
  freeAccess: boolean;
  lastVerified: string;
  status: 'Verified' | 'Unverified';
  note?: string;
}

export interface Lesson {
  id: string;
  title: string;
  module: string;
  levels: string[];
  readingMinutes: number;
  blocks: LessonBlock[];
  subject?: string;
  topic?: string;
  chapterNumber?: number;
  learnMasterRevise?: boolean;
  sourceRefs?: string[];
  sourceUrls?: string[];
  externalReferences?: LessonExternalReference[];
  practiceFilter?: {
    section: string;
    topic?: string;
    topics?: string[];
    subtopic?: string;
    subtopicPrefixes?: string[];
    chapterId?: string;
    levels?: string[];
  };
  pyqTopics?: string[];
  lastVerified?: string;
}

export interface LessonModuleData {
  module: string;
  title: string;
  levels: string[];
  lessons: Lesson[];
}

export interface MockMeta {
  id: string;
  level: string;
  levelLabel: string;
  number: number;
  title: string;
  totalQuestions: number;
  durationMinutes: number;
  maxMarks: number;
}

export interface MockData {
  id: string;
  level: string;
  levelLabel: string;
  number: number;
  title: string;
  durationMinutes: number;
  totalQuestions: number;
  maxMarks: number;
  meritMarks: number;
  qualifyingPass: number;
  negativeMark: number;
  questions: Question[];
}

export interface StudyTask {
  id: string;
  title: string;
  category: string;
  hours: number;
  route: string;
}

export interface StudyDay {
  day: number;
  week: number;
  phase: string;
  track: string;
  plannedHours: number;
  vocabTarget: number;
  mcqTarget: number;
  quizId: string;
  tasks: StudyTask[];
}

export interface SyllabusItem {
  id: string;
  subject: string;
  topic: string;
  levels: string[];
  status: string;
  priority: string;
  lessonRoute: string;
  practiceSlug: string;
}

export interface SearchEntry {
  t: 'lesson' | 'vocab' | 'pyq';
  id: string;
  m?: string;
  title: string;
  sub: string;
  route: string;
}

export interface UserProfile {
  id: string;
  name: string;
  levels: TeachingLevel;
  startDate: string;
  dailyHours: number;
  readingLang: 'en' | 'en-hi';
  examDate: string | null;
  theme: ThemeMode;
  fontSize: number;
  onboarded: boolean;
}

export interface AttemptRecord {
  id?: number;
  questionId: string;
  section: string;
  subtopic: string;
  selected: OptionKey | null;
  correct: string;
  isCorrect: boolean;
  timestamp: number;
  source: 'practice' | 'pyq' | 'quiz' | 'mock';
}

export interface MockAttempt {
  id?: number;
  mockId: string;
  mockTitle: string;
  level: string;
  submittedAt: number;
  timeTakenSeconds: number;
  responses: Record<number, OptionKey>;
  reviewMarks: number[];
  score: MockScoreBreakdown;
}

export interface MockScoreBreakdown {
  totalQuestions: number;
  qualifyingCorrect: number;
  qualifyingTotal: number;
  qualifyingPassed: boolean;
  meritCorrect: number;
  meritIncorrect: number;
  meritOptionE: number;
  meritBlank: number;
  negativeDeducted: number;
  meritScore: number;
  meritMax: number;
  accuracyPercent: number;
  attemptPercent: number;
  sectionWise: Record<string, { correct: number; wrong: number; optionE: number; blank: number; total: number }>;
}

export type VocabState = 'new' | 'learning' | 'difficult' | 'familiar' | 'mastered';

export interface VocabProgress {
  vocabId: string;
  state: VocabState;
  intervalDays: number;
  ease: number;
  reps: number;
  nextReview: number;
  favourite: boolean;
}
