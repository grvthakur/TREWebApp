import { describe, expect, it } from 'vitest';
import { ACADEMIC_REFERENCES, getReferencesForModule } from '../../src/data/textbookReferences';

describe('Official Textbook & Literature Reference Register', () => {
  it('contains verified, unique, copyright-compliant references with HTTPS portal URLs', () => {
    expect(ACADEMIC_REFERENCES.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(ACADEMIC_REFERENCES.map((r) => r.id));
    expect(ids.size).toBe(ACADEMIC_REFERENCES.length);

    for (const r of ACADEMIC_REFERENCES) {
      expect(r.verifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.permissionNote.length).toBeGreaterThan(5);
      if (r.portalUrl) {
        expect(r.portalUrl.startsWith('https://')).toBe(true);
        // Ensure zero guessed direct PDF URLs for NCERT/SCERT
        if (r.category === 'ncert' || r.category === 'scert') {
          expect(r.portalUrl.endsWith('.pdf')).toBe(false);
        }
      }
    }
  });

  it('maps relevant references to NCERT/SCERT and Literature modules without forcing onto unrelated ones', () => {
    expect(getReferencesForModule('ncert-scert').length).toBeGreaterThanOrEqual(4);
    expect(getReferencesForModule('literature').length).toBeGreaterThanOrEqual(3);
    expect(getReferencesForModule('pedagogy').length).toBe(0);
  });
});
