import { describe, expect, it } from 'vitest';
import { validateBackupPayload } from '../../src/storage/db';

describe('Backup Validation', () => {
  it('accepts valid schemaVersion 1 backup payload', () => {
    expect(validateBackupPayload({
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      attempts: [], mockAttempts: [], bookmarks: [], notes: [],
      completed: [], vocabProgress: [], studySessions: [],
    })).toBe(true);
  });

  it('rejects malformed payloads', () => {
    expect(validateBackupPayload(null)).toBe(false);
    expect(validateBackupPayload({ foo: 'bar' })).toBe(false);
  });
});
