import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, History, PlayCircle, RotateCcw } from 'lucide-react';
import { db, type ActiveMockState } from '../storage/db';
import type { MockAttempt } from '../types';

export const TestHistoryPage: React.FC = () => {
  const [mockAttempts, setMockAttempts] = useState<MockAttempt[]>([]);
  const [activeMocks, setActiveMocks] = useState<ActiveMockState[]>([]);
  const [practiceCount, setPracticeCount] = useState(0);
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COMPLETED' | 'IN_PROGRESS'>('ALL');

  useEffect(() => {
    Promise.all([db.mockAttempts.toArray(), db.activeMock.toArray(), db.attempts.count()])
      .then(([ma, am, pc]) => {
        setMockAttempts(ma.sort((a, b) => b.submittedAt - a.submittedAt));
        setActiveMocks(am);
        setPracticeCount(pc);
      })
      .catch(() => {});
  }, []);

  const filteredCompleted = useMemo(() => {
    if (statusFilter === 'IN_PROGRESS') return [];
    return mockAttempts.filter((a) => levelFilter === 'ALL' || a.level === levelFilter);
  }, [mockAttempts, levelFilter, statusFilter]);

  const showActive = statusFilter !== 'COMPLETED';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <History className="w-6 h-6 text-teal-600" /> Unified Test History
          </h1>
          <p className="text-xs text-muted">
            Completed Mock Attempts: <b>{mockAttempts.length}</b> &middot; Active / Incomplete: <b>{activeMocks.length}</b> &middot; Total Practice Responses Logged: <b>{practiceCount}</b>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/mocks" className="btn-teal py-1.5 px-3 text-xs">Full-Length Mocks</Link>
          <Link to="/custom-test" className="btn-ghost py-1.5 px-3 text-xs">Custom Test Builder</Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex flex-wrap gap-1">
          {(['ALL', '6-8', '9-10', '11-12'] as const).map((lv) => (
            <button key={lv} onClick={() => setLevelFilter(lv)} className={levelFilter === lv ? 'btn-primary py-1 px-2.5 text-xs' : 'btn-ghost py-1 px-2.5 text-xs'}>
              {lv === 'ALL' ? 'All Levels' : `Classes ${lv}`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1 ml-auto">
          {([
            ['ALL', 'All Status'],
            ['IN_PROGRESS', `In Progress (${activeMocks.length})`],
            ['COMPLETED', `Completed (${mockAttempts.length})`],
          ] as const).map(([st, lbl]) => (
            <button key={st} onClick={() => setStatusFilter(st)} className={statusFilter === st ? 'btn-teal py-1 px-2.5 text-xs' : 'btn-ghost py-1 px-2.5 text-xs'}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Active / Incomplete Attempts */}
      {showActive && activeMocks.length > 0 && (
        <div className="card p-4 space-y-2.5">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <PlayCircle className="w-4 h-4 text-amber-600" /> Incomplete / In-Progress Examinations ({activeMocks.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {activeMocks.map((a) => (
              <div key={a.mockId} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold">{a.mockId}</span>
                  <span className="text-muted ml-2">
                    Answered: {Object.keys(a.responses || {}).length} &middot; Started {new Date(a.startedAt).toLocaleString()}
                  </span>
                </div>
                <Link to={`/mocks/${a.mockId}`} className="btn-primary py-1 px-3 text-xs">Resume Exam</Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Completed Attempts Table */}
      {statusFilter !== 'IN_PROGRESS' && (
        <div className="card overflow-hidden">
          {filteredCompleted.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              No completed mock attempts match your filters yet.{' '}
              <Link to="/mocks" className="text-teal-700 dark:text-teal-400 font-semibold hover:underline">Start a Mock Test</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead style={{ backgroundColor: 'var(--elevated)' }}>
                  <tr>
                    <th className="p-3 text-left">Mock / Paper</th>
                    <th className="p-3 text-left">Level</th>
                    <th className="p-3 text-left">Submitted</th>
                    <th className="p-3 text-right">Merit Score</th>
                    <th className="p-3 text-right">C / W / B</th>
                    <th className="p-3 text-center">Qualifying</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {filteredCompleted.map((a, idx) => (
                    <tr key={a.id ?? idx}>
                      <td className="p-3 font-bold">{a.mockId}</td>
                      <td className="p-3">{a.level}</td>
                      <td className="p-3 text-muted">{new Date(a.submittedAt).toLocaleString()}</td>
                      <td className="p-3 text-right font-bold">{a.score.meritScore}/120</td>
                      <td className="p-3 text-right">
                        <span className="text-emerald-700 dark:text-emerald-400">{a.score.meritCorrect}</span> /{' '}
                        <span className="text-rose-700 dark:text-rose-400">{a.score.meritIncorrect}</span> /{' '}
                        <span className="text-muted">{a.score.meritBlank}</span>
                      </td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1 ${a.score.qualifyingPassed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                          {a.score.qualifyingPassed && <CheckCircle2 className="w-3 h-3" />}
                          {a.score.qualifyingCorrect}/30
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <Link to={`/mocks/${a.mockId}`} className="btn-ghost py-1 px-2.5 text-xs inline-flex items-center gap-1">
                          <RotateCcw className="w-3 h-3" /> Retake
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
