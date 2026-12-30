import { describe, expect, it } from 'vitest';
import { applyTheme, resolveEffectiveTheme } from '../../src/utils/theme';
import { validateQuestionRow } from '../../src/pages/AdminPage';

describe('Global Semantic Theme System', () => {
  it('resolves light, dark, and sepia modes accurately', () => {
    expect(resolveEffectiveTheme('light')).toBe('light');
    expect(resolveEffectiveTheme('dark')).toBe('dark');
    expect(resolveEffectiveTheme('sepia')).toBe('sepia');
  });

  it('applies theme class and data-theme attribute to document root', () => {
    const eff = applyTheme('dark');
    expect(eff).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    applyTheme('sepia');
    expect(document.documentElement.classList.contains('sepia')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});

describe('Admin Question Validation', () => {
  it('accepts a valid question row', () => {
    expect(validateQuestionRow({
      Question: 'He is ___ honest officer.',
      Option_A: 'a', Option_B: 'an', Option_C: 'the', Option_D: 'no article',
      Correct_Answer: 'B',
    })).toBeNull();
  });

  it('rejects missing stem, duplicate options, and invalid answer keys', () => {
    expect(validateQuestionRow({ Question: '', Option_A: 'a', Option_B: 'b', Option_C: 'c', Option_D: 'd', Correct_Answer: 'A' })).toMatch(/Missing question/i);
    expect(validateQuestionRow({ Question: 'Q?', Option_A: 'same', Option_B: 'same', Option_C: 'c', Option_D: 'd', Correct_Answer: 'A' })).toMatch(/Duplicate/i);
    expect(validateQuestionRow({ Question: 'Q?', Option_A: 'a', Option_B: 'b', Option_C: 'c', Option_D: 'd', Correct_Answer: 'Z' })).toMatch(/Invalid answer/i);
  });
});
