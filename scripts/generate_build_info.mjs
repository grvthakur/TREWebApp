import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(root, relPath), 'utf-8'));
}

function safeGit(cmd, fallback = 'Unavailable') {
  try {
    const out = execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf-8').trim();
    return out || fallback;
  } catch {
    return fallback;
  }
}

// 1. Canonical content statistics (zero double-counting of derived mocks/quizzes)
const qDir = path.join(root, 'public/data/questions');
let totalUniqueMcqs = 0;
let generalStudiesQuestions = 0;
let mathAndReasoningQuestions = 0;
let qualifyingQuestions = 0;

for (const file of fs.readdirSync(qDir).sort()) {
  if (!file.endsWith('.json') || file === 'index.json') continue;
  const data = readJson(`public/data/questions/${file}`);
  const qs = Array.isArray(data) ? data : data.questions ?? data.items ?? [];
  totalUniqueMcqs += qs.length;
  if (file === 'general-studies.json') {
    generalStudiesQuestions = qs.length;
    mathAndReasoningQuestions = qs.filter((q) => q.mathCategory === true).length;
  } else if (file === 'qualifying.json') {
    qualifyingQuestions = qs.length;
  }
}
const englishSubjectQuestions = Math.max(0, totalUniqueMcqs - generalStudiesQuestions - qualifyingQuestions);

const pyqData = readJson('public/data/pyqs.json');
const officialPyqs = (pyqData.items ?? pyqData.questions ?? []).length;

const lDir = path.join(root, 'public/data/lessons');
let studyLessons = 0;
for (const file of fs.readdirSync(lDir).sort()) {
  if (!file.endsWith('.json') || file === 'index.json') continue;
  const data = readJson(`public/data/lessons/${file}`);
  studyLessons += (data.lessons ?? []).length;
}

const matrixData = readJson('public/data/textbook-chapter-matrix.json');
const realChapters = (matrixData.chapters ?? []).filter((c) => !c.isSeriesOverview);
const uniqueBooks = new Set(realChapters.map((c) => `${c.board}||${c.schoolClass}||${c.textbook}`));

const mocksDir = path.join(root, 'public/data/mocks');
const mockTests = fs.readdirSync(mocksDir).filter((f) => f.startsWith('mock-') && f.endsWith('.json')).length;

const quizzesData = readJson('public/data/quizzes.json');
const dailyQuizzes = (quizzesData.dailyQuizzes ?? []).length;
const weeklyTests = (quizzesData.weeklyTests ?? []).length;

// 2. Git & CI/CD Metadata (no secrets, tokens, or connection strings!)
const pkg = readJson('package.json');
const fullSha = process.env.GITHUB_SHA || safeGit('git rev-parse HEAD');
const shortSha = fullSha !== 'Unavailable' ? fullSha.slice(0, 7) : 'Unavailable';
const branch = process.env.GITHUB_REF_NAME || safeGit('git rev-parse --abbrev-ref HEAD');
const commitMessage = safeGit('git log -1 --pretty=%s');
const commitDate = safeGit('git log -1 --pretty=%cI');

const isCI = process.env.GITHUB_ACTIONS === 'true';
const repo = process.env.GITHUB_REPOSITORY || 'grvthakur/TREWebApp';
const runNumber = process.env.GITHUB_RUN_NUMBER ? Number(process.env.GITHUB_RUN_NUMBER) : null;
const runId = process.env.GITHUB_RUN_ID || null;
const workflowUrl = runId ? `https://github.com/${repo}/actions/runs/${runId}` : `https://github.com/${repo}/actions`;
const environment = isCI ? (branch === 'main' ? 'Production' : 'Preview') : 'Local Development';

const buildInfo = {
  appVersion: pkg.version || '1.0.0',
  environment,
  branch,
  fullSha,
  shortSha,
  commitMessage,
  commitDate,
  builtAt: new Date().toISOString(),
  deployedAt: null, // Explicitly null until post-deployment verification writes it
  deploymentStatus: isCI ? 'Building (CI)' : 'Local Build',
  workflowRunNumber: runNumber,
  workflowUrl,
  repositoryUrl: `https://github.com/${repo}`,
  commitUrl: fullSha !== 'Unavailable' ? `https://github.com/${repo}/commit/${fullSha}` : `https://github.com/${repo}/commits`,
  latestChangesUrl: `https://github.com/${repo}/commits/${branch !== 'Unavailable' ? branch : 'main'}`,
  stats: {
    totalUniqueMcqs,
    officialPyqs,
    studyLessons,
    textbooks: uniqueBooks.size,
    textbookChapters: realChapters.length,
    mockTests,
    dailyQuizzes,
    weeklyTests,
    generalStudiesQuestions,
    mathAndReasoningQuestions,
    englishSubjectQuestions,
  },
};

const outPath = path.join(root, 'public/build-info.json');
fs.writeFileSync(outPath, JSON.stringify(buildInfo, null, 2) + '\n', 'utf-8');

console.log(`Generated public/build-info.json (${environment}, ${shortSha}, ${totalUniqueMcqs} unique MCQs, ${studyLessons} lessons, ${uniqueBooks.size} books / ${realChapters.length} chapters)`);
