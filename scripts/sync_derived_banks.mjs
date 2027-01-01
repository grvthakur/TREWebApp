#!/usr/bin/env node
/**
 * sync_derived_banks.mjs
 *
 * Synchronizes derived datasets from canonical sources under public/data/:
 *   1. Updates embedded Question objects inside public/data/mocks/mock-*.json
 *      and public/data/quizzes.json by matching `id` (preserving mockNo, part,
 *      partLabel, mockId, questionIds, and id).
 *   2. Rebuilds public/data/questions/index.json with exact totals, per-section
 *      counts, levels, UNTRUNCATED sorted topics, and sizeKB.
 *   3. Rebuilds public/data/lessons/index.json preserving canonical module order.
 *   4. Rebuilds public/data/search-index.json preserving lesson, vocab, and pyq entries.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');

const PRIMARY_SECTION_LABELS = {
  comprehension: 'Reading Comprehension',
  'current-affairs': 'Current Affairs',
  'general-studies': 'General Studies',
  grammar: 'English Grammar',
  'literary-terms': 'Literary Terms & Devices',
  literature: 'English Literature',
  mathematics: 'Mathematics & Quantitative Aptitude',
  'pg-advanced': 'Criticism, Theory & Linguistics',
  qualifying: 'Qualifying Language',
  'textbooks-1112': 'NCERT & SCERT (Classes 11–12)',
  'textbooks-68': 'NCERT & SCERT (Classes 6–8)',
  'textbooks-910': 'NCERT & SCERT (Classes 9–10)',
  'textbooks-shared': 'School Literature (Shared)',
  vocabulary: 'Vocabulary & Usage',
};

const LEVEL_ORDER = ['6-8', '9-10', '11-12'];

const SYNC_REQUIRED_FIELDS = [
  'section',
  'sectionLabel',
  'subtopic',
  'levels',
  'difficulty',
  'stem',
  'options',
  'answer',
  'explanation',
];

const SYNC_OPTIONAL_FIELDS = [
  'subject',
  'topic',
  'chapterId',
  'chapterTitle',
  'passage',
  'passageTitle',
  'passageId',
  'mathCategory',
  'sourceRef',
  'solutionSteps',
  'verificationStatus',
  'academicReviewNote',
  'lastVerified',
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeMinifiedJson(filePath, data) {
  const next = JSON.stringify(data);
  const prev = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
  if (prev === next) return false;
  fs.writeFileSync(filePath, next, 'utf8');
  return true;
}

function mergeEmbeddedQuestion(embedded, canonical) {
  const updated = { id: embedded.id };

  for (const key of SYNC_REQUIRED_FIELDS) {
    updated[key] = canonical[key] !== undefined ? structuredClone(canonical[key]) : embedded[key];
  }

  for (const key of SYNC_OPTIONAL_FIELDS) {
    if (canonical[key] !== undefined) {
      updated[key] = structuredClone(canonical[key]);
    } else if (
      (key === 'passage' || key === 'passageTitle' || key === 'passageId') &&
      embedded[key] !== undefined
    ) {
      updated[key] = structuredClone(embedded[key]);
    }
  }

  // Preserve mock-specific metadata fields
  if (embedded.mockNo !== undefined) updated.mockNo = embedded.mockNo;
  if (embedded.part !== undefined) updated.part = embedded.part;
  if (embedded.partLabel !== undefined) updated.partLabel = embedded.partLabel;
  if (embedded.mockId !== undefined) updated.mockId = embedded.mockId;

  return updated;
}

function sortLevels(levelSet) {
  const known = LEVEL_ORDER.filter((lvl) => levelSet.has(lvl));
  const extra = [...levelSet].filter((lvl) => !LEVEL_ORDER.includes(lvl)).sort();
  return [...known, ...extra];
}

export function runSync({ dryRun = false } = {}) {
  const questionsDir = path.join(DATA_DIR, 'questions');
  const lessonsDir = path.join(DATA_DIR, 'lessons');
  const mocksDir = path.join(DATA_DIR, 'mocks');

  // 1. Load all canonical question files
  const qFiles = fs
    .readdirSync(questionsDir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();

  const canonicalById = new Map();
  const questionSections = [];
  let totalQuestions = 0;

  for (const fname of qFiles) {
    const slug = fname.replace(/\.json$/, '');
    const fp = path.join(questionsDir, fname);
    const items = readJson(fp);
    if (!Array.isArray(items)) {
      throw new Error(`Expected array in public/data/questions/${fname}`);
    }

    const levelSet = new Set();
    const topicSet = new Set();

    for (const q of items) {
      if (!q.id) throw new Error(`Question missing id in ${fname}`);
      if (canonicalById.has(q.id)) {
        throw new Error(`Duplicate canonical question id "${q.id}" in ${fname}`);
      }
      canonicalById.set(q.id, q);
      for (const lvl of q.levels || []) levelSet.add(lvl);
      const topicVal = String(q.topic || q.subtopic || '').trim();
      if (topicVal) topicSet.add(topicVal);
    }

    const sizeKB = Number((fs.statSync(fp).size / 1024).toFixed(1));
    const label = PRIMARY_SECTION_LABELS[slug] || items[0]?.sectionLabel || slug;

    questionSections.push({
      slug,
      label,
      count: items.length,
      levels: sortLevels(levelSet),
      topics: [...topicSet].sort((a, b) => a.localeCompare(b)),
      sizeKB,
    });
    totalQuestions += items.length;
  }

  // 2. Sync embedded questions in mocks/mock-*.json
  const mockFiles = fs
    .readdirSync(mocksDir)
    .filter((f) => /^mock-.*\.json$/.test(f))
    .sort();

  let mocksUpdatedFiles = 0;
  let mockQuestionsRefreshed = 0;
  const missingInMocks = [];

  for (const fname of mockFiles) {
    const fp = path.join(mocksDir, fname);
    const mockObj = readJson(fp);
    let fileChanged = false;

    const nextQuestions = (mockObj.questions || []).map((mq) => {
      const canonical = canonicalById.get(mq.id);
      if (!canonical) {
        missingInMocks.push({ file: fname, id: mq.id });
        return mq;
      }
      const merged = mergeEmbeddedQuestion(mq, canonical);
      if (JSON.stringify(merged) !== JSON.stringify(mq)) {
        fileChanged = true;
        mockQuestionsRefreshed++;
      }
      return merged;
    });

    if (fileChanged) {
      mockObj.questions = nextQuestions;
      if (!dryRun) writeMinifiedJson(fp, mockObj);
      mocksUpdatedFiles++;
    }
  }

  // 3. Sync embedded questions in quizzes.json
  const quizzesPath = path.join(DATA_DIR, 'quizzes.json');
  const quizzesObj = readJson(quizzesPath);
  let quizzesChanged = false;
  let quizQuestionsRefreshed = 0;
  const missingInQuizzes = [];

  for (const groupKey of ['dailyQuizzes', 'weeklyTests']) {
    const group = quizzesObj[groupKey] || [];
    for (const qz of group) {
      qz.questions = (qz.questions || []).map((qq) => {
        const canonical = canonicalById.get(qq.id);
        if (!canonical) {
          missingInQuizzes.push({ quiz: qz.id, id: qq.id });
          return qq;
        }
        const merged = mergeEmbeddedQuestion(qq, canonical);
        if (JSON.stringify(merged) !== JSON.stringify(qq)) {
          quizzesChanged = true;
          quizQuestionsRefreshed++;
        }
        return merged;
      });
    }
  }

  if (quizzesChanged && !dryRun) {
    writeMinifiedJson(quizzesPath, quizzesObj);
  }

  // 4. Rebuild questions/index.json (untruncated topics)
  const qIndexPath = path.join(questionsDir, 'index.json');
  const qIndexPayload = { total: totalQuestions, sections: questionSections };
  const qIndexChanged = dryRun
    ? JSON.stringify(qIndexPayload) !== (fs.existsSync(qIndexPath) ? fs.readFileSync(qIndexPath, 'utf8') : '')
    : writeMinifiedJson(qIndexPath, qIndexPayload);

  // 5. Rebuild lessons/index.json preserving existing canonical order
  const lIndexPath = path.join(lessonsDir, 'index.json');
  const prevLessonOrder = fs.existsSync(lIndexPath)
    ? readJson(lIndexPath).map((entry) => entry.slug)
    : [];

  const lessonFiles = fs
    .readdirSync(lessonsDir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json');

  const orderedSlugs = [
    ...prevLessonOrder.filter((s) => lessonFiles.includes(`${s}.json`)),
    ...lessonFiles
      .map((f) => f.replace(/\.json$/, ''))
      .filter((s) => !prevLessonOrder.includes(s))
      .sort(),
  ];

  const lessonManifest = [];
  const searchEntries = [];

  for (const slug of orderedSlugs) {
    const fp = path.join(lessonsDir, `${slug}.json`);
    const modData = readJson(fp);
    const lessons = Array.isArray(modData.lessons) ? modData.lessons : [];
    const sizeKB = Number((fs.statSync(fp).size / 1024).toFixed(1));
    const modTitle = modData.title || slug;
    const modLevels = Array.isArray(modData.levels) ? modData.levels : ['6-8', '9-10', '11-12'];

    lessonManifest.push({
      slug: modData.module || slug,
      title: modTitle,
      levels: modLevels,
      count: lessons.length,
      sizeKB,
    });

    for (const ls of lessons) {
      searchEntries.push({
        t: 'lesson',
        id: ls.id,
        m: modData.module || slug,
        title: ls.title,
        sub: modTitle,
        route: `/study/${modData.module || slug}/${ls.id}`,
      });
    }
  }

  const lIndexChanged = dryRun
    ? JSON.stringify(lessonManifest) !== (fs.existsSync(lIndexPath) ? fs.readFileSync(lIndexPath, 'utf8') : '')
    : writeMinifiedJson(lIndexPath, lessonManifest);

  // 6. Rebuild search-index.json (lessons + vocab + pyqs)
  const vocabData = readJson(path.join(DATA_DIR, 'vocabulary.json'));
  for (const v of vocabData.items || []) {
    searchEntries.push({
      t: 'vocab',
      id: v.id,
      title: v.word,
      sub: `${v.meaning || ''} | ${v.hindi || ''}`,
      route: `/vocabulary?q=${v.word}`,
    });
  }

  const pyqData = readJson(path.join(DATA_DIR, 'pyqs.json'));
  for (const q of pyqData.items || []) {
    searchEntries.push({
      t: 'pyq',
      id: q.id,
      title: String(q.stem || '').slice(0, 95),
      sub: `${q.cycle} · ${q.level} · ${q.topic}`,
      route: `/pyq?q=${q.id}`,
    });
  }

  const searchIndexPath = path.join(DATA_DIR, 'search-index.json');
  const searchIndexChanged = dryRun
    ? JSON.stringify(searchEntries) !== (fs.existsSync(searchIndexPath) ? fs.readFileSync(searchIndexPath, 'utf8') : '')
    : writeMinifiedJson(searchIndexPath, searchEntries);

  return {
    dryRun,
    totalQuestions,
    sectionCount: questionSections.length,
    mocksChecked: mockFiles.length,
    mocksUpdatedFiles,
    mockQuestionsRefreshed,
    missingInMocks,
    quizzesChanged,
    quizQuestionsRefreshed,
    missingInQuizzes,
    qIndexChanged,
    lessonModules: lessonManifest.length,
    totalLessons: lessonManifest.reduce((s, m) => s + m.count, 0),
    lIndexChanged,
    searchEntriesCount: searchEntries.length,
    searchIndexChanged,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const dryRun = process.argv.includes('--dry-run');
  const summary = runSync({ dryRun });
  console.log(JSON.stringify(summary, null, 2));
  if (summary.missingInMocks.length > 0 || summary.missingInQuizzes.length > 0) {
    console.error('WARNING: Found embedded IDs missing from canonical questions/*.json');
    process.exitCode = 1;
  }
}
