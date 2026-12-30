import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PlayCircle, RotateCcw, Send, SlidersHorizontal } from 'lucide-react';
import { contentService } from '../services/contentService';
import { db } from '../storage/db';
import type { OptionKey, Question, QuestionSectionMeta } from '../types';

type SourceFilter = 'all' | 'practice' | 'incorrect' | 'unanswered' | 'bookmarked';
type TestMode = 'practice' | 'exam';

export const CustomTestPage: React.FC = () => {
  const [sections, setSections] = useState<QuestionSectionMeta[]>([]);
  const [level, setLevel] = useState<string>('ALL');
  const [selectedSection, setSelectedSection] = useState<string>('grammar');
  const [difficulty, setDifficulty] = useState<string>('ALL');
  const [source, setSource] = useState<SourceFilter>('all');
  const [count, setCount] = useState<number>(25);
  const [mode, setMode] = useState<TestMode>('practice');

  const [pool, setPool] = useState<Question[]>([]);
  const [attemptMap, setAttemptMap] = useState<Map<string, boolean>>(new Map());
  const [bookmarkIds, setBookmarkIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // Active generated test state
  const [activeQuestions, setActiveQuestions] = useState<Question[] | null>(null);
  const [responses, setResponses] = useState<Record<string, OptionKey>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    contentService.getQuestionIndex().then((qi) => setSections(qi.sections)).catch(() => {});
    Promise.all([db.attempts.toArray(), db.bookmarks.toArray()])
      .then(([atts, bms]) => {
        const latest = new Map<string, boolean>();
        const sorted = [...atts].sort((a, b) => a.timestamp - b.timestamp);
        for (const a of sorted) latest.set(a.questionId, a.isCorrect);
        setAttemptMap(latest);
        setBookmarkIds(new Set(bms.filter((b) => b.type === 'question' || b.type === 'pyq').map((b) => b.id)));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const loadPool = async () => {
      try {
        if (selectedSection === 'ALL') {
          const secs = sections.map((s) => s.slug);
          const qs = secs.length ? await contentService.getQuestionsBySections(secs) : [];
          if (active) setPool(qs);
        } else {
          const qs = await contentService.getQuestionSection(selectedSection);
          if (active) setPool(qs ?? []);
        }
      } catch {
        if (active) setPool([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPool();
    return () => {
      active = false;
    };
  }, [selectedSection, sections]);

  const matchingQuestions = useMemo(() => {
    const seen = new Set<string>();
    const out: Question[] = [];
    for (const q of pool) {
      if (seen.has(q.id)) continue;
      if (level !== 'ALL' && !q.levels?.includes(level)) continue;
      if (difficulty !== 'ALL' && (q.difficulty || '').toLowerCase() !== difficulty.toLowerCase()) continue;
      if (source === 'incorrect' && attemptMap.get(q.id) !== false) continue;
      if (source === 'unanswered' && attemptMap.has(q.id)) continue;
      if (source === 'bookmarked' && !bookmarkIds.has(q.id)) continue;
      seen.add(q.id);
      out.push(q);
    }
    return out;
  }, [pool, level, difficulty, source, attemptMap, bookmarkIds]);

  const startTest = () => {
    if (matchingQuestions.length === 0) return;
    // Shuffle deterministically without duplicates
    const copy = [...matchingQuestions];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setActiveQuestions(copy.slice(0, Math.min(count, copy.length)));
    setResponses({});
    setSubmitted(false);
  };

  const selectAnswer = async (q: Question, opt: OptionKey) => {
    if (submitted) return;
    if (mode === 'practice' && responses[q.id]) return; // lock first pick in instant practice mode
    setResponses((prev) => ({ ...prev, [q.id]: opt }));
    if (mode === 'practice') {
      await db.attempts.add({
        questionId: q.id,
        section: q.section,
        subtopic: q.subtopic || q.topic || q.section,
        selected: opt,
        correct: q.answer,
        isCorrect: opt === q.answer,
        timestamp: Date.now(),
        source: 'practice',
      });
    }
  };

  const submitExam = async () => {
    if (!activeQuestions || submitted) return;
    setSubmitted(true);
    const now = Date.now();
    const records = activeQuestions
      .filter((q) => responses[q.id] && responses[q.id] !== 'E')
      .map((q) => ({
        questionId: q.id,
        section: q.section,
        subtopic: q.subtopic || q.topic || q.section,
        selected: responses[q.id],
        correct: q.answer,
        isCorrect: responses[q.id] === q.answer,
        timestamp: now,
        source: 'practice' as const,
      }));
    if (records.length > 0) await db.attempts.bulkAdd(records).catch(() => {});
  };

  const summary = useMemo(() => {
    if (!activeQuestions) return null;
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    for (const q of activeQuestions) {
      const r = responses[q.id];
      if (!r || r === 'E') blank++;
      else if (r === q.answer) correct++;
      else wrong++;
    }
    const attempted = correct + wrong;
    const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0;
    return { total: activeQuestions.length, correct, wrong, blank, attempted, accuracy };
  }, [activeQuestions, responses]);

  if (activeQuestions) {
    return (
      <div className="space-y-4">
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3 sticky top-14 z-20">
          <div>
            <h1 className="text-lg font-bold">
              Custom {mode === 'exam' ? 'Exam' : 'Practice'} ({activeQuestions.length} Qs)
            </h1>
            <p className="text-xs text-muted">
              Answered: <b>{Object.keys(responses).length}</b> / {activeQuestions.length}
              {mode === 'practice' && ' · Instant Feedback Mode'}
              {mode === 'exam' && !submitted && ' · Answers hidden until Submit'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {mode === 'exam' && !submitted && (
              <button onClick={submitExam} className="btn-teal py-1.5 px-3 text-xs font-bold">
                <Send className="w-3.5 h-3.5" /> Submit Test
              </button>
            )}
            <button onClick={() => setActiveQuestions(null)} className="btn-ghost py-1.5 px-3 text-xs">
              <RotateCcw className="w-3.5 h-3.5" /> New Custom Test
            </button>
          </div>
        </div>

        {(submitted || (mode === 'practice' && summary && summary.attempted === summary.total)) && summary && (
          <div className="card p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
            <div><div className="text-muted">Total</div><div className="text-lg font-bold">{summary.total}</div></div>
            <div><div className="text-muted">Correct</div><div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{summary.correct}</div></div>
            <div><div className="text-muted">Incorrect</div><div className="text-lg font-bold text-rose-700 dark:text-rose-400">{summary.wrong}</div></div>
            <div><div className="text-muted">Unanswered</div><div className="text-lg font-bold">{summary.blank}</div></div>
            <div><div className="text-muted">Accuracy</div><div className="text-lg font-bold text-teal-700 dark:text-teal-400">{summary.accuracy}%</div></div>
          </div>
        )}

        <div className="space-y-3">
          {activeQuestions.map((q, i) => {
            const chosen = responses[q.id];
            const reveal = mode === 'practice' ? Boolean(chosen) : submitted;
            return (
              <article key={q.id} className="card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                  <span className="font-semibold">Q{i + 1} &middot; {q.section} &middot; {q.subtopic || q.topic}</span>
                  <span className="px-2 py-0.5 rounded badge-theme">{q.levels?.join(', ')}</span>
                </div>
                <p className="font-semibold text-sm leading-relaxed">{q.stem}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => {
                    const isSelected = chosen === k;
                    const isRight = q.answer === k;
                    let cls = 'opt-btn py-2 px-3 text-xs';
                    if (reveal) {
                      if (isRight) cls = 'opt-btn opt-btn-correct py-2 px-3 text-xs';
                      else if (isSelected && !isRight) cls = 'opt-btn opt-btn-wrong py-2 px-3 text-xs';
                    } else if (isSelected) {
                      cls = 'opt-btn opt-btn-selected py-2 px-3 text-xs';
                    }
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => selectAnswer(q, k)}
                        className={cls}
                      >
                        <span className="text-left"><b>({k})</b> {q.options[k]}</span>
                      </button>
                    );
                  })}
                </div>
                {reveal && (
                  <div className="rounded-lg p-3 text-xs border" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                    <div className="font-bold flex items-center gap-1.5 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Correct Answer: ({q.answer})
                    </div>
                    <p className="text-muted leading-relaxed">{q.explanation}</p>
                    {q.sourceRef && <div className="mt-1 text-[11px] text-muted">Source: {q.sourceRef}</div>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <SlidersHorizontal className="w-6 h-6 text-teal-600" /> Custom Test Builder
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Build duplicate-free personalized practice or timed exam sets from the verified canonical question bank.
          </p>
        </div>
        <Link to="/test-history" className="btn-ghost py-1.5 px-3 text-xs">View Test History</Link>
      </div>

      <div className="card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold">Teaching Level</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full rounded-lg border p-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <option value="ALL">All Levels (6–12)</option>
              <option value="6-8">Classes 6–8</option>
              <option value="9-10">Classes 9–10</option>
              <option value="11-12">Classes 11–12</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Subject / Section</span>
            <select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)} className="w-full rounded-lg border p-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <option value="ALL">All Subjects Mixed</option>
              {sections.map((s) => (
                <option key={s.slug} value={s.slug}>{s.label} ({s.count})</option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Question Source</span>
            <select value={source} onChange={(e) => setSource(e.target.value as SourceFilter)} className="w-full rounded-lg border p-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <option value="all">All Questions</option>
              <option value="unanswered">Previously Unanswered Only</option>
              <option value="incorrect">Previously Incorrect (Mistakes)</option>
              <option value="bookmarked">Bookmarked Questions Only</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Difficulty</span>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full rounded-lg border p-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <option value="ALL">Mixed Difficulty</option>
              <option value="easy">Easy</option>
              <option value="moderate">Moderate</option>
              <option value="hard">Difficult</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Question Count</span>
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full rounded-lg border p-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>{n} Questions</option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Mode</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as TestMode)} className="w-full rounded-lg border p-2" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
              <option value="practice">Instant Feedback Practice Mode</option>
              <option value="exam">Examination Mode (Answers at End)</option>
            </select>
          </label>
        </div>

        <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-sm">
            {loading ? (
              <span className="text-muted">Checking available questions...</span>
            ) : (
              <span>
                Available unique questions: <b>{matchingQuestions.length}</b>
                {matchingQuestions.length < count && matchingQuestions.length > 0 && (
                  <span className="text-amber-700 dark:text-amber-400 text-xs ml-2">
                    (Will generate {matchingQuestions.length} available questions without duplicates)
                  </span>
                )}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={loading || matchingQuestions.length === 0}
            onClick={startTest}
            className="btn-teal px-5 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            <PlayCircle className="w-4 h-4" /> Start Custom Test
          </button>
        </div>
      </div>
    </div>
  );
};
