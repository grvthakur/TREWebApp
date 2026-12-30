import { describe, expect, it } from 'vitest';
import { classifyAcademicCallout, cleanDevanagariArtifacts } from '../../src/pages/StudyLessonPage';
import grammar from '../../public/data/lessons/grammar.json';
import literature from '../../public/data/lessons/literature.json';
import timeline from '../../public/data/lessons/timeline.json';
import terms from '../../public/data/lessons/terms.json';
import linguistics from '../../public/data/lessons/linguistics.json';
import pedagogy from '../../public/data/lessons/pedagogy.json';
import comprehension from '../../public/data/lessons/comprehension.json';
import comprehensionAdv from '../../public/data/lessons/comprehension-adv.json';
import revision from '../../public/data/lessons/revision.json';
import ncertScert from '../../public/data/lessons/ncert-scert.json';
import generalStudies from '../../public/data/lessons/general-studies.json';
import mathematics from '../../public/data/lessons/mathematics.json';
import biharCa from '../../public/data/lessons/bihar-ca.json';
import qualifying from '../../public/data/lessons/qualifying-language.json';
import examInfo from '../../public/data/lessons/exam-info.json';
import syllabusDetail from '../../public/data/lessons/syllabus-detail.json';
import type { LessonModuleData } from '../../src/types';

const ALL_MODULES = [
  grammar, literature, timeline, terms, linguistics, pedagogy,
  comprehension, comprehensionAdv, revision, ncertScert, generalStudies,
  mathematics, biharCa, qualifying, examInfo, syllabusDetail,
] as unknown as LessonModuleData[];

const VALID_TYPES = new Set(['h2', 'h3', 'p', 'hindi', 'list', 'table', 'rule', 'formula']);

describe('All 106 Lessons Crash-Safety & Callout Integrity', () => {
  it('handles null/undefined text safely inside cleanDevanagariArtifacts', () => {
    expect(cleanDevanagariArtifacts(undefined)).toBe('');
    expect(cleanDevanagariArtifacts(null)).toBe('');
    expect(cleanDevanagariArtifacts('Beowulf')).toBe('Beowulf');
  });

  it('never turns bare heading-only callout paragraphs into duplicate empty cards', () => {
    expect(classifyAcademicCallout('Commonly Confused Facts & Exam Traps')).toBeNull();
    expect(classifyAcademicCallout('Verified Official BPSC PYQ Evidence')).toBeNull();
    expect(classifyAcademicCallout('Exam Trap')).toBeNull();
    expect(classifyAcademicCallout('Quick Revision')).toBeNull();
    expect(classifyAcademicCallout('Do NOT confuse Beowulf with Arthurian romances.')?.kind).toBe('trap');
  });

  it('verifies every block in all 16 modules / 106 lessons has a valid type and required fields', () => {
    let totalLessons = 0;
    const issues: string[] = [];

    for (const mod of ALL_MODULES) {
      for (const lesson of mod.lessons) {
        totalLessons += 1;
        if (!lesson.id || !lesson.title?.trim()) {
          issues.push(`Missing id/title in module ${mod.module}`);
        }
        if (!Array.isArray(lesson.blocks) || lesson.blocks.length === 0) {
          issues.push(`Empty blocks in ${lesson.id}`);
          continue;
        }
        lesson.blocks.forEach((b: unknown, idx: number) => {
          const blk = b as Record<string, unknown>;
          const t = String(blk?.type ?? '');
          if (!VALID_TYPES.has(t)) {
            issues.push(`Invalid block type "${t}" in ${lesson.id}[${idx}]`);
          } else if (['h2', 'h3', 'p', 'hindi'].includes(t) && typeof blk.text !== 'string') {
            issues.push(`Non-string text in ${lesson.id}[${idx}] (${t})`);
          } else if (t === 'list' && !Array.isArray(blk.items)) {
            issues.push(`Non-array items in ${lesson.id}[${idx}] (list)`);
          } else if (t === 'table' && (!Array.isArray(blk.headers) || !Array.isArray(blk.rows))) {
            issues.push(`Malformed table in ${lesson.id}[${idx}]`);
          }
        });
      }
    }

    expect(totalLessons).toBe(266);
    expect(issues).toEqual([]);
  });
});
