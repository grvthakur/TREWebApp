import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { contentService } from '../services/contentService';
import {
  DEFAULT_EXAM_CONFIG,
  PREPARATION_PHASES,
  fetchPublishedExamConfigs,
  type ExamConfiguration,
} from '../services/examConfigService';
import { db, getActiveDbUserId } from '../storage/db';
import { computeExamCountdown } from '../utils/timers';
import type { StudyDay } from '../types';

export const PlannerPage: React.FC = () => {
  const [days, setDays] = useState<StudyDay[]>([]);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [activeDay, setActiveDay] = useState(1);
  const plannerHoursKey = `tre_planner_daily_hours_${getActiveDbUserId() || 'guest'}`;
  const [dailyHours, setDailyHours] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(`tre_planner_daily_hours_${getActiveDbUserId() || 'guest'}`));
      return saved >= 1 && saved <= 16 ? saved : 8;
    } catch {
      return 8;
    }
  });
  const [examCfg, setExamCfg] = useState<ExamConfiguration>(DEFAULT_EXAM_CONFIG);
  const [timerSec, setTimerSec] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    contentService.getStudyPlan().then((d) => setDays(d.days)).catch(() => {});
    fetchPublishedExamConfigs()
      .then((list) => {
        const all = list.find((c) => c.teaching_level === 'all') ?? list[0];
        if (all) setExamCfg(all);
      })
      .catch(() => {});
    db.completed
      .where('kind')
      .equals('task')
      .toArray()
      .then((arr) => setDoneIds(new Set(arr.map((a) => a.id))));
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTimerSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const handleDailyHoursChange = (val: number) => {
    const clamped = Math.max(1, Math.min(16, val));
    setDailyHours(clamped);
    try {
      localStorage.setItem(plannerHoursKey, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const logTimer = async () => {
    if (timerSec < 60) return;
    const mins = Math.round(timerSec / 60);
    await db.studySessions.add({
      subject: effectiveDays.find((d) => d.day === activeDay)?.phase ?? 'General Study',
      durationMinutes: mins,
      date: new Date().toISOString().slice(0, 10),
      timestamp: Date.now(),
    });
    setRunning(false);
    setTimerSec(0);
    alert(`Logged ${mins} minutes to your study tracker!`);
  };

  const toggleTask = async (id: string) => {
    if (doneIds.has(id)) {
      await db.completed.delete(id);
      const n = new Set(doneIds);
      n.delete(id);
      setDoneIds(n);
    } else {
      await db.completed.put({ id, kind: 'task', completedAt: Date.now() });
      const n = new Set(doneIds);
      n.add(id);
      setDoneIds(n);
    }
  };

  const remainingDays = useMemo(() => {
    const targetDate = examCfg.preparation_target_date || examCfg.exam_date || '2027-04-24';
    const cd = computeExamCountdown(targetDate, null, Date.now());
    return cd ? cd.days : 0;
  }, [examCfg]);

  // Dynamically extend the 90-day base study plan up to remainingDays (e.g., D91..D114)
  // so the planner always covers the full countdown to the exam date.
  const effectiveDays = useMemo<StudyDay[]>(() => {
    if (days.length === 0) return [];
    const totalNeeded = Math.max(days.length, remainingDays);
    if (totalNeeded <= days.length) return days;
    const extras: StudyDay[] = [];
    const rotation = [
      {
        phase: 'Full-Length Mock Test & Error Analysis',
        track: 'Mock & Review',
        tasks: [
          { title: 'Attempt 1 Full-Length Mock Test (CBT or Full Paper Mode)', category: 'Mock Test', route: '/mocks', share: 0.4 },
          { title: 'Review every wrong & skipped question inside Mistake Notebook', category: 'Revision', route: '/revision', share: 0.35 },
          { title: 'Revise weak Grammar/Literature rules & vocab cards', category: 'Study', route: '/vocabulary', share: 0.25 },
        ],
      },
      {
        phase: 'Official PYQ Timed Practice & Trends',
        track: 'PYQ Mastery',
        tasks: [
          { title: 'Solve 1 Official BPSC PYQ Paper in Timed Exam Mode', category: 'PYQ', route: '/pyq', share: 0.4 },
          { title: 'Check high-weightage topics on PYQ Exam Trends', category: 'Strategy', route: '/pyq-trends', share: 0.2 },
          { title: 'Build a 50-Q Custom Test on Incorrect / Unattempted items', category: 'Practice', route: '/custom-test', share: 0.4 },
        ],
      },
      {
        phase: 'NCERT & Bihar SCERT Rapid Revision',
        track: 'Textbook Revision',
        tasks: [
          { title: 'Quick-Revise 4–5 NCERT / Bihar SCERT textbook chapters', category: 'Textbooks', route: '/textbooks', share: 0.45 },
          { title: 'Practise chapter-wise MCQs & verify Hindi summaries', category: 'Practice', route: '/topic-practice', share: 0.35 },
          { title: 'Revise daily Current Affairs & Bihar Special notes', category: 'Current Affairs', route: '/current-affairs', share: 0.2 },
        ],
      },
      {
        phase: 'Grammar, Literature & Speed Revision',
        track: 'Final Revision',
        tasks: [
          { title: 'Quick Revision mode on Grammar Rules & Common Traps', category: 'Grammar', route: '/study/grammar', share: 0.35 },
          { title: 'Revise English Literature timeline, authors & literary terms', category: 'Literature', route: '/study/literature', share: 0.35 },
          { title: '50-Q mixed speed drill in Book Mode (Instant Feedback)', category: 'Practice', route: '/topic-practice', share: 0.3 },
        ],
      },
    ];
    for (let d = days.length + 1; d <= totalNeeded; d++) {
      const slot = rotation[(d - days.length - 1) % rotation.length];
      extras.push({
        day: d,
        week: Math.ceil(d / 7),
        phase: slot.phase,
        track: slot.track,
        plannedHours: dailyHours,
        vocabTarget: 25,
        mcqTarget: 100,
        quizId: `daily-${String(((d - 1) % 90) + 1).padStart(2, '0')}`,
        tasks: slot.tasks.map((t, i) => ({
          id: `ext-d${d}-t${i + 1}`,
          title: t.title,
          category: t.category,
          route: t.route,
          hours: Number((dailyHours * t.share).toFixed(1)),
        })),
      });
    }
    return [...days, ...extras];
  }, [days, remainingDays, dailyHours]);

  const adaptive = useMemo(() => {
    const targetDate = examCfg.preparation_target_date || examCfg.exam_date || '2027-04-24';
    const availableHours = remainingDays * dailyHours;

    let totalTasks = 0;
    let completedTasks = 0;
    let remainingHours = 0;
    for (const d of effectiveDays) {
      for (const t of d.tasks) {
        totalTasks++;
        if (doneIds.has(t.id)) {
          completedTasks++;
        } else {
          remainingHours += t.hours;
        }
      }
    }
    const requiredPerDay = remainingDays > 0 ? Number((remainingHours / remainingDays).toFixed(1)) : remainingHours;
    const shortfallHours = Math.max(0, Number((remainingHours - availableHours).toFixed(1)));
    const pctDone = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return {
      targetDate,
      remainingDays,
      availableHours,
      totalTasks,
      completedTasks,
      remainingHours: Number(remainingHours.toFixed(1)),
      requiredPerDay,
      shortfallHours,
      pctDone,
    };
  }, [effectiveDays, doneIds, dailyHours, remainingDays, examCfg]);

  const cur = effectiveDays.find((d) => d.day === activeDay);
  const fmt = (s: number) =>
    `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Adaptive Study Planner — Target: 24 April 2027</h1>
          <p className="text-xs text-muted">
            Dynamically recalculated from <b>{adaptive.remainingDays}</b> remaining IST days &middot; Exam Window: 24–27 April 2027 (Tentative).
          </p>
        </div>
        <div className="card px-3.5 py-2 flex items-center gap-2.5">
          <span className="font-mono text-sm font-bold">{fmt(timerSec)}</span>
          <button onClick={() => setRunning((r) => !r)} className="btn-primary py-1 px-2.5 text-xs">
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button onClick={() => { setRunning(false); setTimerSec(0); }} className="btn-ghost py-1 px-2 text-xs">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button onClick={logTimer} disabled={timerSec < 60} className="btn-teal py-1 px-2.5 text-xs">
            Log
          </button>
        </div>
      </div>

      {/* Adaptive Summary & Daily Hours Control */}
      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="text-muted">Days Remaining (IST)</div>
            <div className="text-xl font-bold mt-0.5">{adaptive.remainingDays}</div>
          </div>
          <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="text-muted">Tasks Completed</div>
            <div className="text-xl font-bold mt-0.5 text-emerald-700 dark:text-emerald-400">
              {adaptive.completedTasks}/{adaptive.totalTasks} ({adaptive.pctDone}%)
            </div>
          </div>
          <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="text-muted">Remaining Workload</div>
            <div className="text-xl font-bold mt-0.5">{adaptive.remainingHours} hrs</div>
          </div>
          <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border-subtle)' }}>
            <label className="text-muted block">Your Daily Hours</label>
            <input
              type="number"
              min={1}
              max={16}
              value={dailyHours}
              onChange={(e) => handleDailyHoursChange(Number(e.target.value) || 8)}
              className="mt-1 w-20 rounded border px-2 py-0.5 font-bold text-sm"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            />
          </div>
        </div>

        {adaptive.shortfallHours > 0 ? (
          <div className="rounded-lg p-2.5 text-xs flex items-start gap-2 bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              At <b>{dailyHours} hrs/day</b> ({adaptive.availableHours} hrs available), you have a shortfall of{' '}
              <b>{adaptive.shortfallHours} hrs</b>. Increase daily study time to ~<b>{adaptive.requiredPerDay} hrs/day</b> or prioritize high-weightage topics and PYQs.
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-muted flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-teal-600" />
            <span>
              Pace needed to finish remaining tasks before 24 April 2027: <b>{adaptive.requiredPerDay} hrs/day</b> (fits comfortably inside your {dailyHours} hrs/day target). Completed tasks are always preserved.
            </span>
          </div>
        )}
      </div>

      {/* 4 Recommended Preparation Phases */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {PREPARATION_PHASES.map((ph) => (
          <div key={ph.id} className="card p-3.5 space-y-1 text-xs">
            <div className="font-bold text-teal-700 dark:text-teal-400">{ph.start} → {ph.end}</div>
            <div className="font-bold">{ph.title}</div>
            <p className="text-muted text-[11px] leading-snug">{ph.focus}</p>
          </div>
        ))}
      </div>

      {/* Day-by-Day Task List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-4 lg:col-span-1 max-h-[68vh] overflow-y-auto">
          <div className="grid grid-cols-5 gap-1.5">
            {effectiveDays.map((d) => {
              const allDone = d.tasks.every((t) => doneIds.has(t.id));
              return (
                <button
                  key={d.day}
                  onClick={() => setActiveDay(d.day)}
                  className={`rounded-lg py-2 text-xs font-bold border transition ${
                    activeDay === d.day
                      ? 'bg-navy-800 text-white border-navy-800'
                      : allDone
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  D{d.day}
                </button>
              );
            })}
          </div>
        </div>

        {cur && (
          <div className="card p-5 lg:col-span-2 space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Week {cur.week} &middot; {cur.track}
              </div>
              <h2 className="text-xl font-bold mt-0.5">Day {cur.day}: {cur.phase}</h2>
              <p className="text-xs text-muted mt-1">
                Planned Block: {cur.plannedHours} hrs &middot; {cur.vocabTarget} vocab words &middot; {cur.mcqTarget} MCQs
              </p>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {cur.tasks.map((t) => {
                const done = doneIds.has(t.id);
                return (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <button onClick={() => toggleTask(t.id)} className="flex items-center gap-2.5 text-left min-w-0">
                      <CheckCircle2 className={`w-5 h-5 shrink-0 ${done ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <div className="min-w-0">
                        <div className={`text-sm font-medium ${done ? 'line-through text-muted' : ''}`}>{t.title}</div>
                        <div className="text-[11px] text-muted">{t.category} &middot; {t.hours} h</div>
                      </div>
                    </button>
                    <Link to={t.route} className="btn-ghost py-1 px-3 text-xs shrink-0">Open</Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
