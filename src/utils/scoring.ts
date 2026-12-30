// Centralized BPSC TRE-4 Scoring Engine (Versioned Config)
// Verifies Option (E) = Not Attempted vs Blank penalty (-1/3) vs Wrong answer (-1/3)
import type { MockScoreBreakdown, OptionKey, Question } from '../types';

export const SCORING_CONFIG = {
  version: 'TRE4-2026.1',
  negativeMarkWrong: 1 / 3,
  negativeMarkBlankWithoutE: 1 / 3, // TRE-4 notice: blank without shading Option E incurs -1/3
  qualifyingMinCorrect: 9,          // Minimum 9/30 (30%) to qualify Part-I
  optionEKey: 'E' as OptionKey,
  ruleDisclosure:
    'Part-I (Q1–30) is qualifying (min 9/30). Part-II & Part-III (Q31–150) decide merit (120 marks). ' +
    'Wrong answers and blank responses without selecting Option (E) incur -1/3 penalty. ' +
    'Verify the latest official BPSC corrigendum before exam day.',
};

export function calculateMockScore(
  questions: Question[],
  responses: Record<number, OptionKey | undefined>,
  config = SCORING_CONFIG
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
    const part = q.part ?? (num <= 30 ? 'Part-I' : num <= 70 ? 'Part-II' : 'Part-III');
    if (!sectionWise[part]) {
      sectionWise[part] = { correct: 0, wrong: 0, optionE: 0, blank: 0, total: 0 };
    }
    sectionWise[part].total += 1;

    const chosen = responses[num];
    const isCorrect = Boolean(chosen && chosen !== config.optionEKey && chosen === q.answer);
    const isOptE = chosen === config.optionEKey;
    const isBlank = !chosen;

    if (isCorrect) sectionWise[part].correct += 1;
    else if (isOptE) sectionWise[part].optionE += 1;
    else if (isBlank) sectionWise[part].blank += 1;
    else sectionWise[part].wrong += 1;

    if (part === 'Part-I') {
      qTotal += 1;
      if (isCorrect) qCorrect += 1;
    } else {
      if (isCorrect) mCorrect += 1;
      else if (isOptE) mOptionE += 1;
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
    qualifyingPassed: qCorrect >= config.qualifyingMinCorrect,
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
