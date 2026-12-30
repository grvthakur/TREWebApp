import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, CheckCircle2, Clock, Layers, Pause, Play, RotateCcw, XCircle } from 'lucide-react';
import { contentService } from '../services/contentService';
import { db } from '../storage/db';
import { shuffleOptionsSafely } from '../utils/scoring';
import { formatHMS } from '../utils/timers';
import type { OptionKey, Question, QuestionSectionMeta } from '../types';

export const PracticePage: React.FC = () => {
  const [params] = useSearchParams();
  const [sections, setSections] = useState<QuestionSectionMeta[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('grammar');
  const [count, setCount] = useState(20);
  const [mode, setMode] = useState<'learning' | 'test'>('learning');
  const [session, setSession] = useState<Question[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, OptionKey>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [dailyQuizzes, setDailyQuizzes] = useState<{ id: string; day: number; title: string; questions: Question[] }[]>([]);
  const [weeklyTests, setWeeklyTests] = useState<{ id: string; week: number; title: string; questions: Question[] }[]>([]);
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [watchRunning, setWatchRunning] = useState(false);

  useEffect(() => {
    if (!session || submitted || !watchRunning) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [session, submitted, watchRunning]);

  useEffect(() => {
    if (session && !submitted) {
      setElapsedSec(0);
      setWatchRunning(true);
    } else {
      setWatchRunning(false);
    }
  }, [session, submitted]);

  useEffect(() => {
    contentService.getQuestionIndex().then((d) => setSections(d.sections)).catch(() => {});
    contentService.getQuizzes().then((d) => {
      setDailyQuizzes(d.dailyQuizzes);
      setWeeklyTests(d.weeklyTests);
      const qid = params.get('quiz');
      if (qid) {
        const dq = d.dailyQuizzes.find((x) => x.id === qid);
        if (dq) {
          setSession(dq.questions);
          setMode('learning');
          setIdx(0); setAnswers({}); setRevealed({}); setSubmitted(false);
        }
      }
    }).catch(() => {});
  }, [params]);

  const startCustom = async () => {
    setLoading(true);
    try {
      const qs = await contentService.getQuestionSection(selectedSlug);
      const shuffled = [...qs].sort(() => Math.random() - 0.5).slice(0, Math.min(count, qs.length))
        .map((q) => shuffleOptionsSafely(q));
      setSession(shuffled);
      setIdx(0); setAnswers({}); setRevealed({}); setSubmitted(false);
    } finally {
      setLoading(false);
    }
  };

  const startMistakeRevision = async () => {
    const wrong = await db.attempts.filter((a) => !a.isCorrect).toArray();
    const ids = new Set(wrong.map((w) => w.questionId));
    if (ids.size === 0) {
      alert('No mistakes logged yet! Attempt a practice quiz first.');
      return;
    }
    setLoading(true);
    try {
      const all: Question[] = [];
      for (const s of sections) {
        const qs = await contentService.getQuestionSection(s.slug);
        qs.forEach((q) => { if (ids.has(q.id)) all.push(q); });
      }
      setSession(all);
      setMode('learning');
      setIdx(0); setAnswers({}); setRevealed({}); setSubmitted(false);
    } finally {
      setLoading(false);
    }
  };

  const choose = async (q: Question, k: OptionKey) => {
    setAnswers((p) => ({ ...p, [idx]: k }));
    if (mode === 'learning') {
      setRevealed((p) => ({ ...p, [idx]: true }));
      const isCorrect = k !== 'E' && k === q.answer;
      await db.attempts.add({
        questionId: q.id, section: q.section, subtopic: q.subtopic,
        selected: k, correct: q.answer, isCorrect, timestamp: Date.now(), source: 'practice',
      });
    }
  };

  const finishTest = async () => {
    if (!session) return;
    setSubmitted(true);
    for (let i = 0; i < session.length; i++) {
      const q = session[i];
      const chosen = answers[i] ?? null;
      await db.attempts.add({
        questionId: q.id, section: q.section, subtopic: q.subtopic,
        selected: chosen, correct: q.answer, isCorrect: Boolean(chosen && chosen !== 'E' && chosen === q.answer),
        timestamp: Date.now(), source: 'practice',
      });
    }
  };

  const bookmarkQ = async (q: Question) => {
    await db.bookmarks.put({
      id: q.id, type: 'question', title: q.stem.slice(0, 80), route: '/practice', createdAt: Date.now(),
    });
    alert('Question bookmarked!');
  };

  if (session) {
    const q = session[idx];
    const chosen = answers[idx];
    const showAns = (mode === 'learning' && revealed[idx]) || submitted;
    const correctCnt = session.filter((it, i) => answers[i] && answers[i] !== 'E' && answers[i] === it.answer).length;

    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold">
            Question {idx + 1} of {session.length} &middot; <span style={{ color: 'var(--selected-border)' }} className="capitalize">{mode} Mode</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => bookmarkQ(q)} className="btn-ghost py-1 px-2.5 text-xs"><Bookmark className="w-3.5 h-3.5" /> Save</button>
            <button onClick={() => setSession(null)} className="btn-ghost py-1 px-2.5 text-xs"><RotateCcw className="w-3.5 h-3.5" /> Exit</button>
          </div>
        </div>

        {submitted && (
          <div className="callout-ok-theme">
            <b>Test Completed:</b> You scored <b>{correctCnt} / {session.length}</b> ({Math.round((correctCnt / session.length) * 100)}%). Every attempt has been logged to your analytics &amp; mistake notebook.
          </div>
        )}

        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted">
            <span className="badge-theme px-2 py-0.5 rounded">{q.sectionLabel}</span>
            <span>{q.subtopic}</span>
          </div>
          {!submitted && (
            <div className="flex items-center justify-end gap-2 text-xs font-mono text-muted">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <span className="tabular-nums">{formatHMS(elapsedSec)}</span>
              <button
                type="button"
                onClick={() => setWatchRunning((r) => !r)}
                className="btn-ghost py-0.5 px-2 text-[11px]"
                title={watchRunning ? 'Pause stopwatch' : 'Resume stopwatch'}
              >
                {watchRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            </div>
          )}
          <div className={`text-base font-semibold leading-relaxed ${/[\u0900-\u097F]/.test(q.stem) ? 'hindi' : ''}`}>{q.stem}</div>
          <div className="space-y-2">
            {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
              const txt = q.options[k] || (k === 'E' ? 'Not Attempted' : '');
              const isChosen = chosen === k;
              const isRight = k === q.answer;
              let cls = 'opt-btn';
              if (showAns && isRight) cls = 'opt-btn opt-btn-correct';
              else if (showAns && isChosen && !isRight) cls = 'opt-btn opt-btn-wrong';
              else if (isChosen) cls = 'opt-btn opt-btn-selected';
              return (
                <button
                  key={k}
                  disabled={showAns && mode === 'learning'}
                  onClick={() => choose(q, k)}
                  className={`${cls} ${/[\u0900-\u097F]/.test(txt) ? 'hindi' : ''}`}
                >
                  <span><b>({k})</b> {txt}</span>
                  {showAns && isRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  {showAns && isChosen && !isRight && <XCircle className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>
          {showAns && (
            <div className="card-elevated p-3.5 text-sm">
              <div className="font-bold" style={{ color: 'var(--correct-text)' }}>✓ Correct Answer: ({q.answer})</div>
              {q.explanation && <div className="mt-1"><b>Explanation:</b> {q.explanation}</div>}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button disabled={idx === 0} onClick={() => setIdx((i) => i - 1)} className="btn-ghost text-xs">Previous</button>
          {mode === 'test' && !submitted && idx === session.length - 1 ? (
            <button onClick={finishTest} className="btn-teal text-xs">Submit Test</button>
          ) : (
            <button disabled={idx === session.length - 1} onClick={() => setIdx((i) => i + 1)} className="btn-primary text-xs">Next Question</button>
          )}
        </div>
      </div>
    );
  }

  const totalQuestions = sections.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            Practice Centre ({totalQuestions > 0 ? totalQuestions.toLocaleString() : '0'} Unique MCQs)
          </h1>
          <p className="text-xs text-slate-500">Topic practice, mistake revision, custom tests, 90 daily quizzes, and 12 weekly sectional tests.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/topic-practice?section=${encodeURIComponent(selectedSlug)}`}
            className="btn-teal py-2 px-3.5 text-xs"
          >
            <Layers className="w-4 h-4" /> Topic-Wise Practice
          </Link>
          <Link to="/custom-test" className="btn-ghost py-2 px-3.5 text-xs">
            Custom Test Builder
          </Link>
        </div>
      </div>

      <div className="card p-5 flex flex-wrap items-center justify-between gap-4 border-l-4 border-teal-600">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
            Granular Drill Engine
          </div>
          <h2 className="text-base font-bold">Dedicated Topic-Wise &amp; Chapter-Wise Practice</h2>
          <p className="text-xs text-muted">
            Filter by Teaching Level (6–8, 9–10, 11–12), Subject, Topic, Chapter, and Unattempted / Mistakes Only status,
            with step-by-step solutions, official PYQ links, and full PDF export.
          </p>
        </div>
        <Link
          to={`/topic-practice?section=${encodeURIComponent(selectedSlug)}`}
          className="btn-primary text-xs shrink-0"
        >
          <Layers className="w-4 h-4" /> Launch Topic Practice &rarr;
        </Link>
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="text-base font-bold">Build a Custom Practice Session</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Subject Section</label>
            <select value={selectedSlug} onChange={(e) => setSelectedSlug(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-navy-900 px-3 py-2 text-sm">
              {sections.map((s) => <option key={s.slug} value={s.slug}>{s.label} ({s.count})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Question Count</label>
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-navy-900 px-3 py-2 text-sm">
              {[10, 20, 30, 50, 100].map((n) => <option key={n} value={n}>{n} Questions</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Practice Mode</label>
            <select value={mode} onChange={(e) => setMode(e.target.value as 'learning' | 'test')} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-navy-900 px-3 py-2 text-sm">
              <option value="learning">Learning Mode (instant answers)</option>
              <option value="test">Test Mode (answers at end)</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button onClick={startCustom} disabled={loading} className="btn-primary">{loading ? 'Loading...' : 'Start Practice Session'}</button>
          <button onClick={startMistakeRevision} disabled={loading} className="btn-teal">Mistake Revision Mode</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h2 className="text-base font-bold mb-3">Weekly Sectional Tests (12 × 30 Qs)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {weeklyTests.map((wt) => (
              <button key={wt.id} onClick={() => { setSession(wt.questions); setMode('test'); setIdx(0); setAnswers({}); setRevealed({}); setSubmitted(false); }} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-teal-600 text-left">
                {wt.title}
              </button>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="text-base font-bold mb-3">Daily Quizzes ({dailyQuizzes.length} of {dailyQuizzes.length})</h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-72 overflow-y-auto pr-1">
            {dailyQuizzes.map((dq) => (
              <button key={dq.id} onClick={() => { setSession(dq.questions); setMode('learning'); setIdx(0); setAnswers({}); setRevealed({}); setSubmitted(false); }} className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-2 text-xs font-semibold hover:border-teal-600">
                Day {dq.day}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
