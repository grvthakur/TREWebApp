import { db, getActiveDbUserId } from '../storage/db';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type { SyncState } from '../types';

export interface SyncReport {
  state: SyncState;
  lastSyncedAt: string | null;
  message: string;
}

// Generation guard: guarantees an in-flight async sync from a previous account
// can NEVER write into a newly authenticated account's local DB or cloud rows.
let syncGeneration = 0;
let currentOwnerUserId: string | null = null;

export function setSyncOwner(userId: string | null): number {
  syncGeneration += 1;
  currentOwnerUserId = userId;
  return syncGeneration;
}

export function isSyncStillValid(gen: number, expectedUserId: string): boolean {
  return gen === syncGeneration && currentOwnerUserId === expectedUserId && getActiveDbUserId() === expectedUserId;
}

export function getLastSyncKey(userId: string): string {
  return `tre_last_sync_${userId}`;
}

/** Local-first idempotent push sync strictly bound to the authenticated user's isolated DB. */
export async function runCloudSync(): Promise<SyncReport> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      state: 'local-only',
      lastSyncedAt: null,
      message: 'Local-Only Mode: configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to enable cloud sync.',
    };
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) {
    return {
      state: 'local-only',
      lastSyncedAt: null,
      message: 'Sign in to synchronize progress across devices.',
    };
  }

  // Strict guard: NEVER push if local IndexedDB is NOT scoped to this exact user UUID!
  if (getActiveDbUserId() !== user.id) {
    return {
      state: 'error',
      lastSyncedAt: localStorage.getItem(getLastSyncKey(user.id)),
      message: 'Sync aborted: active local database does not match signed-in account.',
    };
  }

  const gen = syncGeneration;
  if (!navigator.onLine) {
    return {
      state: 'offline',
      lastSyncedAt: localStorage.getItem(getLastSyncKey(user.id)),
      message: 'Offline: changes are safely stored in your account-isolated local DB and will sync when you reconnect.',
    };
  }

  try {
    const assertValid = () => {
      if (!isSyncStillValid(gen, user.id)) {
        throw new Error('SYNC_ABORTED_ACCOUNT_CHANGED');
      }
    };
    const assertOk = (label: string, res: { error?: { message?: string } | null } | null | undefined) => {
      if (res?.error) {
        throw new Error(`Sync failed for ${label}: ${res.error.message || 'Unknown error'}`);
      }
    };

    // 1. Push profile (only if user has initialized their own profile)
    assertValid();
    const profile = await db.profile.get('default');
    if (profile && profile.onboarded) {
      assertValid();
      assertOk('profiles', await supabase.from('profiles').upsert({
        user_id: user.id,
        display_name: profile.name,
        levels: profile.levels,
        start_date: profile.startDate,
        daily_hours: profile.dailyHours,
        reading_lang: profile.readingLang,
        exam_date: profile.examDate,
        theme: profile.theme,
        font_size: profile.fontSize,
        updated_at: new Date().toISOString(),
      }));
    }

    // 2. Push bookmarks
    assertValid();
    const bms = await db.bookmarks.toArray();
    if (bms.length) {
      assertValid();
      assertOk('bookmarks', await supabase.from('bookmarks').upsert(
        bms.map((b) => ({
          user_id: user.id,
          item_id: b.id,
          item_type: b.type,
          title: b.title,
          route: b.route,
        }))
      ));
    }

    // 3. Push notes
    assertValid();
    const notes = await db.notes.toArray();
    if (notes.length) {
      assertValid();
      assertOk('personal_notes', await supabase.from('personal_notes').upsert(
        notes.map((n) => ({
          user_id: user.id,
          note_id: n.id,
          target_id: n.targetId,
          title: n.title,
          content: n.content,
          updated_at: new Date(n.updatedAt).toISOString(),
        }))
      ));
    }

    // 4. Push completed lessons & planner tasks
    assertValid();
    const comp = await db.completed.toArray();
    const lessons = comp.filter((c) => c.kind === 'lesson');
    if (lessons.length) {
      assertValid();
      assertOk('lesson_progress', await supabase.from('lesson_progress').upsert(
        lessons.map((l) => ({
          user_id: user.id,
          lesson_id: l.id,
          status: 'completed',
          updated_at: new Date(l.completedAt).toISOString(),
        }))
      ));
    }
    const tasks = comp.filter((c) => c.kind === 'task');
    if (tasks.length) {
      assertValid();
      assertOk('planner_progress', await supabase.from('planner_progress').upsert(
        tasks.map((t) => ({
          user_id: user.id,
          task_id: t.id,
          completed: true,
          updated_at: new Date(t.completedAt).toISOString(),
        }))
      ));
    }

    // 5. Push vocabulary progress
    assertValid();
    const vp = await db.vocabProgress.toArray();
    if (vp.length) {
      assertValid();
      assertOk('vocabulary_progress', await supabase.from('vocabulary_progress').upsert(
        vp.map((v) => ({
          user_id: user.id,
          vocab_id: v.vocabId,
          state: v.state,
          interval_days: v.intervalDays,
          ease: v.ease,
          reps: v.reps,
          next_review: new Date(v.nextReview).toISOString(),
          favourite: v.favourite,
          updated_at: new Date().toISOString(),
        }))
      ));
    }

    // 6. Push mistake notebook
    assertValid();
    const wrong = await db.attempts.filter((a) => !a.isCorrect).toArray();
    if (wrong.length) {
      const mMap = new Map<string, { section: string; subtopic: string; last_selected: string | null; correct_answer: string; wrong_count: number; last_attempted_at: string }>();
      for (const w of wrong) {
        const prev = mMap.get(w.questionId);
        mMap.set(w.questionId, {
          section: w.section,
          subtopic: w.subtopic,
          last_selected: w.selected,
          correct_answer: w.correct,
          wrong_count: (prev?.wrong_count ?? 0) + 1,
          last_attempted_at: new Date(w.timestamp).toISOString(),
        });
      }
      assertValid();
      assertOk('mistake_notebook', await supabase.from('mistake_notebook').upsert(
        Array.from(mMap.entries()).map(([question_id, v]) => ({
          user_id: user.id,
          question_id,
          ...v,
          updated_at: new Date().toISOString(),
        }))
      ));
    }

    // 7. Push active mock session (deadline-based recovery across devices!)
    assertValid();
    const actives = await db.activeMock.toArray();
    for (const am of actives) {
      assertValid();
      assertOk('mock_attempts (active)', await supabase.from('mock_attempts').upsert({
        user_id: user.id,
        client_id: `active-${am.mockId}`,
        mock_id: am.mockId,
        mock_title: am.mockId,
        level: am.mockId.includes('11-12') ? '11-12' : am.mockId.includes('9-10') ? '9-10' : '6-8',
        status: 'in_progress',
        started_at: new Date(am.startedAt).toISOString(),
        deadline_at: new Date(am.deadlineAt).toISOString(),
        current_index: am.currentIndex,
        responses: am.responses,
        review_marks: am.reviewMarks,
        visited: am.visited,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,client_id' }));
    }

    // 8. Push submitted mock attempts & remove stale remote active rows for submitted mocks
    assertValid();
    const mAttempts = await db.mockAttempts.toArray();
    for (const ma of mAttempts) {
      assertValid();
      assertOk('mock_attempts (submitted)', await supabase.from('mock_attempts').upsert({
        user_id: user.id,
        client_id: `done-${ma.mockId}-${ma.submittedAt}`,
        mock_id: ma.mockId,
        mock_title: ma.mockTitle,
        level: ma.level,
        status: 'submitted',
        started_at: new Date(ma.submittedAt - ma.timeTakenSeconds * 1000).toISOString(),
        deadline_at: new Date(ma.submittedAt).toISOString(),
        submitted_at: new Date(ma.submittedAt).toISOString(),
        time_taken_seconds: ma.timeTakenSeconds,
        responses: ma.responses,
        review_marks: ma.reviewMarks,
        score_snapshot: ma.score,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,client_id' }));
      if (!actives.some((a) => a.mockId === ma.mockId)) {
        await supabase.from('mock_attempts').delete()
          .eq('user_id', user.id)
          .eq('client_id', `active-${ma.mockId}`);
      }
    }

    // 9. Push handwritten notebooks & pages (editable stroke JSON, strictly scoped per UUID)
    assertValid();
    try {
      const nbRaw = localStorage.getItem(`tre_handwritten_notebooks_${user.id}`);
      if (nbRaw) {
        const books = JSON.parse(nbRaw) as Array<{
          id: string; title: string; subject: string; updatedAt: number;
          pages: Array<{ id: string; paper: string; strokes: unknown[] }>;
        }>;
        for (const bk of books) {
          assertValid();
          await supabase.from('student_notebooks').upsert({
            id: bk.id,
            user_id: user.id,
            title: bk.title,
            subject: bk.subject,
            updated_at: new Date(bk.updatedAt || Date.now()).toISOString(),
          });
          if (bk.pages?.length) {
            assertValid();
            await supabase.from('notebook_pages').upsert(
              bk.pages.map((pg, idx) => ({
                id: pg.id,
                notebook_id: bk.id,
                user_id: user.id,
                page_order: idx,
                paper_style: pg.paper || 'ruled',
                strokes_json: pg.strokes || [],
                updated_at: new Date().toISOString(),
              }))
            );
          }
        }
      }
    } catch { /* non-fatal notebook sync */ }

    // 10. Push lesson highlight annotations (strictly scoped per UUID)
    assertValid();
    try {
      const prefix = `tre_lesson_ann_${user.id}_`;
      const annRows: Array<Record<string, unknown>> = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(prefix)) continue;
        const lessonId = k.slice(prefix.length);
        const list = JSON.parse(localStorage.getItem(k) || '[]') as Array<{
          id: string; blockIndex: number; kind: string; color: string; text: string; updatedAt: number;
        }>;
        for (const a of list) {
          annRows.push({
            id: a.id,
            user_id: user.id,
            lesson_id: lessonId,
            annotation_type: a.kind || 'highlight',
            color: a.color || '#fef08a',
            payload: { blockIndex: a.blockIndex, text: a.text || '' },
            updated_at: new Date(a.updatedAt || Date.now()).toISOString(),
          });
        }
      }
      if (annRows.length) {
        assertValid();
        await supabase.from('lesson_annotations').upsert(annRows);
      }
    } catch { /* non-fatal annotation sync */ }

    assertValid();
    const nowIso = new Date().toISOString();
    localStorage.setItem(getLastSyncKey(user.id), nowIso);
    return {
      state: 'synced',
      lastSyncedAt: nowIso,
      message: 'All progress synchronized securely to your account.',
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'SYNC_ABORTED_ACCOUNT_CHANGED') {
      return {
        state: 'local-only',
        lastSyncedAt: null,
        message: 'Previous account sync cancelled safely after account switch.',
      };
    }
    return {
      state: 'error',
      lastSyncedAt: localStorage.getItem(getLastSyncKey(user.id)),
      message: err instanceof Error ? err.message : 'Cloud sync failed; local data remains safe.',
    };
  }
}

export async function checkCurrentUserRole(): Promise<'student' | 'admin' | 'guest'> {
  if (!supabase) return 'guest';
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return 'guest';
  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();
  return roleRow?.role === 'admin' ? 'admin' : 'student';
}

/** Pulls authenticated user data from Supabase into THEIR isolated per-UUID IndexedDB. */
export async function pullCloudProgress(expectedGen?: number): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return;
  const gen = expectedGen ?? syncGeneration;
  if (!isSyncStillValid(gen, user.id)) return;

  const [prof, bms, notes, lProg, pProg, vProg, mAtt, nbs, nbPages, lAnns] = await Promise.all([
    supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('bookmarks').select('*').eq('user_id', user.id),
    supabase.from('personal_notes').select('*').eq('user_id', user.id),
    supabase.from('lesson_progress').select('*').eq('user_id', user.id),
    supabase.from('planner_progress').select('*').eq('user_id', user.id),
    supabase.from('vocabulary_progress').select('*').eq('user_id', user.id),
    supabase.from('mock_attempts').select('*').eq('user_id', user.id),
    supabase.from('student_notebooks').select('*').eq('user_id', user.id),
    supabase.from('notebook_pages').select('*').eq('user_id', user.id).order('page_order', { ascending: true }),
    supabase.from('lesson_annotations').select('*').eq('user_id', user.id),
  ]);

  // Abort if user switched accounts while network requests were in flight!
  if (!isSyncStillValid(gen, user.id)) return;

  if (prof.data) {
    await db.profile.put({
      id: 'default',
      name: prof.data.display_name || user.user_metadata?.display_name || user.email?.split('@')[0] || 'Student',
      levels: prof.data.levels || 'all',
      startDate: prof.data.start_date || new Date().toISOString().slice(0, 10),
      dailyHours: Number(prof.data.daily_hours) || 8,
      readingLang: prof.data.reading_lang || 'en-hi',
      examDate: prof.data.exam_date || null,
      theme: prof.data.theme || 'light',
      fontSize: Number(prof.data.font_size) || 16,
      onboarded: true,
    });
  } else {
    await db.profile.put({
      id: 'default',
      name: user.user_metadata?.display_name || user.email?.split('@')[0] || 'Student',
      levels: 'all',
      startDate: new Date().toISOString().slice(0, 10),
      dailyHours: 8,
      readingLang: 'en-hi',
      examDate: null,
      theme: 'light',
      fontSize: 16,
      onboarded: false,
    });
  }
  if (bms.data?.length) {
    await db.bookmarks.bulkPut(bms.data.map((b) => ({
      id: b.item_id, type: b.item_type, title: b.title, route: b.route,
      createdAt: new Date(b.created_at).getTime(),
    })));
  }
  if (notes.data?.length) {
    await db.notes.bulkPut(notes.data.map((n) => ({
      id: n.note_id, targetId: n.target_id, title: n.title, content: n.content,
      updatedAt: new Date(n.updated_at).getTime(),
    })));
  }
  if (lProg.data?.length) {
    await db.completed.bulkPut(lProg.data.map((l) => ({
      id: l.lesson_id, kind: 'lesson' as const,
      completedAt: new Date(l.updated_at).getTime(),
    })));
  }
  if (pProg.data?.length) {
    await db.completed.bulkPut(pProg.data.map((p) => ({
      id: p.task_id, kind: 'task' as const,
      completedAt: new Date(p.updated_at).getTime(),
    })));
  }
  if (vProg.data?.length) {
    await db.vocabProgress.bulkPut(vProg.data.map((v) => ({
      vocabId: v.vocab_id, state: v.state, intervalDays: Number(v.interval_days),
      ease: Number(v.ease), reps: Number(v.reps),
      nextReview: new Date(v.next_review).getTime(), favourite: Boolean(v.favourite),
    })));
  }
  if (mAtt.data?.length) {
    for (const ma of mAtt.data) {
      if (ma.status === 'in_progress') {
        const dl = new Date(ma.deadline_at).getTime();
        await db.activeMock.put({
          mockId: ma.mock_id,
          startedAt: new Date(ma.started_at).getTime(),
          deadlineAt: dl,
          remainingSeconds: Math.max(0, Math.floor((dl - Date.now()) / 1000)),
          currentIndex: Number(ma.current_index) || 0,
          responses: ma.responses || {},
          reviewMarks: ma.review_marks || [],
          visited: ma.visited || [1],
        });
      } else if (ma.score_snapshot) {
        await db.mockAttempts.put({
          mockId: ma.mock_id,
          mockTitle: ma.mock_title,
          level: ma.level,
          submittedAt: new Date(ma.submitted_at || ma.updated_at).getTime(),
          timeTakenSeconds: Number(ma.time_taken_seconds) || 0,
          responses: ma.responses || {},
          reviewMarks: ma.review_marks || [],
          score: ma.score_snapshot,
        });
      }
    }
  }
  if (nbs.data?.length) {
    try {
      const grouped = nbs.data.map((bk) => ({
        id: bk.id,
        title: bk.title,
        subject: bk.subject || 'English',
        updatedAt: new Date(bk.updated_at || Date.now()).getTime(),
        pages: (nbPages.data || [])
          .filter((pg) => pg.notebook_id === bk.id)
          .map((pg) => ({
            id: pg.id,
            paper: pg.paper_style || 'ruled',
            strokes: Array.isArray(pg.strokes_json) ? pg.strokes_json : [],
          })),
      }));
      if (isSyncStillValid(gen, user.id)) {
        localStorage.setItem(`tre_handwritten_notebooks_${user.id}`, JSON.stringify(grouped));
      }
    } catch { /* ignore */ }
  }
  if (lAnns.data?.length && isSyncStillValid(gen, user.id)) {
    try {
      const byLesson = new Map<string, Array<Record<string, unknown>>>();
      for (const a of lAnns.data) {
        const lid = String(a.lesson_id);
        const arr = byLesson.get(lid) || [];
        arr.push({
          id: a.id,
          blockIndex: Number((a.payload as { blockIndex?: number } | null)?.blockIndex ?? 0),
          kind: a.annotation_type || 'highlight',
          color: a.color || '#fef08a',
          text: String((a.payload as { text?: string } | null)?.text ?? ''),
          updatedAt: new Date(a.updated_at || Date.now()).getTime(),
        });
        byLesson.set(lid, arr);
      }
      for (const [lid, arr] of byLesson.entries()) {
        localStorage.setItem(`tre_lesson_ann_${user.id}_${lid}`, JSON.stringify(arr));
      }
    } catch { /* ignore */ }
  }
}
