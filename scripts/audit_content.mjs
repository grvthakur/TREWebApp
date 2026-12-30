#!/usr/bin/env node
/**
 * audit_content.mjs
 *
 * Comprehensive academic & structural audit gate for public/data/* and CONTENT_PROGRESS.md.
 *
 * Usage:
 *   node scripts/audit_content.mjs                 (defaults to --phase=m1)
 *   node scripts/audit_content.mjs --phase=m1      (M1 baseline: fails on JSON/schema/Devanagari/parity/verified-heuristics/progress mismatch; warns on tracked M3/M4/M6 gaps)
 *   node scripts/audit_content.mjs --phase=m3      (enforces clean non-placeholder PYQs)
 *   node scripts/audit_content.mjs --phase=m4      (enforces zero duplicate stems + Batch A academic-verified)
 *   node scripts/audit_content.mjs --phase=m6      (enforces Batch B+ 100% academic-verified across all 12 baseline sections + valid levels[])
 *   node scripts/audit_content.mjs --phase=full    (enforces 100% academic-verified across all banks + valid levels[])
 *   node scripts/audit_content.mjs --strict        (alias for --phase=full)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');

const RE_REPEATED_MARKS = /([\u0901-\u0903\u093a-\u094f\u0962-\u0963])\1+/;
const RE_SPACED_MATRA = /([\u0915-\u0939\u0958-\u095f])\s+([\u093e-\u094d\u0901-\u0903])/;
const RE_VIRAMA_SPACE = /\u094d\s+[\u0900-\u097f]/;
const RE_MULTI_MATRA = /[\u093e-\u094c\u094e-\u094f\u0962-\u0963]{2,}/;
const RE_NUKTA_ARTIFACT = /\s+\u093c|\u093c{2,}|[\u093a-\u094f]\u093c/;

const TAUTOLOGY_PATTERNS = [
  /^the\s+correct\s+answer\s+is\b/i,
  /^the\s+answer\s+is\b/i,
  /^option\s*\(?[a-e]\)?\s*is\s*(the\s+)?correct/i,
  /^correct\s+(answer|option)\s+is\b/i,
  /^answer\s*[:\-]\s*\(?[a-e]\)?\.?$/i,
];

const PYQ_ARTIFACT_PATTERNS = [
  /each\s+question\s+comprises\s+of\s+(four|five)\s+responses/i,
  /^instructions?\s*:/i,
];

function findDevanagariArtifact(str) {
  if (!str || !/[\u0900-\u097f]/.test(str)) return null;
  if (RE_REPEATED_MARKS.test(str)) return 'repeated-combining-mark';
  if (RE_SPACED_MATRA.test(str)) return 'spaced-matra';
  if (RE_VIRAMA_SPACE.test(str)) return 'virama-space-split';
  if (RE_MULTI_MATRA.test(str)) return 'multi-matra-run';
  if (RE_NUKTA_ARTIFACT.test(str)) return 'nukta-artifact';
  return null;
}

function scanObjectDevanagari(obj, fileLabel, outList) {
  function walk(node, loc) {
    if (typeof node === 'string') {
      const kind = findDevanagariArtifact(node);
      if (kind) outList.push({ file: fileLabel, path: loc, kind, sample: node.slice(0, 80) });
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${loc}[${i}]`));
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, `${loc}.${k}`);
    }
  }
  walk(obj, '');
}

function parseMarkdownInt(mdText, rowLabelRegex) {
  const lines = mdText.split(/\r?\n/);
  for (const line of lines) {
    if (rowLabelRegex.test(line)) {
      const cells = line.split('|').map((c) => c.trim()).filter(Boolean);
      if (cells.length >= 2) {
        const numMatch = cells[1].replace(/,/g, '').match(/(\d+)/);
        if (numMatch) return Number(numMatch[1]);
      }
    }
  }
  return null;
}

function normalizeStem(stem) {
  return String(stem || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isValidVerifiedExplanation(exp) {
  const s = String(exp || '').trim();
  if (s.length < 20) return 'explanation shorter than 20 characters';
  for (const re of TAUTOLOGY_PATTERNS) {
    if (re.test(s)) return `tautological template explanation ("${s.slice(0, 50)}")`;
  }
  return null;
}

export function runAudit({ phase = 'm1' } = {}) {
  const errors = [];
  const warnings = [];

  const questionsDir = path.join(DATA_DIR, 'questions');
  const lessonsDir = path.join(DATA_DIR, 'lessons');
  const mocksDir = path.join(DATA_DIR, 'mocks');

  // 1. Load & validate questions/*.json
  const qFiles = fs
    .readdirSync(questionsDir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();

  const canonicalById = new Map();
  const seenStems = new Map();
  const duplicateStems = [];
  const devanagariArtifacts = [];
  const sectionCounts = {};
  const sectionVerifiedCounts = {};
  const sectionTopics = {};
  const topicUniqueIds = new Map();
  const VALID_LEVELS = new Set(['6-8', '9-10', '11-12']);

  let totalQuestions = 0;
  let academicVerifiedCount = 0;
  let nonEmptyExplanationCount = 0;
  let emptyExplanationCount = 0;
  let multiLevelTaggedQuestions = 0;
  let invalidLevelsCount = 0;

  for (const fname of qFiles) {
    const slug = fname.replace(/\.json$/, '');
    const fp = path.join(questionsDir, fname);
    let items;
    try {
      items = JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch (e) {
      errors.push(`Invalid JSON in public/data/questions/${fname}: ${e.message}`);
      continue;
    }
    if (!Array.isArray(items) || items.length === 0) {
      errors.push(`public/data/questions/${fname} must be a non-empty array`);
      continue;
    }

    sectionCounts[slug] = items.length;
    sectionVerifiedCounts[slug] = 0;
    const tSet = new Set();

    for (const q of items) {
      totalQuestions++;
      if (!q.id || typeof q.id !== 'string') {
        errors.push(`Question missing string id in ${fname}`);
        continue;
      }
      if (canonicalById.has(q.id)) {
        errors.push(`Duplicate question id "${q.id}" in ${fname}`);
      } else {
        canonicalById.set(q.id, q);
      }

      if (!q.stem || typeof q.stem !== 'string' || !q.stem.trim()) {
        errors.push(`Question ${q.id} in ${fname} has empty stem`);
      }

      const opts = q.options || {};
      for (const k of ['A', 'B', 'C', 'D']) {
        if (!opts[k] || typeof opts[k] !== 'string' || !opts[k].trim()) {
          errors.push(`Question ${q.id} missing non-empty option ${k}`);
        }
      }
      if (typeof opts.E !== 'string') {
        errors.push(`Question ${q.id} missing option E`);
      }
      if (!['A', 'B', 'C', 'D', 'E'].includes(String(q.answer || '').trim())) {
        errors.push(`Question ${q.id} has invalid answer "${q.answer}"`);
      }

      const topicVal = String(q.topic || q.subtopic || '').trim();
      if (topicVal) {
        tSet.add(topicVal);
        const topicKey = `${slug}::${topicVal}`;
        if (!topicUniqueIds.has(topicKey)) topicUniqueIds.set(topicKey, new Set());
        topicUniqueIds.get(topicKey).add(q.id);
      }

      // Directive 4 & 6: validate teaching-level tags (no duplicated tags on a single record)
      const lvls = Array.isArray(q.levels) ? q.levels : [];
      const uniqueLvls = new Set(lvls);
      const hasValidLevels =
        lvls.length > 0 &&
        lvls.length === uniqueLvls.size &&
        lvls.every((lv) => VALID_LEVELS.has(lv));
      if (!hasValidLevels) {
        invalidLevelsCount++;
        if (phase === 'm6' || phase === 'full') {
          errors.push(`Question ${q.id} in ${fname} has invalid or duplicate levels tags: ${JSON.stringify(q.levels)}`);
        }
      } else if (lvls.length > 1) {
        multiLevelTaggedQuestions++;
      }

      const norm = normalizeStem(q.stem);
      if (norm) {
        if (seenStems.has(norm)) {
          duplicateStems.push({ id1: seenStems.get(norm), id2: q.id, stem: q.stem.slice(0, 70) });
        } else {
          seenStems.set(norm, q.id);
        }
      }

      const expStr = String(q.explanation || '').trim();
      if (expStr.length > 0) nonEmptyExplanationCount++;
      else emptyExplanationCount++;

      if (q.verificationStatus === 'academic-verified') {
        academicVerifiedCount++;
        sectionVerifiedCounts[slug] = (sectionVerifiedCounts[slug] || 0) + 1;
        const expErr = isValidVerifiedExplanation(expStr);
        if (expErr) {
          errors.push(`Academic-verified ${q.id} failed explanation check: ${expErr}`);
        }
        const isMath =
          slug === 'mathematics' ||
          (q.section === 'mathematics');
        if (isMath) {
          if (!Array.isArray(q.solutionSteps) || q.solutionSteps.length === 0 || q.solutionSteps.some((s) => !String(s || '').trim())) {
            errors.push(`Academic-verified Mathematics question ${q.id} requires non-empty solutionSteps[]`);
          }
        }
      }

      scanObjectDevanagari(q, `questions/${fname}#${q.id}`, devanagariArtifacts);
    }

    sectionTopics[slug] = [...tSet].sort((a, b) => a.localeCompare(b));
  }

  // Handle duplicate stem rules by phase (zero duplicate physical records across all levels)
  for (const dup of duplicateStems) {
    const isKnownBaselineDup =
      (dup.id1 === 'V4-GRM-0051' && dup.id2 === 'V4-QLG-0004') ||
      (dup.id1 === 'V4-QLG-0004' && dup.id2 === 'V4-GRM-0051');
    if (phase === 'm4' || phase === 'm6' || phase === 'full') {
      errors.push(`Duplicate normalized stem: ${dup.id1} vs ${dup.id2} ("${dup.stem}")`);
    } else if (isKnownBaselineDup) {
      warnings.push(`Known baseline duplicate stem (queued for M4): ${dup.id1} vs ${dup.id2}`);
    } else {
      errors.push(`Unexpected duplicate normalized stem: ${dup.id1} vs ${dup.id2} ("${dup.stem}")`);
    }
  }

  // Phase-specific academic-verified requirements
  if (phase === 'm4') {
    for (const sec of ['qualifying', 'grammar', 'literature']) {
      const items = JSON.parse(fs.readFileSync(path.join(questionsDir, `${sec}.json`), 'utf8'));
      const unverified = items.filter((q) => q.verificationStatus !== 'academic-verified');
      if (unverified.length > 0) {
        errors.push(`Phase M4 requires all items in ${sec}.json to be academic-verified (${unverified.length} unverified)`);
      }
    }
  } else if (phase === 'm6') {
    const m6Sections = [
      'comprehension',
      'general-studies',
      'grammar',
      'literary-terms',
      'literature',
      'pg-advanced',
      'qualifying',
      'textbooks-68',
      'textbooks-910',
      'textbooks-1112',
      'textbooks-shared',
      'vocabulary',
    ];
    for (const sec of m6Sections) {
      const fp = path.join(questionsDir, `${sec}.json`);
      if (!fs.existsSync(fp)) {
        errors.push(`Phase M6 missing expected section file ${sec}.json`);
        continue;
      }
      const items = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const unverified = items.filter((q) => q.verificationStatus !== 'academic-verified');
      if (unverified.length > 0) {
        errors.push(`Phase M6 requires all items in ${sec}.json to be academic-verified (${unverified.length} unverified)`);
      }
    }
  } else if (phase === 'full') {
    if (academicVerifiedCount < totalQuestions) {
      errors.push(`Full phase requires 100% academic-verified MCQs (${academicVerifiedCount}/${totalQuestions})`);
    }
  }

  // 2. Validate questions/index.json parity & untruncated topics
  try {
    const qIdx = JSON.parse(fs.readFileSync(path.join(questionsDir, 'index.json'), 'utf8'));
    if (qIdx.total !== totalQuestions) {
      errors.push(`questions/index.json total (${qIdx.total}) !== actual (${totalQuestions})`);
    }
    for (const sec of qIdx.sections || []) {
      if (sec.count !== sectionCounts[sec.slug]) {
        errors.push(`questions/index.json section "${sec.slug}" count (${sec.count}) !== actual (${sectionCounts[sec.slug]})`);
      }
      if (JSON.stringify(sec.topics) !== JSON.stringify(sectionTopics[sec.slug])) {
        errors.push(`questions/index.json section "${sec.slug}" topics do not match untruncated canonical topics`);
      }
    }
    if ((qIdx.sections || []).length !== Object.keys(sectionCounts).length) {
      errors.push(`questions/index.json section count (${(qIdx.sections || []).length}) !== actual (${Object.keys(sectionCounts).length})`);
    }
  } catch (e) {
    errors.push(`Failed validating questions/index.json: ${e.message}`);
  }

  // 3. Validate lessons/*.json + lessons/index.json + Devanagari
  const lFiles = fs
    .readdirSync(lessonsDir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();
  const lessonCounts = {};
  let totalLessons = 0;

  for (const fname of lFiles) {
    const slug = fname.replace(/\.json$/, '');
    const fp = path.join(lessonsDir, fname);
    try {
      const mod = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (!Array.isArray(mod.lessons)) {
        errors.push(`lessons/${fname} missing lessons[] array`);
        continue;
      }
      lessonCounts[mod.module || slug] = mod.lessons.length;
      totalLessons += mod.lessons.length;
      scanObjectDevanagari(mod, `lessons/${fname}`, devanagariArtifacts);

      // Digital textbook hygiene, schema crash-safety & chapter-boundary leakage checks
      const legacyIdRe = /\b(?:GR|LIT|VOC|CMP|TRM|LNG|PED|GS|MATH|BHR|QLG|TXT)\d{2}-Q\d+\b/;
      const bareTitleRe = /^(?:english grammar|english literature|vocabulary|reading comprehension)$/i;
      const validBlockTypes = new Set(['h2', 'h3', 'p', 'hindi', 'list', 'table', 'rule', 'formula']);
      const bareCalloutHeadingRe = /^(Commonly Confused Facts\s*&\s*Exam Traps|Verified Official BPSC PYQ Evidence|Exam Traps?|Quick Revision|Important Context\s*\/\s*Note|Key Rules\s*&\s*Structures)$/i;
      for (const lesson of mod.lessons) {
        const lid = lesson.id || '(no-id)';
        const blocks = Array.isArray(lesson.blocks) ? lesson.blocks : [];
        blocks.forEach((b, bi) => {
          if (!b || !validBlockTypes.has(b.type)) {
            errors.push(`Invalid/crash-risk block type "${b?.type}" in lessons/${fname}#${lid}[${bi}]`);
          } else if (['h2', 'h3', 'p', 'hindi'].includes(b.type) && typeof b.text !== 'string') {
            errors.push(`Missing/non-string text in lessons/${fname}#${lid}[${bi}] (${b.type})`);
          } else if (b.type === 'list' && !Array.isArray(b.items)) {
            errors.push(`Missing/non-array items in lessons/${fname}#${lid}[${bi}] (list)`);
          } else if (b.type === 'table' && (!Array.isArray(b.headers) || !Array.isArray(b.rows))) {
            errors.push(`Malformed table in lessons/${fname}#${lid}[${bi}]`);
          } else if (b.type === 'p' && bareCalloutHeadingRe.test(b.text.trim())) {
            errors.push(`Bare heading-only callout paragraph (causes empty duplicate card) in lessons/${fname}#${lid}[${bi}]: "${b.text}"`);
          }
        });
        const serialized = JSON.stringify(blocks);
        const isGrammarStrict = slug === 'grammar';
        const isPolicyDoc = slug === 'exam-info' || slug === 'revision';

        if (bareTitleRe.test((lesson.title || '').trim())) {
          errors.push(`Bare generic chapter title in lessons/${fname}#${lid}: "${lesson.title}"`);
        }
        if (blocks.length > 0 && blocks[0].type === 'table') {
          errors.push(`Chapter starts with a table (possible leaked MCQ block) in lessons/${fname}#${lid}`);
        }
        if (legacyIdRe.test(serialized)) {
          errors.push(`Embedded legacy question ID found in lessons/${fname}#${lid}`);
        }
        if (!isPolicyDoc && serialized.includes('Not Attempted')) {
          errors.push(`Embedded "(E) Not Attempted" option dump found in lessons/${fname}#${lid}`);
        }
        if (/Answer Key\s*&\s*Detailed Explanations/i.test(serialized)) {
          errors.push(`Embedded Answer Key block found in lessons/${fname}#${lid}`);
        }
        if (!Array.isArray(lesson.externalReferences) || lesson.externalReferences.length === 0) {
          if (isGrammarStrict) {
            errors.push(`Missing externalReferences in rebuilt Grammar chapter lessons/${fname}#${lid}`);
          } else if (slug !== 'revision') {
            warnings.push(`Missing externalReferences in lessons/${fname}#${lid}`);
          }
        }
      }
    } catch (e) {
      errors.push(`Invalid JSON in lessons/${fname}: ${e.message}`);
    }
  }

  try {
    const lIdx = JSON.parse(fs.readFileSync(path.join(lessonsDir, 'index.json'), 'utf8'));
    if (!Array.isArray(lIdx) || lIdx.length !== lFiles.length) {
      errors.push(`lessons/index.json module count mismatch`);
    } else {
      for (const entry of lIdx) {
        if (entry.count !== lessonCounts[entry.slug]) {
          errors.push(`lessons/index.json "${entry.slug}" count (${entry.count}) !== actual (${lessonCounts[entry.slug]})`);
        }
      }
    }
  } catch (e) {
    errors.push(`Failed validating lessons/index.json: ${e.message}`);
  }

  // 4. Validate vocabulary.json + search-index.json + Devanagari
  let vocabCount = 0;
  try {
    const vocab = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'vocabulary.json'), 'utf8'));
    vocabCount = (vocab.items || []).length;
    if (vocab.total !== vocabCount) {
      errors.push(`vocabulary.json total (${vocab.total}) !== items.length (${vocabCount})`);
    }
    scanObjectDevanagari(vocab, 'vocabulary.json', devanagariArtifacts);
  } catch (e) {
    errors.push(`Invalid vocabulary.json: ${e.message}`);
  }

  try {
    const sIdx = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'search-index.json'), 'utf8'));
    if (!Array.isArray(sIdx)) {
      errors.push('search-index.json must be an array');
    } else {
      scanObjectDevanagari(sIdx, 'search-index.json', devanagariArtifacts);
    }
  } catch (e) {
    errors.push(`Invalid search-index.json: ${e.message}`);
  }

  // 5. Embedded parity check: mocks/mock-*.json & quizzes.json
  const mockFiles = fs
    .readdirSync(mocksDir)
    .filter((f) => /^mock-.*\.json$/.test(f))
    .sort();
  let mockDriftCount = 0;

  for (const fname of mockFiles) {
    try {
      const mockObj = JSON.parse(fs.readFileSync(path.join(mocksDir, fname), 'utf8'));
      for (const mq of mockObj.questions || []) {
        const canonical = canonicalById.get(mq.id);
        if (!canonical) {
          errors.push(`Mock ${fname} references unknown question id ${mq.id}`);
          mockDriftCount++;
          continue;
        }
        const compareKeys = ['stem', 'options', 'answer', 'explanation', 'solutionSteps', 'sourceRef', 'chapterId', 'chapterTitle', 'topic', 'subject', 'verificationStatus', 'lastVerified'];
        for (const k of compareKeys) {
          if (JSON.stringify(mq[k]) !== JSON.stringify(canonical[k])) {
            mockDriftCount++;
            errors.push(`Mock parity drift in ${fname} for ${mq.id} field "${k}" — run scripts/sync_derived_banks.mjs`);
            break;
          }
        }
      }
    } catch (e) {
      errors.push(`Invalid JSON in mocks/${fname}: ${e.message}`);
    }
  }

  try {
    const quizzes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'quizzes.json'), 'utf8'));
    for (const groupKey of ['dailyQuizzes', 'weeklyTests']) {
      for (const qz of quizzes[groupKey] || []) {
        for (const qq of qz.questions || []) {
          const canonical = canonicalById.get(qq.id);
          if (!canonical) {
            errors.push(`Quiz ${qz.id} references unknown question id ${qq.id}`);
            mockDriftCount++;
            continue;
          }
          const compareKeys = ['stem', 'options', 'answer', 'explanation', 'solutionSteps', 'sourceRef', 'chapterId', 'chapterTitle', 'topic', 'subject', 'verificationStatus', 'lastVerified'];
          for (const k of compareKeys) {
            if (JSON.stringify(qq[k]) !== JSON.stringify(canonical[k])) {
              mockDriftCount++;
              errors.push(`Quiz parity drift in ${qz.id} for ${qq.id} field "${k}" — run scripts/sync_derived_banks.mjs`);
              break;
            }
          }
        }
      }
    }
  } catch (e) {
    errors.push(`Invalid JSON in quizzes.json: ${e.message}`);
  }

  // 6. Validate pyqs.json
  let pyqTotal = 0;
  let pyqPopulated = 0;
  let pyqEmpty = 0;
  let pyqArtifacts = 0;
  try {
    const pyqData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'pyqs.json'), 'utf8'));
    const items = pyqData.items || [];
    pyqTotal = items.length;
    if (pyqData.total !== pyqTotal) {
      errors.push(`pyqs.json total (${pyqData.total}) !== items.length (${pyqTotal})`);
    }
    scanObjectDevanagari(pyqData, 'pyqs.json', devanagariArtifacts);

    for (const p of items) {
      const stem = String(p.stem || '').trim();
      const ans = String(p.answer || '').trim();
      if (!stem || !ans) {
        pyqEmpty++;
        if (phase !== 'm1' && !p.isPlaceholder) {
          errors.push(`PYQ ${p.id} has empty stem or answer`);
        }
      } else {
        pyqPopulated++;
        if (PYQ_ARTIFACT_PATTERNS.some((re) => re.test(stem))) {
          pyqArtifacts++;
          if (phase !== 'm1') {
            errors.push(`PYQ ${p.id} contains instruction-header artifact: "${stem.slice(0, 60)}"`);
          }
        }
      }
    }
    if (phase === 'm1') {
      if (pyqEmpty > 185) {
        errors.push(`PYQ empty count (${pyqEmpty}) exceeds M1 baseline (185)`);
      } else if (pyqEmpty > 0) {
        warnings.push(`PYQ baseline gap (queued for M3): ${pyqEmpty} empty TRE-1 records, ${pyqArtifacts} instruction artifact(s)`);
      }
    }
  } catch (e) {
    errors.push(`Invalid JSON in pyqs.json: ${e.message}`);
  }

  // Report all Devanagari PDF artifacts as hard errors
  for (const art of devanagariArtifacts) {
    errors.push(`Devanagari PDF artifact (${art.kind}) in ${art.file}${art.path}: "${art.sample}"`);
  }

  // 7. Validate CONTENT_PROGRESS.md numeric consistency
  const progressPath = path.join(ROOT_DIR, 'CONTENT_PROGRESS.md');
  if (!fs.existsSync(progressPath)) {
    errors.push('Missing CONTENT_PROGRESS.md');
  } else {
    const md = fs.readFileSync(progressPath, 'utf8');
    const mdStructural = parseMarkdownInt(md, /\|\s*Structurally validated questions\s*\|/i);
    const mdVerified = parseMarkdownInt(md, /\|\s*Academically verified questions\s*\|/i);
    const mdMeaningful = parseMarkdownInt(md, /\|\s*Meaningful explanations authored\s*\|/i);

    if (mdStructural === null) {
      errors.push('CONTENT_PROGRESS.md missing "Structurally validated questions" row');
    } else if (mdStructural !== totalQuestions) {
      errors.push(`CONTENT_PROGRESS.md Structurally validated questions (${mdStructural}) !== actual (${totalQuestions})`);
    }

    if (mdVerified === null) {
      errors.push('CONTENT_PROGRESS.md missing "Academically verified questions" row');
    } else if (mdVerified !== academicVerifiedCount) {
      errors.push(`CONTENT_PROGRESS.md Academically verified questions (${mdVerified}) !== actual (${academicVerifiedCount})`);
    }

    if (mdMeaningful !== null && mdMeaningful !== nonEmptyExplanationCount) {
      errors.push(`CONTENT_PROGRESS.md Meaningful explanations authored (${mdMeaningful}) !== actual (${nonEmptyExplanationCount})`);
    }
  }

  const sectionVerificationBreakdown = Object.fromEntries(
    Object.keys(sectionCounts)
      .sort()
      .map((slug) => [
        slug,
        { total: sectionCounts[slug], verified: sectionVerifiedCounts[slug] || 0 },
      ]),
  );

  return {
    phase,
    passed: errors.length === 0,
    metrics: {
      totalQuestions,
      uniqueQuestionIds: canonicalById.size,
      uniqueTopicsCount: topicUniqueIds.size,
      multiLevelTaggedQuestions,
      invalidLevelsCount,
      academicVerifiedCount,
      nonEmptyExplanationCount,
      emptyExplanationCount,
      duplicateStems: duplicateStems.length,
      devanagariArtifacts: devanagariArtifacts.length,
      mockFilesChecked: mockFiles.length,
      mockAndQuizDriftCount: mockDriftCount,
      lessonModules: lFiles.length,
      totalLessons,
      vocabCount,
      pyqTotal,
      pyqPopulated,
      pyqEmpty,
      pyqArtifacts,
      sectionVerificationBreakdown,
    },
    warnings,
    errors,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  let phase = 'm1';
  if (process.argv.includes('--strict')) phase = 'full';
  const phaseArg = process.argv.find((a) => a.startsWith('--phase='));
  if (phaseArg) phase = phaseArg.split('=')[1];

  const result = runAudit({ phase });
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) {
    process.exitCode = 1;
  }
}
