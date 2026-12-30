import { describe, expect, it } from 'vitest';
import {
  parseJsonQuestions,
  parseStructuredTxtQuestions,
  SAMPLE_JSON_TEMPLATE,
  SAMPLE_TXT_TEMPLATE,
} from '../../src/utils/bulkImportParser';

const DEFAULTS = { subject: 'grammar', level: 'all', topic: 'General', difficulty: 'Moderate' };

describe('Deterministic Bulk Question Import Parser', () => {
  it('parses structured TXT template accurately including Hindi explanations', () => {
    const res = parseStructuredTxtQuestions(SAMPLE_TXT_TEMPLATE, DEFAULTS);
    expect(res.total).toBe(2);
    expect(res.valid).toBe(2);
    expect(res.invalid).toBe(0);
    expect(res.duplicates).toBe(0);
    expect(res.items[0].answer).toBe('A');
    expect(res.items[1].hindiExplanation).toContain('Neither');
  });

  it('detects missing options, invalid answers, and duplicates within a batch', () => {
    const badTxt = `Q1. Who wrote Hamlet?
A. Shakespeare
B. Milton
C. Keats
D. Shelley
Answer: A

Q2. Who wrote Hamlet?
A. Shakespeare
B. Milton
C. Keats
D. Shelley
Answer: Z`;
    const res = parseStructuredTxtQuestions(badTxt, DEFAULTS);
    expect(res.total).toBe(2);
    expect(res.valid).toBe(1);
    expect(res.duplicates).toBe(1);
    expect(res.items[1].errors.length).toBeGreaterThanOrEqual(2);
  });

  it('parses JSON template with mock metadata and questions', () => {
    const res = parseJsonQuestions(SAMPLE_JSON_TEMPLATE, DEFAULTS);
    expect(res.total).toBe(1);
    expect(res.valid).toBe(1);
    expect(res.mockMeta?.title).toBe('Sample Revision Mock (Optional)');
    expect(res.mockMeta?.durationMinutes).toBe(30);
  });
});
