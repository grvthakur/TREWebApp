// Centralized Timer, Clock & Examination Countdown Utilities (pure, unit-testable)

export type ClockFormat = '12h' | '24h';
export type TimerWarningLevel = 'normal' | '30m' | '15m' | '5m' | '1m' | 'expired';

export interface ISTClockSnapshot {
  dateLine: string; // e.g., "Tuesday, 29 December 2026"
  timeLine: string; // e.g., "08:30:45 PM IST"
  weekday: string;
}

export function formatISTClock(now: Date = new Date(), format: ClockFormat = '12h', tz = 'Asia/Kolkata'): ISTClockSnapshot {
  const weekday = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'long' }).format(now);
  const datePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz, day: '2-digit', month: 'long', year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: format === '12h',
  }).format(now);
  return {
    weekday,
    dateLine: `${weekday}, ${datePart}`,
    timeLine: `${timePart.toUpperCase()} IST`,
  };
}

/** Auto-calculates weekday from an ISO date string (YYYY-MM-DD) without timezone drift. */
export function getWeekdayFromIsoDate(isoDate: string | null | undefined, tz = 'Asia/Kolkata'): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const dt = new Date(`${isoDate}T12:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'long' }).format(dt);
}

/** Calculates remaining seconds from an authoritative absolute deadline timestamp. Never negative. */
export function getRemainingSeconds(deadlineMs: number, nowMs: number = Date.now()): number {
  return Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
}

export function getTimerWarningLevel(remainingSeconds: number, totalSeconds = 9000): TimerWarningLevel {
  if (remainingSeconds <= 0) return 'expired';
  if (remainingSeconds <= 60) return '1m';
  if (remainingSeconds <= 300) return '5m';
  if (remainingSeconds <= 900) return '15m';
  if (totalSeconds >= 2400 && remainingSeconds <= 1800) return '30m';
  return 'normal';
}

export function formatHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isExpired: boolean;
}

export function computeExamCountdown(
  examDate: string | null | undefined,
  startTime: string | null | undefined,
  nowMs: number = Date.now(),
): CountdownBreakdown | null {
  if (!examDate || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return null;
  const hhmm = startTime && /^\d{2}:\d{2}/.test(startTime) ? startTime.slice(0, 5) : '00:00';
  const targetMs = new Date(`${examDate}T${hhmm}:00+05:30`).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
    totalMs: diff,
    isExpired: targetMs <= nowMs,
  };
}
