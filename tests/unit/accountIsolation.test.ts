import { describe, expect, it } from 'vitest';
import { getDbNameForUser } from '../../src/storage/db';
import { getLastSyncKey, isSyncStillValid, setSyncOwner } from '../../src/services/syncEngine';

describe('Cross-Account Data Isolation', () => {
  it('assigns strictly distinct IndexedDB names for guest, admin, student A, and student B', () => {
    const guestDb = getDbNameForUser(null);
    const adminDb = getDbNameForUser('17f00316-a14b-4eb2-b206-e197065a46a9');
    const studentADb = getDbNameForUser('aaaaaaaa-1111-2222-3333-444444444444');
    const studentBDb = getDbNameForUser('bbbbbbbb-1111-2222-3333-444444444444');

    expect(guestDb).toBe('TRE_English_Academy_DB_guest');
    expect(new Set([guestDb, adminDb, studentADb, studentBDb]).size).toBe(4);
  });

  it('scopes last-sync timestamps separately per user UUID', () => {
    expect(getLastSyncKey('uid-a')).not.toBe(getLastSyncKey('uid-b'));
  });

  it('immediately invalidates an in-flight sync generation when the active account changes', () => {
    const genA = setSyncOwner('uid-a');
    const genB = setSyncOwner('uid-b');
    expect(genB).toBeGreaterThan(genA);
    expect(isSyncStillValid(genA, 'uid-a')).toBe(false);
    expect(isSyncStillValid(genA, 'uid-b')).toBe(false);
    setSyncOwner(null);
    expect(isSyncStillValid(genB, 'uid-b')).toBe(false);
  });
});
