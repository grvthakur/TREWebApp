// Local-first IndexedDB persistence using Dexie
import Dexie, { type Table } from 'dexie';
import type { AttemptRecord, MockAttempt, OptionKey, UserProfile, VocabProgress } from '../types';

export interface BookmarkRecord {
  id: string;
  type: 'lesson' | 'question' | 'pyq' | 'vocab';
  title: string;
  route: string;
  createdAt: number;
}

export interface NoteRecord {
  id: string;
  targetId: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface CompletedItem {
  id: string;
  kind: 'lesson' | 'task' | 'revision' | 'syllabus';
  completedAt: number;
}

export interface StudySessionRecord {
  id?: number;
  subject: string;
  durationMinutes: number;
  date: string;
  timestamp: number;
}

export interface ActiveMockState {
  mockId: string;
  startedAt: number;
  deadlineAt: number;
  remainingSeconds: number;
  currentIndex: number;
  responses: Record<number, OptionKey>;
  reviewMarks: number[];
  visited: number[];
}

export interface SyncQueueItem {
  id?: number;
  entity: string;
  operation: 'upsert' | 'delete';
  payload: unknown;
  createdAt: number;
  retries: number;
}

export interface AdminContentRecord {
  id: string;
  kind: 'question' | 'lesson' | 'mock' | 'vocab' | 'current-affair';
  title: string;
  status: 'draft' | 'validated' | 'published' | 'archived';
  version: number;
  data: Record<string, unknown>;
  updatedAt: number;
  updatedBy: string;
}

export interface AuditLogRecord {
  id?: number;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
  actor: string;
  timestamp: number;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  profile?: UserProfile;
  attempts: AttemptRecord[];
  mockAttempts: MockAttempt[];
  bookmarks: BookmarkRecord[];
  notes: NoteRecord[];
  completed: CompletedItem[];
  vocabProgress: VocabProgress[];
  studySessions: StudySessionRecord[];
}

export function getDbNameForUser(userId: string | null | undefined): string {
  if (!userId) return 'TRE_English_Academy_DB_guest';
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `TRE_English_Academy_DB_u_${safe}`;
}

export class TreAcademyDB extends Dexie {
  profile!: Table<UserProfile, string>;
  attempts!: Table<AttemptRecord, number>;
  mockAttempts!: Table<MockAttempt, number>;
  bookmarks!: Table<BookmarkRecord, string>;
  notes!: Table<NoteRecord, string>;
  completed!: Table<CompletedItem, string>;
  vocabProgress!: Table<VocabProgress, string>;
  studySessions!: Table<StudySessionRecord, number>;
  activeMock!: Table<ActiveMockState, string>;
  syncQueue!: Table<SyncQueueItem, number>;
  adminContent!: Table<AdminContentRecord, string>;
  auditLogs!: Table<AuditLogRecord, number>;

  constructor(name = 'TRE_English_Academy_DB_guest') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      attempts: '++id, questionId, section, subtopic, isCorrect, timestamp, source',
      mockAttempts: '++id, mockId, level, submittedAt',
      bookmarks: 'id, type, createdAt',
      notes: 'id, targetId, updatedAt',
      completed: 'id, kind, completedAt',
      vocabProgress: 'vocabId, state, nextReview, favourite',
      studySessions: '++id, subject, date, timestamp',
      activeMock: 'mockId',
    });
    this.version(2).stores({
      profile: 'id',
      attempts: '++id, questionId, section, subtopic, isCorrect, timestamp, source',
      mockAttempts: '++id, mockId, level, submittedAt',
      bookmarks: 'id, type, createdAt',
      notes: 'id, targetId, updatedAt',
      completed: 'id, kind, completedAt',
      vocabProgress: 'vocabId, state, nextReview, favourite',
      studySessions: '++id, subject, date, timestamp',
      activeMock: 'mockId',
      syncQueue: '++id, entity, createdAt',
      adminContent: 'id, kind, status, updatedAt',
      auditLogs: '++id, entity, timestamp',
    });
  }
}

let activeDbUserId: string | null = null;
export let db = new TreAcademyDB(getDbNameForUser(null));

/** Switches the active IndexedDB instance to a strictly isolated per-user database UUID. */
export async function switchDatabaseToUser(userId: string | null): Promise<TreAcademyDB> {
  const nextUid = userId || null;
  if (activeDbUserId === nextUid) return db;
  try {
    db.close();
  } catch {
    // ignore close errors
  }
  activeDbUserId = nextUid;
  db = new TreAcademyDB(getDbNameForUser(nextUid));
  await db.open();
  return db;
}

export function getActiveDbUserId(): string | null {
  return activeDbUserId;
}

export const DEFAULT_PROFILE: UserProfile = {
  id: 'default',
  name: 'Student',
  levels: 'all',
  startDate: new Date().toISOString().slice(0, 10),
  dailyHours: 8,
  readingLang: 'en-hi',
  examDate: null,
  theme: 'light',
  fontSize: 16,
  onboarded: false,
};

export async function getOrCreateProfile(): Promise<UserProfile> {
  const existing = await db.profile.get('default');
  if (existing) return existing;
  await db.profile.put(DEFAULT_PROFILE);
  return DEFAULT_PROFILE;
}

export async function exportFullBackup(): Promise<BackupPayload> {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile: await db.profile.get('default'),
    attempts: await db.attempts.toArray(),
    mockAttempts: await db.mockAttempts.toArray(),
    bookmarks: await db.bookmarks.toArray(),
    notes: await db.notes.toArray(),
    completed: await db.completed.toArray(),
    vocabProgress: await db.vocabProgress.toArray(),
    studySessions: await db.studySessions.toArray(),
  };
}

export function validateBackupPayload(raw: unknown): raw is BackupPayload {
  if (!raw || typeof raw !== 'object') return false;
  const b = raw as Record<string, unknown>;
  return (
    typeof b.schemaVersion === 'number' &&
    Array.isArray(b.attempts) &&
    Array.isArray(b.mockAttempts) &&
    Array.isArray(b.bookmarks) &&
    Array.isArray(b.completed)
  );
}

export async function importFullBackup(payload: BackupPayload): Promise<void> {
  await db.transaction(
    'rw',
    [db.profile, db.attempts, db.mockAttempts, db.bookmarks, db.notes, db.completed, db.vocabProgress, db.studySessions],
    async () => {
      if (payload.profile) await db.profile.put(payload.profile);
      if (payload.attempts?.length) await db.attempts.bulkPut(payload.attempts);
      if (payload.mockAttempts?.length) await db.mockAttempts.bulkPut(payload.mockAttempts);
      if (payload.bookmarks?.length) await db.bookmarks.bulkPut(payload.bookmarks);
      if (payload.notes?.length) await db.notes.bulkPut(payload.notes);
      if (payload.completed?.length) await db.completed.bulkPut(payload.completed);
      if (payload.vocabProgress?.length) await db.vocabProgress.bulkPut(payload.vocabProgress);
      if (payload.studySessions?.length) await db.studySessions.bulkPut(payload.studySessions);
    }
  );
}

export async function resetAllProgress(): Promise<void> {
  await db.transaction(
    'rw',
    [db.attempts, db.mockAttempts, db.bookmarks, db.notes, db.completed, db.vocabProgress, db.studySessions, db.activeMock],
    async () => {
      await Promise.all([
        db.attempts.clear(),
        db.mockAttempts.clear(),
        db.bookmarks.clear(),
        db.notes.clear(),
        db.completed.clear(),
        db.vocabProgress.clear(),
        db.studySessions.clear(),
        db.activeMock.clear(),
      ]);
    }
  );
}
