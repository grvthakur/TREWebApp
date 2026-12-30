import { describe, expect, it } from 'vitest';
import { MOTIVATIONAL_QUOTES, getDailyQuote, getFreshQuote } from '../../src/data/quotes';
import { validateAvatarFile } from '../../src/pages/ProfilePage';
import {
  buildLessonPdf,
  buildQuestionsPdf,
  buildSyllabusPdf,
  buildVocabularyPdf,
} from '../../src/services/pdfService';

describe('V4.1 Features Unit Verification', () => {
  it('maintains a rich non-empty original motivational quote library', () => {
    expect(MOTIVATIONAL_QUOTES.length).toBeGreaterThanOrEqual(150);
    const ids = new Set(MOTIVATIONAL_QUOTES.map((q) => q.id));
    expect(ids.size).toBe(MOTIVATIONAL_QUOTES.length);
  });

  it('rotates fresh quotes without repeating recent history and gives stable daily quote', () => {
    const key = 'tre_test_quotes_v41';
    localStorage.removeItem(key);
    const first = getFreshQuote(key);
    const second = getFreshQuote(key);
    expect(first.id).not.toBe(second.id);
    expect(getDailyQuote('2026-12-29').id).toBe(getDailyQuote('2026-12-29').id);
  });

  it('validates profile avatar file types and 2 MB size cap', () => {
    expect(validateAvatarFile({ type: 'image/jpeg', size: 100_000 })).toBeNull();
    expect(validateAvatarFile({ type: 'image/png', size: 1_500_000 })).toBeNull();
    expect(validateAvatarFile({ type: 'image/webp', size: 2 * 1024 * 1024 })).toBeNull();
    expect(validateAvatarFile({ type: 'application/pdf', size: 50_000 })).toMatch(/JPEG/i);
    expect(validateAvatarFile({ type: 'image/jpeg', size: 3 * 1024 * 1024 })).toMatch(/2 MB/i);
  });

  it('generates valid real PDF documents via jsPDF (magic header %PDF-)', () => {
    const sylDoc = buildSyllabusPdf(
      [{
        id: 's1',
        subject: 'English Grammar',
        topic: 'Tenses & Concord',
        levels: ['6-8', '9-10', '11-12'],
        priority: 'High',
        status: 'Confirmed',
        lessonRoute: '/study/grammar',
        practiceSlug: 'grammar',
      }],
      'All_Levels',
    );
    expect(sylDoc.output('datauristring').length).toBeGreaterThan(200);
    expect(sylDoc.output().startsWith('%PDF-')).toBe(true);

    const lessonDoc = buildLessonPdf('Grammar', {
      id: 'l1',
      title: 'Chapter 1: Parts of Speech',
      module: 'grammar',
      levels: ['6-8', '9-10', '11-12'],
      readingMinutes: 10,
      blocks: [
        { type: 'h2', text: 'Overview' },
        { type: 'p', text: 'Eight fundamental parts of speech.' },
        { type: 'list', items: ['Noun', 'Pronoun', 'Verb'] },
        { type: 'table', headers: ['Part', 'Role'], rows: [['Noun', 'Names something']] },
      ],
    });
    expect(lessonDoc.output().startsWith('%PDF-')).toBe(true);

    const vocabDoc = buildVocabularyPdf(
      [{
        id: 'v1',
        word: 'Ubiquitous',
        category: 'General',
        letter: 'U',
        meaning: 'Present everywhere',
        hindi: 'सर्वव्यापी',
        synonyms: 'Omnipresent',
        antonyms: 'Rare',
        synAntRaw: 'Omnipresent / Rare',
        example: 'Smartphones are ubiquitous.',
      }],
      'Letter_U',
    );
    expect(vocabDoc.output().startsWith('%PDF-')).toBe(true);

    const qDoc = buildQuestionsPdf(
      'Sample Practice Paper',
      [{
        id: 'q1',
        section: 'grammar',
        sectionLabel: 'Grammar',
        levels: ['6-8'],
        part: 'Part-III',
        partLabel: 'English',
        subtopic: 'Concord',
        difficulty: 'Medium',
        stem: 'Neither of the boys ___ present.',
        options: { A: 'are', B: 'were', C: 'is', D: 'have', E: 'Not Attempted' },
        answer: 'C',
        explanation: 'Neither takes a singular verb.',
      }],
      true,
    );
    expect(qDoc.getNumberOfPages()).toBe(2);
    expect(qDoc.output().startsWith('%PDF-')).toBe(true);
  });
});
