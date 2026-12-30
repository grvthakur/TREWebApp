// Deterministic bulk question & mock test parser (JSON + structured TXT)
// Zero paid AI APIs required. Supports multiline text, Unicode, and Hindi Devanagari.

export interface ParsedBulkQuestion {
  index: number;
  stem: string;
  options: { A: string; B: string; C: string; D: string; E: string };
  answer: string;
  explanation: string;
  hindiExplanation?: string;
  topic: string;
  subtopic?: string;
  subject: string;
  level: string;
  difficulty: string;
  source?: string;
  tags?: string;
  errors: string[];
  isDuplicate: boolean;
}

export interface BulkBatchDefaults {
  subject: string;
  level: string;
  topic: string;
  difficulty: string;
}

export interface BulkParseSummary {
  items: ParsedBulkQuestion[];
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  mockMeta?: {
    title?: string;
    level?: string;
    durationMinutes?: number;
  };
}

export const SAMPLE_TXT_TEMPLATE = `Q1. Who wrote Paradise Lost?
A. John Milton
B. William Shakespeare
C. John Keats
D. William Wordsworth
Answer: A
Explanation: Paradise Lost is an epic poem by John Milton.
Topic: English Literature
Difficulty: Easy

Q2. Choose the correct verb: Neither of the boys ___ present.
A. are
B. were
C. is
D. have
Answer: C
Explanation: "Neither" takes a singular verb.
Hindi: "Neither" के साथ एकवचन क्रिया लगती है।
Topic: Concord
Difficulty: Moderate`;

export const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    mockTitle: 'Sample Revision Mock (Optional)',
    level: '9-10',
    durationMinutes: 30,
    questions: [
      {
        question: 'Who wrote Paradise Lost?',
        options: {
          A: 'John Milton',
          B: 'William Shakespeare',
          C: 'John Keats',
          D: 'William Wordsworth',
          E: 'Not Attempted',
        },
        answer: 'A',
        explanation: 'Paradise Lost is an epic poem by John Milton.',
        hindiExplanation: 'पैराडाइज़ लॉस्ट जॉन मिल्टन का महाकाव्य है।',
        topic: 'English Literature',
        difficulty: 'Easy',
      },
    ],
  },
  null,
  2,
);

function normalizeStem(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim();
}

function finalizeItems(rawItems: Omit<ParsedBulkQuestion, 'errors' | 'isDuplicate'>[], existingStems?: Set<string>): BulkParseSummary {
  const seen = new Set<string>(existingStems ? Array.from(existingStems).map(normalizeStem) : []);
  const items: ParsedBulkQuestion[] = rawItems.map((it) => {
    const errors: string[] = [];
    if (!it.stem.trim()) errors.push('Missing question text');
    if (!it.options.A.trim() || !it.options.B.trim() || !it.options.C.trim() || !it.options.D.trim()) {
      errors.push('Missing one or more required options (A–D)');
    }
    const optsLower = [it.options.A, it.options.B, it.options.C, it.options.D].map((o) => o.trim().toLowerCase()).filter(Boolean);
    if (optsLower.length === 4 && new Set(optsLower).size < 4) {
      errors.push('Duplicate answer options detected');
    }
    const ans = it.answer.trim().toUpperCase();
    if (!['A', 'B', 'C', 'D', 'E'].includes(ans)) {
      errors.push(`Invalid answer "${it.answer}" (must be A–E)`);
    }

    const norm = normalizeStem(it.stem);
    const isDuplicate = Boolean(norm) && seen.has(norm);
    if (norm) seen.add(norm);
    if (isDuplicate) errors.push('Duplicate question detected');

    return { ...it, answer: ans, errors, isDuplicate };
  });

  const valid = items.filter((i) => i.errors.length === 0).length;
  const duplicates = items.filter((i) => i.isDuplicate).length;
  return {
    items,
    total: items.length,
    valid,
    invalid: items.length - valid,
    duplicates,
  };
}

export function parseStructuredTxtQuestions(
  rawText: string,
  defaults: BulkBatchDefaults,
  existingStems?: Set<string>,
): BulkParseSummary {
  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/(?:^|\n)(?=Q\s*\d+\s*[.):])/i)
    .map((b) => b.trim())
    .filter(Boolean);

  const rawItems: Omit<ParsedBulkQuestion, 'errors' | 'isDuplicate'>[] = [];
  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    let stem = '';
    const options = { A: '', B: '', C: '', D: '', E: 'Not Attempted' };
    let answer = '';
    let explanation = '';
    let hindiExplanation = '';
    let topic = defaults.topic;
    let subtopic = '';
    let difficulty = defaults.difficulty;
    let source = '';
    let tags = '';
    let mode: 'stem' | 'exp' = 'stem';

    for (const line of lines) {
      const qMatch = line.match(/^Q\s*\d+\s*[.):]\s*(.+)$/i);
      const optMatch = line.match(/^([A-E])\s*[.):]\s*(.+)$/i);
      const ansMatch = line.match(/^(?:Answer|Ans)\s*:\s*([A-Za-z0-9]+)\b/i);
      const expMatch = line.match(/^Explanation\s*:\s*(.*)$/i);
      const hiMatch = line.match(/^Hindi(?:\s+Explanation)?\s*:\s*(.*)$/i);
      const topicMatch = line.match(/^Topic\s*:\s*(.+)$/i);
      const subMatch = line.match(/^Subtopic\s*:\s*(.+)$/i);
      const diffMatch = line.match(/^Difficulty\s*:\s*(.+)$/i);
      const srcMatch = line.match(/^Source\s*:\s*(.+)$/i);
      const tagMatch = line.match(/^Tags\s*:\s*(.+)$/i);

      if (qMatch) { stem = qMatch[1].trim(); mode = 'stem'; }
      else if (optMatch) {
        const key = optMatch[1].toUpperCase() as 'A' | 'B' | 'C' | 'D' | 'E';
        options[key] = optMatch[2].trim();
        mode = 'stem';
      } else if (ansMatch) { answer = ansMatch[1].toUpperCase(); mode = 'stem'; }
      else if (expMatch) { explanation = expMatch[1].trim(); mode = 'exp'; }
      else if (hiMatch) { hindiExplanation = hiMatch[1].trim(); mode = 'stem'; }
      else if (topicMatch) { topic = topicMatch[1].trim(); mode = 'stem'; }
      else if (subMatch) { subtopic = subMatch[1].trim(); mode = 'stem'; }
      else if (diffMatch) { difficulty = diffMatch[1].trim(); mode = 'stem'; }
      else if (srcMatch) { source = srcMatch[1].trim(); mode = 'stem'; }
      else if (tagMatch) { tags = tagMatch[1].trim(); mode = 'stem'; }
      else if (mode === 'exp') { explanation = `${explanation} ${line}`.trim(); }
      else { stem = `${stem} ${line}`.trim(); }
    }

    if (stem || answer || options.A) {
      rawItems.push({
        index: idx + 1,
        stem,
        options,
        answer,
        explanation,
        hindiExplanation: hindiExplanation || undefined,
        topic: topic || 'General',
        subtopic: subtopic || undefined,
        subject: defaults.subject,
        level: defaults.level,
        difficulty: difficulty || 'Moderate',
        source: source || undefined,
        tags: tags || undefined,
      });
    }
  });

  return finalizeItems(rawItems, existingStems);
}

export function parseJsonQuestions(
  rawJson: string,
  defaults: BulkBatchDefaults,
  existingStems?: Set<string>,
): BulkParseSummary {
  const parsed = JSON.parse(rawJson);
  const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
  const rawItems: Omit<ParsedBulkQuestion, 'errors' | 'isDuplicate'>[] = arr.map((r: Record<string, unknown>, idx: number) => {
    const optObj = (r.options ?? {}) as Record<string, unknown>;
    return {
      index: idx + 1,
      stem: String(r.question ?? r.Question ?? r.stem ?? '').trim(),
      options: {
        A: String(optObj.A ?? r.Option_A ?? r.optA ?? '').trim(),
        B: String(optObj.B ?? r.Option_B ?? r.optB ?? '').trim(),
        C: String(optObj.C ?? r.Option_C ?? r.optC ?? '').trim(),
        D: String(optObj.D ?? r.Option_D ?? r.optD ?? '').trim(),
        E: String(optObj.E ?? r.Option_E ?? r.optE ?? 'Not Attempted').trim(),
      },
      answer: String(r.answer ?? r.Correct_Answer ?? r.ans ?? '').trim().toUpperCase(),
      explanation: String(r.explanation ?? r.Explanation ?? '').trim(),
      hindiExplanation: String(r.hindiExplanation ?? r.Hindi_Explanation ?? '').trim() || undefined,
      topic: String(r.topic ?? r.Topic ?? defaults.topic).trim(),
      subtopic: String(r.subtopic ?? r.Subtopic ?? '').trim() || undefined,
      subject: String(r.subject ?? r.Subject ?? defaults.subject).trim(),
      level: String(r.level ?? r.Level ?? defaults.level).trim(),
      difficulty: String(r.difficulty ?? r.Difficulty ?? defaults.difficulty).trim(),
      source: String(r.source ?? r.Source ?? '').trim() || undefined,
      tags: String(r.tags ?? r.Tags ?? '').trim() || undefined,
    };
  });

  const summary = finalizeItems(rawItems, existingStems);
  if (!Array.isArray(parsed) && parsed && typeof parsed === 'object') {
    const m = parsed as Record<string, unknown>;
    if (m.mockTitle || m.durationMinutes || m.level) {
      summary.mockMeta = {
        title: m.mockTitle ? String(m.mockTitle) : undefined,
        level: m.level ? String(m.level) : undefined,
        durationMinutes: m.durationMinutes ? Number(m.durationMinutes) : undefined,
      };
    }
  }
  return summary;
}
