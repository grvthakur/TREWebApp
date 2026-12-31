import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bookmark, CheckCircle2, Clock, RotateCcw, Trash2 } from 'lucide-react';
import { db, type BookmarkRecord, type NoteRecord } from '../storage/db';
import type { AttemptRecord } from '../types';

interface AggregatedMistake {
  questionId: string;
  section: string;
  subtopic: string;
  wrongCount: number;
  correctCount: number;
  lastSelected: string | null;
  correctAnswer: string;
  lastAttemptedAt: number;
  mastered: boolean;
}

export const RevisionBookmarksPage: React.FC = () => {
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [mistakeFilter, setMistakeFilter] = useState<'active' | 'repeated' | 'mastered' | 'all'>('active');
  const [activeTab, setActiveTab] = useState<'mistakes' | 'bookmarks' | 'notes' | 'scheduled'>('mistakes');

  const load = () => {
    db.bookmarks.toArray().then(setBookmarks);
    db.notes.toArray().then(setNotes);
    db.attempts.toArray().then(setAttempts);
  };
  useEffect(load, []);

  // Deduplicated Mistake Notebook + Weak Topic Identification (rule-based, min 3 attempts for weak topic flag)
  const { mistakes, weakTopics, dueReviewCount } = useMemo(() => {
    const byQ = new Map<string, AggregatedMistake>();
    const byTopic = new Map<string, { section: string; subtopic: string; unique: Set<string>; correct: number; wrong: number }>();

    const sorted = [...attempts].sort((a, b) => a.timestamp - b.timestamp);
    for (const a of sorted) {
      // Topic stats
      const tKey = `${a.section}::${a.subtopic}`;
      const ts = byTopic.get(tKey) || { section: a.section, subtopic: a.subtopic, unique: new Set<string>(), correct: 0, wrong: 0 };
      ts.unique.add(a.questionId);
      if (a.isCorrect) ts.correct++;
      else ts.wrong++;
      byTopic.set(tKey, ts);

      // Mistake aggregation (preserve history even once mastered)
      const existing = byQ.get(a.questionId);
      if (!a.isCorrect || existing) {
        const next: AggregatedMistake = existing || {
          questionId: a.questionId,
          section: a.section,
          subtopic: a.subtopic,
          wrongCount: 0,
          correctCount: 0,
          lastSelected: a.selected,
          correctAnswer: a.correct,
          lastAttemptedAt: a.timestamp,
          mastered: false,
        };
        if (a.isCorrect) next.correctCount++;
        else next.wrongCount++;
        next.lastSelected = a.selected;
        next.lastAttemptedAt = a.timestamp;
        next.mastered = a.isCorrect && next.correctCount >= 1;
        byQ.set(a.questionId, next);
      }
    }

    const mistakeList = Array.from(byQ.values()).sort((a, b) => b.lastAttemptedAt - a.lastAttemptedAt);
    const weakList = Array.from(byTopic.values())
      .map((t) => {
        const total = t.correct + t.wrong;
        const acc = total ? Math.round((t.correct / total) * 100) : 0;
        return { ...t, total, uniqueCount: t.unique.size, accuracy: acc };
      })
      .filter((t) => t.total >= 3 && t.accuracy < 65)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 8);

    const now = Date.now();
    const dueCount = mistakeList.filter((m) => !m.mastered && now - m.lastAttemptedAt >= 0).length;
    return { mistakes: mistakeList, weakTopics: weakList, dueReviewCount: dueCount };
  }, [attempts]);

  const visibleMistakes = useMemo(() => {
    if (mistakeFilter === 'active') return mistakes.filter((m) => !m.mastered);
    if (mistakeFilter === 'repeated') return mistakes.filter((m) => m.wrongCount >= 2);
    if (mistakeFilter === 'mastered') return mistakes.filter((m) => m.mastered);
    return mistakes;
  }, [mistakes, mistakeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Revision Centre, Mistakes &amp; Bookmarks</h1>
          <p className="text-xs text-muted">
            Deduplicated Mistake Notebook, rule-based Weak Topic Identification, and spaced revision queues.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/topic-practice?retryMistakes=1&autostart=1&mode=practice" className="btn-primary py-1.5 px-3 text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Retry All Mistakes
          </Link>
          <Link to="/custom-test" className="btn-teal py-1.5 px-3 text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Custom Mistake Test
          </Link>
        </div>
      </div>

      {/* Consolidated Revision Centre Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-2" style={{ borderColor: 'var(--border)' }}>
        {([
          ['mistakes', `Mistake Notebook (${mistakes.length})`],
          ['bookmarks', `Bookmarks (${bookmarks.length})`],
          ['notes', `Notes (${notes.length})`],
          ['scheduled', `Scheduled Revision (${dueReviewCount})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={activeTab === key ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Spaced Revision Queue Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="card p-3">
          <div className="text-muted flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-amber-600" /> Due for Revision</div>
          <div className="text-xl font-bold mt-1">{dueReviewCount}</div>
        </div>
        <div className="card p-3">
          <div className="text-muted flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Repeated Wrong (2+)</div>
          <div className="text-xl font-bold mt-1">{mistakes.filter((m) => m.wrongCount >= 2).length}</div>
        </div>
        <div className="card p-3">
          <div className="text-muted flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Mastered Mistakes</div>
          <div className="text-xl font-bold mt-1">{mistakes.filter((m) => m.mastered).length}</div>
        </div>
        <div className="card p-3">
          <div className="text-muted flex items-center gap-1"><Bookmark className="w-3.5 h-3.5 text-teal-600" /> Saved Bookmarks</div>
          <div className="text-xl font-bold mt-1">{bookmarks.length}</div>
        </div>
      </div>

      {/* Weak Topic Identification */}
      {(activeTab === 'mistakes' || activeTab === 'scheduled') && (
      <div className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" /> Identified Weak Topics (Min. 3 Attempts, &lt;65% Accuracy)
          </h2>
        </div>
        {weakTopics.length === 0 ? (
          <p className="text-xs text-muted">
            No weak topics flagged yet — solve at least 3 questions in a topic to generate transparent rule-based weak-topic alerts.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {weakTopics.map((t) => (
              <div key={`${t.section}-${t.subtopic}`} className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}>
                <div>
                  <div className="font-bold">{t.subtopic}</div>
                  <div className="text-muted">{t.section} &middot; {t.accuracy}% accuracy ({t.uniqueCount} unique Qs, {t.total} attempts)</div>
                </div>
                <div className="flex gap-1.5">
                  <Link to={`/topic-practice?section=${encodeURIComponent(t.section)}&topic=${encodeURIComponent(t.subtopic)}`} className="btn-teal py-1 px-2.5 text-[11px]">
                    Practise
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Deduplicated Mistake Notebook (all mistakes, continuous vertical scroll) */}
      {(activeTab === 'mistakes' || activeTab === 'scheduled') && (
      <div className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Mistake Notebook ({visibleMistakes.length} shown of {mistakes.length} Unique)</h2>
          <div className="flex flex-wrap gap-1">
            {([
              ['active', 'Needs Review'],
              ['repeated', 'Repeated (2+)'],
              ['mastered', 'Mastered'],
              ['all', 'All History'],
            ] as const).map(([v, l]) => (
              <button key={v} onClick={() => setMistakeFilter(v)} className={mistakeFilter === v ? 'btn-primary py-1 px-2.5 text-[11px]' : 'btn-ghost py-1 px-2.5 text-[11px]'}>{l}</button>
            ))}
          </div>
        </div>
        {visibleMistakes.length === 0 ? (
          <p className="text-xs text-muted">No mistakes in this view.</p>
        ) : (
          <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {visibleMistakes.map((m) => (
              <div key={m.questionId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div>
                    <b>{m.questionId}</b> <span className="text-muted">({m.section} &middot; {m.subtopic})</span>
                    {m.wrongCount >= 2 && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 font-semibold text-[11px]">
                        Wrong {m.wrongCount}×
                      </span>
                    )}
                    {m.mastered && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold text-[11px]">
                        Mastered
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted">
                    Last attempt: {new Date(m.lastAttemptedAt).toLocaleDateString()} &middot; Last pick:{' '}
                    <span className="text-rose-700 dark:text-rose-400">{m.lastSelected ?? 'Blank'}</span> &middot; Correct:{' '}
                    <b className="text-emerald-700 dark:text-emerald-400">{m.correctAnswer}</b>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Link to={`/topic-practice?retryIds=${encodeURIComponent(m.questionId)}&autostart=1&mode=practice`} className="btn-primary py-1 px-2.5 text-[11px]">
                    Retry Q
                  </Link>
                  <Link to={`/topic-practice?section=${encodeURIComponent(m.section)}&topic=${encodeURIComponent(m.subtopic)}`} className="btn-ghost py-1 px-2.5 text-[11px]">
                    Retry Topic
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Bookmarks & Notes */}
      {(activeTab === 'bookmarks' || activeTab === 'notes') && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {activeTab === 'bookmarks' && (
        <div className="card p-5 space-y-3 lg:col-span-2">
          <h2 className="text-base font-bold flex items-center gap-2"><Bookmark className="w-4 h-4 text-teal-700" /> Saved Bookmarks ({bookmarks.length})</h2>
          {bookmarks.length === 0 ? (
            <p className="text-xs text-muted">No bookmarks saved yet. Click &ldquo;Save&rdquo; on any lesson or question.</p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {bookmarks.map((b) => (
                <div key={b.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <Link to={b.route} className="font-medium hover:underline truncate">{b.title}</Link>
                  <button onClick={async () => { await db.bookmarks.delete(b.id); load(); }} aria-label="Remove bookmark" className="text-muted hover:text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {activeTab === 'notes' && (
        <div className="card p-5 space-y-3 lg:col-span-2">
          <h2 className="text-base font-bold">Personal Notes ({notes.length})</h2>
          {notes.length === 0 ? (
            <p className="text-xs text-muted">No personal notes yet. Add notes while reading any study chapter.</p>
          ) : (
            <div className="space-y-2.5">
              {notes.map((n) => (
                <div key={n.id} className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border)' }}>
                  <div className="font-bold">{n.title}</div>
                  <div className="mt-1 text-muted">{n.content}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </div>
      )}
    </div>
  );
};
