import { describe, expect, it } from 'vitest';
import grammarData from '../../public/data/lessons/grammar.json';
import literatureData from '../../public/data/lessons/literature.json';
import matrixData from '../../public/data/textbook-chapter-matrix.json';
import { buildTopicPracticeUrl, classifyAcademicCallout } from '../../src/pages/StudyLessonPage';
import { buildLessonHtmlChunks } from '../../src/services/pdfService';
import { formattedInlineToHtml, stripInlineMarkers } from '../../src/utils/inlineFormat';
import type { LessonModuleData } from '../../src/types';

const grammar = grammarData as unknown as LessonModuleData;
const literature = literatureData as unknown as LessonModuleData;

describe('Digital Textbook Pilot & Separation Regressions', () => {
  it('never classifies Answer Key headings or MCQ key dumps as Reveal boxes', () => {
    expect(classifyAcademicCallout('Answer Key & Detailed Explanations')).toBeNull();
    expect(classifyAcademicCallout("1. GR03-Q01 → (B): 'Feels lonely' indicates negative meaning.")).toBeNull();
    expect(classifyAcademicCallout('Definition: An adverb modifies a verb, adjective, or clause.')?.kind).toBe('def');
    expect(classifyAcademicCallout('Quick Revision: MPT order applies after regular verbs.')?.kind).toBe('rev');
  });

  it('rebuilds grammar-04 cleanly without embedded MCQs, GR03 contamination, or Answer Keys', () => {
    const g4 = grammar.lessons.find((l) => l.id === 'grammar-04');
    expect(g4).toBeDefined();
    expect(g4!.title).toBe('Chapter 4: Adverbs & Inversion Rules');

    const serialized = JSON.stringify(g4!.blocks);
    expect(serialized).not.toMatch(/GR0[34]-Q\d+/);
    expect(serialized).not.toContain('Not Attempted');
    expect(serialized).not.toContain('Answer Key');
    expect(serialized).not.toContain('Chapter 3: Adjectives');

    expect(g4!.externalReferences && g4!.externalReferences.length).toBeGreaterThanOrEqual(2);
    expect(g4!.externalReferences!.some((r) => r.status === 'Verified' && r.url.startsWith('https://'))).toBe(true);
    for (const ref of g4!.externalReferences!) {
      expect(ref.url).toMatch(/^https?:\/\//);
      expect(['Verified', 'Unverified']).toContain(ref.status);
    }

    const practiceUrl = buildTopicPracticeUrl('grammar', g4!);
    expect(practiceUrl).toContain('section=grammar');
    expect(practiceUrl).toContain('topic=Adverbs');
  });

  it('renders grammar-02 Case & Ordering Rules as structured typed rule blocks with inline emphasis and PDF parity', () => {
    const g2 = grammar.lessons.find((l) => l.id === 'grammar-02');
    expect(g2).toBeDefined();

    const ruleBlocks = g2!.blocks.filter((b) => b.type === 'rule');
    expect(ruleBlocks.length).toBeGreaterThanOrEqual(6);

    const betweenRule = ruleBlocks.find((b) => b.type === 'rule' && b.id === 'g2-rule-02');
    expect(betweenRule && betweenRule.type === 'rule').toBe(true);
    if (betweenRule && betweenRule.type === 'rule') {
      expect(betweenRule.title).toContain('Object pronouns after prepositions');
      expect(betweenRule.examples?.some((e) => e.tone === 'correct' && e.text.includes('**me**'))).toBe(true);
      expect(betweenRule.examples?.some((e) => e.tone === 'incorrect' && e.text.includes('**I**'))).toBe(true);
      expect(betweenRule.hindi).toContain('between');
    }

    const letRule = ruleBlocks.find((b) => b.type === 'rule' && b.id === 'g2-rule-02b');
    expect(letRule && letRule.type === 'rule').toBe(true);

    // Safe inline HTML conversion escapes raw tags and converts emphasis without raw asterisks
    expect(formattedInlineToHtml('Use **me**, not <script> *I*')).toBe('Use <strong>me</strong>, not &lt;script&gt; <em>I</em>');
    expect(stripInlineMarkers('This stays between you and **me**.')).toBe('This stays between you and me.');

    // PDF chunks contain rendered <strong> and no raw ** markdown asterisks
    const chunks = buildLessonHtmlChunks(g2!);
    const htmlAll = chunks.join('\n');
    expect(htmlAll).toContain('<strong>me</strong>');
    expect(htmlAll).not.toContain('**me**');
    expect(htmlAll).not.toContain('Answer Key');
  });

  it('fixes generic bare module titles on first chapters', () => {
    const g1 = grammar.lessons.find((l) => l.id === 'grammar-01');
    expect(g1!.title).not.toBe('English Grammar');
    expect(g1!.title).toContain('Parts of Speech');

    const l1 = literature.lessons.find((l) => l.id === 'literature-01');
    expect(l1!.title).not.toBe('English Literature');
    expect(l1!.title).toContain('Old English');
  });

  it('validates textbook-chapter-matrix board metadata and separates series overviews', () => {
    const chapters = (matrixData as unknown as { chapters: Array<{ board: string; textbook: string; isSeriesOverview?: boolean; hasStandaloneNotes?: boolean }> }).chapters;
    const real = chapters.filter((c) => !c.isSeriesOverview);
    expect(real.length).toBe(207);
    const original187 = real.filter((c) => c.textbook !== 'Panorama I');
    expect(original187.length).toBe(187);
    expect(original187.every((c) => c.hasStandaloneNotes)).toBe(true);
    const mislabeledFirstFlight = real.filter((c) => c.textbook === 'First Flight' && c.board !== 'NCERT');
    expect(mislabeledFirstFlight.length).toBe(0);
    const mislabeledFlamingo = real.filter((c) => c.textbook === 'Flamingo' && c.board !== 'NCERT');
    expect(mislabeledFlamingo.length).toBe(0);
  });
});
