import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Pause, Play, RotateCcw, SkipForward, Target } from 'lucide-react';
import { db } from '../storage/db';
import { formatHMS } from '../utils/timers';

type Phase = 'focus' | 'break';

const PRESETS = [
  { label: '25 / 5', focusMin: 25, breakMin: 5 },
  { label: '50 / 10', focusMin: 50, breakMin: 10 },
  { label: '90 / 15', focusMin: 90, breakMin: 15 },
];

export const FocusTimerPage: React.FC = () => {
  const [focusMin, setFocusMin] = useState(25);
  const [breakMin, setBreakMin] = useState(5);
  const [phase, setPhase] = useState<Phase>('focus');
  const [subject, setSubject] = useState('English Grammar');
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(25 * 60);
  const [todayMin, setTodayMin] = useState(0);
  const deadlineRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number | null>(null);

  const loadToday = async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const all = await db.studySessions.toArray();
    const mins = all
      .filter((s) => s.date === todayIso)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    setTodayMin(mins);
  };

  useEffect(() => {
    loadToday();
  }, []);

  const totalSec = (phase === 'focus' ? focusMin : breakMin) * 60;
  const pct = totalSec > 0 ? Math.max(0, Math.min(100, ((totalSec - remaining) / totalSec) * 100)) : 0;

  const logCompletedFocus = async (mins: number) => {
    if (mins <= 0) return;
    await db.studySessions.add({
      date: new Date().toISOString().slice(0, 10),
      durationMinutes: mins,
      subject: `${subject} (Focus Timer)`,
      timestamp: sessionStartRef.current ?? Date.now() - mins * 60_000,
    });
    loadToday();
  };

  useEffect(() => {
    if (!running) return;
    if (!deadlineRef.current) {
      deadlineRef.current = Date.now() + remaining * 1000;
      sessionStartRef.current = Date.now();
    }
    const tick = () => {
      const left = Math.max(0, Math.floor((deadlineRef.current! - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        setRunning(false);
        deadlineRef.current = null;
        if (phase === 'focus') {
          logCompletedFocus(focusMin);
          setPhase('break');
          setRemaining(breakMin * 60);
        } else {
          setPhase('focus');
          setRemaining(focusMin * 60);
        }
      }
    };
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase, focusMin, breakMin]);

  const toggleRun = () => {
    if (running) {
      if (deadlineRef.current) {
        setRemaining(Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000)));
        deadlineRef.current = null;
      }
      setRunning(false);
    } else {
      deadlineRef.current = Date.now() + remaining * 1000;
      if (!sessionStartRef.current) sessionStartRef.current = Date.now();
      setRunning(true);
    }
  };

  const reset = () => {
    setRunning(false);
    deadlineRef.current = null;
    sessionStartRef.current = null;
    setRemaining((phase === 'focus' ? focusMin : breakMin) * 60);
  };

  const skip = () => {
    setRunning(false);
    deadlineRef.current = null;
    const nextPhase: Phase = phase === 'focus' ? 'break' : 'focus';
    setPhase(nextPhase);
    setRemaining((nextPhase === 'focus' ? focusMin : breakMin) * 60);
  };

  const applyPreset = (f: number, b: number) => {
    setRunning(false);
    deadlineRef.current = null;
    setFocusMin(f);
    setBreakMin(b);
    setPhase('focus');
    setRemaining(f * 60);
  };

  const radius = 92;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-enter">
      <div>
        <h1 className="text-2xl font-bold">Pomodoro Focus Timer &amp; Daily Tracker</h1>
        <p className="text-xs text-muted">Deadline-accurate focus timer. Completed focus sessions log automatically to your daily study time.</p>
      </div>

      <div className="card p-6 flex flex-col items-center gap-5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => applyPreset(p.focusMin, p.breakMin)}
              className={focusMin === p.focusMin && breakMin === p.breakMin ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
            >
              {p.label} min
            </button>
          ))}
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="rounded-lg border px-2.5 py-1.5 text-xs">
            <option>English Grammar</option>
            <option>English Literature</option>
            <option>Vocabulary</option>
            <option>NCERT &amp; SCERT</option>
            <option>General Studies</option>
            <option>PYQ &amp; Revision</option>
          </select>
        </div>

        <div className="relative w-56 h-56 flex items-center justify-center">
          <svg className="w-56 h-56 -rotate-90" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r={radius} fill="none" stroke="var(--elevated)" strokeWidth="12" />
            <circle
              cx="110" cy="110" r={radius} fill="none"
              stroke={phase === 'focus' ? '#4f46e5' : '#0d9488'}
              strokeWidth="12" strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={offset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1">
              {phase === 'focus' ? <Target className="w-3.5 h-3.5 text-indigo-500" /> : <Coffee className="w-3.5 h-3.5 text-teal-500" />}
              {phase === 'focus' ? 'Focus Session' : 'Short Break'}
            </span>
            <span className="text-3xl font-bold font-mono tabular-nums mt-1">{formatHMS(remaining)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button onClick={toggleRun} className="btn-teal px-6 py-2.5">
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button onClick={reset} className="btn-ghost px-4 py-2.5">
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
          <button onClick={skip} className="btn-ghost px-4 py-2.5">
            <SkipForward className="w-4 h-4" /> Skip
          </button>
        </div>
      </div>

      <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-muted">Today&apos;s Tracked Study Time</div>
          <div className="text-xl font-bold">{Math.floor(todayMin / 60)}h {todayMin % 60}m</div>
        </div>
        <div className="text-xs text-muted max-w-sm">
          Browser notifications are optional. This timer uses an absolute deadline so it stays accurate even when switching tabs.
        </div>
      </div>
    </div>
  );
};
