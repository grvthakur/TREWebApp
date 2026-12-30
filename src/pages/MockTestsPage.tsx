import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  History,
  PlayCircle,
  RotateCcw,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import { db, type ActiveMockState } from '../storage/db';
import type { MockAttempt, MockData, MockMeta, OptionKey } from '../types';

function computeComparison(
  older: MockAttempt,
  newer: MockAttempt,
  mockData: MockData | null,
) {
  const scoreDiff = Number((newer.score.meritScore - older.score.meritScore).toFixed(2));
  const accOld =
    older.score.meritCorrect + older.score.meritIncorrect > 0
      ? Math.round((older.score.meritCorrect / (older.score.meritCorrect + older.score.meritIncorrect)) * 100)
      : 0;
  const accNew =
    newer.score.meritCorrect + newer.score.meritIncorrect > 0
      ? Math.round((newer.score.meritCorrect / (newer.score.meritCorrect + newer.score.meritIncorrect)) * 100)
      : 0;

  let fixed = 0;
  let repeatedMistakes = 0;
  let skippedNowAnswered = 0;
  let regressed = 0;

  if (mockData) {
    for (let i = 0; i < mockData.questions.length; i++) {
      const q = mockData.questions[i];
      const num = q.mockNo ?? i + 1;
      const a1 = older.responses[num] as OptionKey | undefined;
      const a2 = newer.responses[num] as OptionKey | undefined;
      const oldSkipped = !a1 || a1 === 'E';
      const newAnswered = Boolean(a2 && a2 !== 'E');
      const oldCorrect = a1 === q.answer;
      const newCorrect = a2 === q.answer;

      if (oldSkipped && newAnswered) skippedNowAnswered++;
      if (!oldSkipped && !oldCorrect && newCorrect) fixed++;
      if (!oldSkipped && !oldCorrect && !newCorrect && newAnswered) repeatedMistakes++;
      if (oldCorrect && !newCorrect && newAnswered) regressed++;
    }
  }

  return {
    scoreDiff,
    accOld,
    accNew,
    accDiff: accNew - accOld,
    fixed,
    repeatedMistakes,
    skippedNowAnswered,
    regressed,
  };
}

export const MockTestsPage: React.FC = () => {
  const [mocks, setMocks] = useState<MockMeta[]>([]);
  const [attempts, setAttempts] = useState<MockAttempt[]>([]);
  const [activeMap, setActiveMap] = useState<Record<string, ActiveMockState>>({});
  const [filter, setFilter] = useState('ALL');
  const [historyMock, setHistoryMock] = useState<MockMeta | null>(null);
  const [historyMockData, setHistoryMockData] = useState<MockData | null>(null);
  const [compareIds, setCompareIds] = useState<[number | null, number | null]>([null, null]);

  useEffect(() => {
    contentService.getMockIndex().then((d) => setMocks(d.mocks)).catch(() => {});
    db.mockAttempts.toArray().then(setAttempts).catch(() => {});
    db.activeMock
      .toArray()
      .then((rows) => {
        const next: Record<string, ActiveMockState> = {};
        for (const r of rows) next[r.mockId] = r;
        setActiveMap(next);
      })
      .catch(() => {});
  }, []);

  const filtered = filter === 'ALL' ? mocks : mocks.filter((m) => m.level === filter);

  const openHistory = (m: MockMeta, prev: MockAttempt[]) => {
    setHistoryMock(m);
    setHistoryMockData(null);
    const sorted = [...prev].sort((a, b) => a.submittedAt - b.submittedAt);
    if (sorted.length >= 2) {
      setCompareIds([sorted[0].id ?? 0, sorted[sorted.length - 1].id ?? sorted.length - 1]);
    } else {
      setCompareIds([null, null]);
    }
    contentService.getMock(m.id).then(setHistoryMockData).catch(() => {});
  };

  const historyList = useMemo(() => {
    if (!historyMock) return [];
    return attempts
      .filter((a) => a.mockId === historyMock.id)
      .sort((a, b) => a.submittedAt - b.submittedAt);
  }, [historyMock, attempts]);

  const compareResult = useMemo(() => {
    if (historyList.length < 2 || compareIds[0] === null || compareIds[1] === null) return null;
    const older = historyList.find((a, idx) => (a.id ?? idx) === compareIds[0]);
    const newer = historyList.find((a, idx) => (a.id ?? idx) === compareIds[1]);
    if (!older || !newer || older === newer) return null;
    const [first, second] = older.submittedAt <= newer.submittedAt ? [older, newer] : [newer, older];
    return { first, second, stats: computeComparison(first, second, historyMockData) };
  }, [historyList, compareIds, historyMockData]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Full-Length Mock Tests ({mocks.length})</h1>
          <p className="text-xs text-muted">
            150 Questions &middot; 2 Hours 30 Minutes &middot; Option (E) &amp; −1/3 Negative Marking &middot; Unlimited Independent Attempts
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[['ALL', `All (${mocks.length || 30})`], ['6-8', 'Classes 6–8'], ['9-10', 'Classes 9–10'], ['11-12', 'Classes 11–12']].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)} className={filter === v ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}>{l}</button>
          ))}
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap gap-2">
        <Link to="/custom-test" className="btn-ghost py-1.5 px-3 text-xs">
          <BarChart3 className="w-3.5 h-3.5" /> Custom Test Builder
        </Link>
        <Link to="/test-history" className="btn-ghost py-1.5 px-3 text-xs">
          <History className="w-3.5 h-3.5" /> Unified Test History ({attempts.length})
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((m) => {
          const prev = attempts
            .filter((a) => a.mockId === m.id)
            .sort((a, b) => a.submittedAt - b.submittedAt);
          const firstScore = prev.length ? prev[0].score.meritScore : null;
          const latestScore = prev.length ? prev[prev.length - 1].score.meritScore : null;
          const best = prev.length ? Math.max(...prev.map((a) => a.score.meritScore)) : null;
          const improvement =
            prev.length >= 2 && firstScore !== null && latestScore !== null
              ? Number((latestScore - firstScore).toFixed(2))
              : null;
          const active = activeMap[m.id];
          const answeredCount = active ? Object.keys(active.responses || {}).length : 0;

          return (
            <div key={m.id} className="card card-interactive p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold">
                  <span className="px-2 py-0.5 rounded badge-theme">{m.levelLabel}</span>
                  <div className="flex items-center gap-2">
                    {active && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 inline-flex items-center gap-1">
                        <PlayCircle className="w-3 h-3" /> In Progress ({answeredCount}/{m.totalQuestions})
                      </span>
                    )}
                    {best !== null && (
                      <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Best {best}/120
                      </span>
                    )}
                  </div>
                </div>
                <h2 className="text-base font-bold mt-2">{m.title}</h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted mt-1">
                  <span className="inline-flex items-center gap-1"><Timer className="w-3.5 h-3.5" /> {m.totalQuestions} Qs</span>
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {m.durationMinutes} min</span>
                  {prev.length > 0 && <span>Attempts: {prev.length}</span>}
                </div>

                {prev.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="rounded-lg p-1.5 text-center border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}>
                      <div className="text-muted">First</div>
                      <div className="font-bold">{firstScore}</div>
                    </div>
                    <div className="rounded-lg p-1.5 text-center border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}>
                      <div className="text-muted">Latest</div>
                      <div className="font-bold">{latestScore}</div>
                    </div>
                    <div className="rounded-lg p-1.5 text-center border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}>
                      <div className="text-muted">Change</div>
                      <div className={`font-bold ${improvement === null ? 'text-muted' : improvement >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                        {improvement === null ? '—' : `${improvement >= 0 ? '+' : ''}${improvement}`}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Link
                  to={`/mocks/${m.id}`}
                  className={`${active ? 'btn-primary' : 'btn-teal'} w-full py-2 text-xs`}
                >
                  {active ? (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" /> Resume Incomplete Attempt
                    </>
                  ) : prev.length ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" /> Start Attempt {prev.length + 1}
                    </>
                  ) : (
                    'Start Attempt 1'
                  )}
                </Link>
                {prev.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openHistory(m, prev)}
                    className="btn-ghost w-full py-1.5 text-xs"
                  >
                    <History className="w-3.5 h-3.5" />
                    Attempt History &amp; Compare ({prev.length})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Attempt History & Comparison Modal */}
      {historyMock && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setHistoryMock(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Attempt History and Comparison"
          >
            <div className="px-5 py-3.5 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h2 className="text-base font-bold">{historyMock.title} — Attempt History</h2>
                <p className="text-xs text-muted">
                  All {historyList.length} saved attempts are preserved independently without overwriting older snapshots.
                </p>
              </div>
              <button onClick={() => setHistoryMock(null)} className="btn-ghost p-1.5" aria-label="Close history modal">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Attempt rows */}
              <div className="overflow-x-auto border rounded-xl" style={{ borderColor: 'var(--border)' }}>
                <table className="w-full text-xs">
                  <thead style={{ backgroundColor: 'var(--elevated)' }}>
                    <tr>
                      <th className="p-2.5 text-left">Attempt</th>
                      <th className="p-2.5 text-left">Date</th>
                      <th className="p-2.5 text-right">Merit Score</th>
                      <th className="p-2.5 text-right">C / W / Blank</th>
                      <th className="p-2.5 text-center">Qualifying</th>
                      <th className="p-2.5 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {historyList.map((att, idx) => (
                      <tr key={att.id ?? idx}>
                        <td className="p-2.5 font-bold">Attempt {idx + 1}</td>
                        <td className="p-2.5 text-muted">{new Date(att.submittedAt).toLocaleString()}</td>
                        <td className="p-2.5 text-right font-bold">{att.score.meritScore}/120</td>
                        <td className="p-2.5 text-right">
                          <span className="text-emerald-700 dark:text-emerald-400">{att.score.meritCorrect}</span> /{' '}
                          <span className="text-rose-700 dark:text-rose-400">{att.score.meritIncorrect}</span> /{' '}
                          <span className="text-muted">{att.score.meritBlank}</span>
                        </td>
                        <td className="p-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded font-semibold ${att.score.qualifyingPassed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                            {att.score.qualifyingPassed ? `Pass (${att.score.qualifyingCorrect}/30)` : `Fail (${att.score.qualifyingCorrect}/30)`}
                          </span>
                        </td>
                        <td className="p-2.5 text-right text-muted">{Math.max(1, Math.round(att.timeTakenSeconds / 60))} min</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Side-by-side comparison */}
              {historyList.length >= 2 && (
                <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-teal-600" /> Compare Two Attempts (Repeated Questions)
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={compareIds[0] ?? ''}
                        onChange={(e) => setCompareIds([Number(e.target.value), compareIds[1]])}
                        className="rounded-lg border px-2 py-1"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        {historyList.map((a, i) => (
                          <option key={a.id ?? i} value={a.id ?? i}>Attempt {i + 1} ({a.score.meritScore})</option>
                        ))}
                      </select>
                      <span className="text-muted">vs</span>
                      <select
                        value={compareIds[1] ?? ''}
                        onChange={(e) => setCompareIds([compareIds[0], Number(e.target.value)])}
                        className="rounded-lg border px-2 py-1"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        {historyList.map((a, i) => (
                          <option key={a.id ?? i} value={a.id ?? i}>Attempt {i + 1} ({a.score.meritScore})</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {compareResult && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-center text-xs">
                      <div className="card p-2">
                        <div className="text-muted text-[11px]">Score Change</div>
                        <div className={`font-bold text-sm ${compareResult.stats.scoreDiff >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                          {compareResult.stats.scoreDiff >= 0 ? '+' : ''}{compareResult.stats.scoreDiff}
                        </div>
                      </div>
                      <div className="card p-2">
                        <div className="text-muted text-[11px]">Accuracy</div>
                        <div className={`font-bold text-sm ${compareResult.stats.accDiff >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                          {compareResult.stats.accOld}% → {compareResult.stats.accNew}%
                        </div>
                      </div>
                      <div className="card p-2">
                        <div className="text-muted text-[11px]">Fixed Mistakes</div>
                        <div className="font-bold text-sm text-emerald-700 dark:text-emerald-400">{compareResult.stats.fixed}</div>
                      </div>
                      <div className="card p-2">
                        <div className="text-muted text-[11px]">Repeated Wrong</div>
                        <div className="font-bold text-sm text-rose-700 dark:text-rose-400">{compareResult.stats.repeatedMistakes}</div>
                      </div>
                      <div className="card p-2">
                        <div className="text-muted text-[11px]">Skipped → Answered</div>
                        <div className="font-bold text-sm">{compareResult.stats.skippedNowAnswered}</div>
                      </div>
                      <div className="card p-2">
                        <div className="text-muted text-[11px]">Regressed</div>
                        <div className="font-bold text-sm text-amber-700 dark:text-amber-400">{compareResult.stats.regressed}</div>
                      </div>
                    </div>
                  )}
                  <p className="text-[11px] text-muted">
                    Note: Improvement above reflects repeated exposure to the same mock paper — balance with unseen mock papers to gauge true exam readiness.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
