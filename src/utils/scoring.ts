// Centralized BPSC TRE-4 Scoring Engine (Versioned Config)
// Verifies Option (E) = Not Attempted vs Blank penalty (-1/3) vs Wrong answer (-1/3)
import type { MockScoreBreakdown, OptionKey, Question } from '../types';

export interface PaperScoringConfig {
  version: string;
  negativeMarkWrong: number;
  negativeMarkBlankWithoutE: number;
  qualifyingMinCorrect: number;
  /** When null, Option (E) is treated as a genuine answer choice (e.g., "None of the above" in TRE-1/2/3 PYQs). */
  optionEKey: OptionKey | null;
  ruleDisclosure: string;
}

export const SCORING_CONFIG: PaperScoringConfig = {
  version: 'TRE4-2026.1',
  negativeMarkWrong: 1 / 3,
  negativeMarkBlankWithoutE: 1 / 3, // TRE-4 notice: blank without shading Option E incurs -1/3
  qualifyingMinCorrect: 9,          // Minimum 9/30 (30%) to qualify Part-I
  optionEKey: 'E',
  ruleDisclosure:
    'Part-I (Q1–30) is qualifying (min 9/30). Part-II & Part-III (Q31–150) decide merit (120 marks). ' +
    'Wrong answers and blank responses without selecting Option (E) incur -1/3 penalty. ' +
    'Verify the latest official BPSC corrigendum before exam day.',
};

/**
 * Historical BPSC TRE-1 / TRE-2 / TRE-3 PYQ scoring policy:
 * Option (E) = "None of the above" (a genuine answer option, NOT "Not Attempted"),
 * and no negative marking applies.
 */
export const HISTORICAL_PYQ_SCORING_CONFIG: PaperScoringConfig = {
  version: 'TRE123-HIST-1',
  negativeMarkWrong: 0,
  negativeMarkBlankWithoutE: 0,
  qualifyingMinCorrect: 9,
  optionEKey: null,
  ruleDisclosure:
    'Historical BPSC TRE-1/2/3 item classification: Option (E) is "None of the above" (a genuine answer choice) ' +
    'with zero negative marking. Partial extracts are scored only on available verified items.',
};

/** Parse descriptive Part-I / Part-II / Part-III labels into canonical section codes without position guessing. */
export function parsePaperPart(rawPart?: string | null): 'Part-I' | 'Part-II' | 'Part-III' | null {
  if (!rawPart) return null;
  const s = String(rawPart).trim();
  if (/^Part[\s-]*III\b/i.test(s) || /\bPart[\s-]*3\b/i.test(s)) return 'Part-III';
  if (/^Part[\s-]*II\b/i.test(s) || /\bPart[\s-]*2\b/i.test(s)) return 'Part-II';
  if (/^Part[\s-]*I\b/i.test(s) || /\bPart[\s-]*1\b/i.test(s)) return 'Part-I';
  return null;
}

/** Pick the appropriate centralized scoring policy for any mock or historical PYQ paper. */
export function getScoringConfigForPaper(mockId?: string | null, negativeMark?: number): PaperScoringConfig {
  if (mockId && mockId.startsWith('pyq__')) return HISTORICAL_PYQ_SCORING_CONFIG;
  if (typeof negativeMark === 'number' && negativeMark === 0) return HISTORICAL_PYQ_SCORING_CONFIG;
  return SCORING_CONFIG;
}

export function calculateMockScore(
  questions: Question[],
  responses: Record<number, OptionKey | undefined>,
  config: PaperScoringConfig = SCORING_CONFIG
): MockScoreBreakdown {
  let qCorrect = 0;
  let qTotal = 0;
  let mCorrect = 0;
  let mIncorrect = 0;
  let mOptionE = 0;
  let mBlank = 0;

  const sectionWise: MockScoreBreakdown['sectionWise'] = {};

  questions.forEach((q, idx) => {
    const num = q.mockNo ?? idx + 1;
    const part =
      parsePaperPart(q.part) ??
      parsePaperPart(q.sectionLabel) ??
      (num <= 30 ? 'Part-I' : num <= 70 ? 'Part-II' : 'Part-III');
    if (!sectionWise[part]) {
      sectionWise[part] = { correct: 0, wrong: 0, optionE: 0, blank: 0, total: 0 };
    }
    sectionWise[part].total += 1;

    const chosen = responses[num];
    const isSkipE = Boolean(config.optionEKey && chosen === config.optionEKey);
    const isBlank = !chosen;
    const isCorrect = Boolean(chosen && !isSkipE && chosen === q.answer);

    if (isCorrect) sectionWise[part].correct += 1;
    else if (isSkipE) sectionWise[part].optionE += 1;
    else if (isBlank) sectionWise[part].blank += 1;
    else sectionWise[part].wrong += 1;

    if (part === 'Part-I') {
      qTotal += 1;
      if (isCorrect) qCorrect += 1;
    } else {
      if (isCorrect) mCorrect += 1;
      else if (isSkipE) mOptionE += 1;
      else if (isBlank) mBlank += 1;
      else mIncorrect += 1;
    }
  });

  const neg = (mIncorrect * config.negativeMarkWrong) + (mBlank * config.negativeMarkBlankWithoutE);
  const meritMax = questions.length - qTotal;
  const meritScore = Number((mCorrect - neg).toFixed(2));
  const attemptedMerit = mCorrect + mIncorrect;
  const accuracy = attemptedMerit > 0 ? Number(((mCorrect / attemptedMerit) * 100).toFixed(1)) : 0;
  const attemptPct = meritMax > 0 ? Number(((attemptedMerit / meritMax) * 100).toFixed(1)) : 0;

  return {
    totalQuestions: questions.length,
    qualifyingCorrect: qCorrect,
    qualifyingTotal: qTotal,
    qualifyingPassed: qTotal > 0 ? qCorrect >= config.qualifyingMinCorrect : false,
    meritCorrect: mCorrect,
    meritIncorrect: mIncorrect,
    meritOptionE: mOptionE,
    meritBlank: mBlank,
    negativeDeducted: Number(neg.toFixed(2)),
    meritScore,
    meritMax,
    accuracyPercent: accuracy,
    attemptPercent: attemptPct,
    sectionWise,
  };
}

/** Shuffle A–D options while keeping Option (E) Not Attempted fixed and remapping the correct answer key. */
export function shuffleOptionsSafely<T extends { options: Record<OptionKey, string>; answer: string }>(
  q: T,
  rng: () => number = Math.random
): T {
  const keys: OptionKey[] = ['A', 'B', 'C', 'D'];
  const entries = keys.map((k) => ({ origKey: k, text: q.options[k] }));
  for (let i = entries.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [entries[i], entries[j]] = [entries[j], entries[i]];
  }
  const newOpts: Record<OptionKey, string> = { A: '', B: '', C: '', D: '', E: q.options.E || 'Not Attempted' };
  let newAns = q.answer;
  entries.forEach((entry, idx) => {
    const nk = keys[idx];
    newOpts[nk] = entry.text;
    if (entry.origKey === q.answer) newAns = nk;
  });
  return { ...q, options: newOpts, answer: newAns };
}
