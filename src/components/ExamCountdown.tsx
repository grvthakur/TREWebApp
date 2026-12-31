import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, ExternalLink, FileText, Target } from 'lucide-react';
import {
  DEFAULT_EXAM_CONFIG,
  fetchPublishedExamConfigs,
  pickConfigForLevel,
  statusLabel,
  type ExamConfiguration,
} from '../services/examConfigService';
import { computeExamCountdown } from '../utils/timers';

interface Props {
  level?: string;
}

interface RingDef {
  id: string;
  label: string;
  value: string;
  progress: number; // 0..1
  strokeFrom: string;
  strokeTo: string;
  glow: string;
  isSeconds?: boolean;
}

const SIZE = 84;
const CENTER = SIZE / 2;
const RADIUS = 35;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function useActiveThemeKind(): 'dark' | 'sepia' | 'light' {
  const read = (): 'dark' | 'sepia' | 'light' => {
    if (typeof document === 'undefined') return 'light';
    const cls = document.documentElement.classList;
    if (cls.contains('dark')) return 'dark';
    if (cls.contains('sepia')) return 'sepia';
    return 'light';
  };
  const [kind, setKind] = useState<'dark' | 'sepia' | 'light'>(read);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => setKind(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => obs.disconnect();
  }, []);
  return kind;
}

export const ExamCountdown: React.FC<Props> = ({ level = 'all' }) => {
  const [cfg, setCfg] = useState<ExamConfiguration>(DEFAULT_EXAM_CONFIG);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  );
  const [view, setView] = useState<'countdown' | 'timeline'>('countdown');
  const themeKind = useActiveThemeKind();

  useEffect(() => {
    fetchPublishedExamConfigs()
      .then((list) => setCfg(pickConfigForLevel(list, level)))
      .catch(() => {});
  }, [level]);

  const targetDate = cfg.preparation_target_date || cfg.exam_date || null;
  const showCountdown =
    Boolean(targetDate) &&
    (cfg.announcement_status === 'tentative' ||
      cfg.announcement_status === 'officially_confirmed' ||
      cfg.announcement_status === 'rescheduled');

  useEffect(() => {
    if (!showCountdown) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    const onVis = () => {
      const hidden = document.visibilityState === 'hidden';
      setTabHidden(hidden);
      if (!hidden) setNowMs(Date.now());
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [showCountdown]);

  const cd = showCountdown ? computeExamCountdown(targetDate, null, nowMs) : null;
  const windowEndMs = cfg.exam_end_date
    ? new Date(`${cfg.exam_end_date}T23:59:59+05:30`).getTime()
    : null;
  const inExamWindow = Boolean(cd?.isExpired && windowEndMs && nowMs <= windowEndMs);
  const postExamWindow = Boolean(cd?.isExpired && (!windowEndMs || nowMs > windowEndMs));

  // Honest preparation timeline computed strictly from verified calendar_published_date -> targetDate (IST)
  const timeline = useMemo(() => {
    if (!targetDate) return null;
    const targetMs = new Date(`${targetDate}T00:00:00+05:30`).getTime();
    const remainingMs = Math.max(0, targetMs - nowMs);
    const totalHoursLeft = Math.floor(remainingMs / 3_600_000);
    const totalMinutesLeft = Math.floor(remainingMs / 60_000);

    const startIso = cfg.calendar_published_date || '2026-12-29';
    const startMs = new Date(`${startIso}T00:00:00+05:30`).getTime();
    const hasWindow = Number.isFinite(startMs) && Number.isFinite(targetMs) && targetMs > startMs;
    const totalSpanDays = hasWindow ? Math.max(1, Math.round((targetMs - startMs) / 86_400_000)) : null;
    const elapsedDays = hasWindow ? Math.max(0, Math.floor((nowMs - startMs) / 86_400_000)) : null;
    const elapsedPct = hasWindow
      ? Math.min(100, Math.max(0, ((nowMs - startMs) / (targetMs - startMs)) * 100))
      : null;

    return { startIso, totalSpanDays, elapsedDays, elapsedPct, totalHoursLeft, totalMinutesLeft };
  }, [cfg.calendar_published_date, targetDate, nowMs]);

  const palette = useMemo(() => {
    if (themeKind === 'dark') {
      return {
        days: ['#c4b5fd', '#a78bfa', 'rgba(167, 139, 250, 0.55)'],
        hours: ['#67e8f9', '#22d3ee', 'rgba(34, 211, 238, 0.55)'],
        minutes: ['#93c5fd', '#60a5fa', 'rgba(96, 165, 250, 0.55)'],
        seconds: ['#5eead4', '#2dd4bf', 'rgba(45, 212, 191, 0.58)'],
      };
    }
    if (themeKind === 'sepia') {
      return {
        days: ['#b45309', '#92400e', 'rgba(180, 83, 9, 0.35)'],
        hours: ['#d97706', '#a16207', 'rgba(217, 119, 6, 0.35)'],
        minutes: ['#9a6b2f', '#78350f', 'rgba(154, 107, 47, 0.32)'],
        seconds: ['#8f5d24', '#6b4218', 'rgba(143, 93, 36, 0.34)'],
      };
    }
    return {
      days: ['#8b5cf6', '#6d28d9', 'rgba(124, 58, 237, 0.36)'],
      hours: ['#06b6d4', '#0e7490', 'rgba(8, 145, 178, 0.36)'],
      minutes: ['#3b82f6', '#1d4ed8', 'rgba(37, 99, 235, 0.35)'],
      seconds: ['#14b8a6', '#0f766e', 'rgba(15, 118, 110, 0.36)'],
    };
  }, [themeKind]);

  const rings: RingDef[] = cd && !cd.isExpired
    ? [
        {
          id: 'days',
          label: 'Days',
          value: String(Math.max(0, cd.days)).padStart(2, '0'),
          progress: timeline?.totalSpanDays
            ? Math.min(1, Math.max(0, cd.days / timeline.totalSpanDays))
            : Math.min(1, Math.max(0, cd.days / 180)),
          strokeFrom: palette.days[0],
          strokeTo: palette.days[1],
          glow: palette.days[2],
        },
        {
          id: 'hours',
          label: 'Hours',
          value: String(Math.max(0, cd.hours)).padStart(2, '0'),
          progress: Math.min(1, Math.max(0, cd.hours / 24)),
          strokeFrom: palette.hours[0],
          strokeTo: palette.hours[1],
          glow: palette.hours[2],
        },
        {
          id: 'minutes',
          label: 'Min',
          value: String(Math.max(0, cd.minutes)).padStart(2, '0'),
          progress: Math.min(1, Math.max(0, cd.minutes / 60)),
          strokeFrom: palette.minutes[0],
          strokeTo: palette.minutes[1],
          glow: palette.minutes[2],
        },
        {
          id: 'seconds',
          label: 'Sec',
          value: String(Math.max(0, cd.seconds)).padStart(2, '0'),
          progress: Math.min(1, Math.max(0, cd.seconds / 60)),
          strokeFrom: palette.seconds[0],
          strokeTo: palette.seconds[1],
          glow: palette.seconds[2],
          isSeconds: true,
        },
      ]
    : [];

  return (
    <section
      aria-label={`${cfg.exam_name} ${cfg.exam_year} Examination Countdown`}
      className={`orbital-countdown h-full p-3.5 sm:px-5 sm:py-3.5 flex flex-col justify-between gap-2 ${tabHidden ? 'orbital-paused' : ''}`}
    >
      <div className="orbital-aurora" aria-hidden="true" />

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg orbital-surface-pill shrink-0">
            <CalendarDays className="w-3.5 h-3.5 text-violet-600 dark:text-violet-300" />
          </span>
          <span className="text-xs font-extrabold uppercase tracking-wider truncate">
            {cfg.exam_name} — {cfg.exam_year}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="orbital-surface-pill inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold">
            <span
              className="orbital-pulse-dot w-1.5 h-1.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  themeKind === 'dark' ? '#2dd4bf' : themeKind === 'sepia' ? '#b45309' : '#0f766e',
              }}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">
              {statusLabel(cfg.announcement_status)}
            </span>
          </span>
        </div>
      </div>

      {/* Main Content */}
      {cd && !cd.isExpired ? (
        <div className="relative z-10 space-y-2">
          {/* Compact View Switcher */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] orbital-muted font-medium">
              {view === 'countdown' ? 'Live IST Orbital Timer' : 'Calendar Window Progress'}
            </span>
            <div
              role="tablist"
              aria-label="Countdown view mode"
              className="orbital-surface-pill inline-flex rounded-full p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === 'countdown'}
                onClick={() => setView('countdown')}
                className={`px-2 py-0.5 rounded-full transition ${
                  view === 'countdown'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'orbital-muted hover:opacity-90'
                }`}
              >
                Countdown
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'timeline'}
                onClick={() => setView('timeline')}
                className={`px-2 py-0.5 rounded-full transition ${
                  view === 'timeline'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'orbital-muted hover:opacity-90'
                }`}
              >
                Timeline
              </button>
            </div>
          </div>

          {view === 'countdown' ? (
            <div className="grid grid-cols-4 gap-2 sm:gap-4 items-center justify-items-center">
              {rings.map((ring) => {
                const clamped = Math.min(1, Math.max(0.015, ring.progress));
                const dashOffset = CIRCUMFERENCE * (1 - clamped);
                const angleDeg = clamped * 360 - 90;
                const gradId = `orb-grad-${ring.id}-${themeKind}`;
                return (
                  <div
                    key={ring.id}
                    className={`orbital-ring-card w-full ${ring.isSeconds ? 'orbital-seconds' : ''}`}
                    style={{ '--ring-glow': ring.glow } as React.CSSProperties}
                    title={`${ring.label}: ${ring.value}`}
                  >
                    <div className="relative w-full max-w-[74px] sm:max-w-[82px] aspect-square">
                      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-full overflow-visible" aria-hidden="true">
                        <defs>
                          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor={ring.strokeFrom} />
                            <stop offset="100%" stopColor={ring.strokeTo} />
                          </linearGradient>
                        </defs>
                        {/* Track */}
                        <circle
                          cx={CENTER}
                          cy={CENTER}
                          r={RADIUS}
                          fill="none"
                          strokeWidth="4.5"
                          className="orbital-ring-track"
                        />
                        {/* Active Arc */}
                        <circle
                          cx={CENTER}
                          cy={CENTER}
                          r={RADIUS}
                          fill="none"
                          stroke={`url(#${gradId})`}
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={CIRCUMFERENCE}
                          strokeDashoffset={dashOffset}
                          transform={`rotate(-90 ${CENTER} ${CENTER})`}
                          className="orbital-arc"
                        />
                        {/* Luminous Orbiting Tip Dot */}
                        <g
                          className="orbital-dot-group"
                          style={{
                            transform: `rotate(${angleDeg}deg)`,
                            transformOrigin: `${CENTER}px ${CENTER}px`,
                          }}
                        >
                          <circle cx={CENTER + RADIUS} cy={CENTER} r="3.2" fill={ring.strokeFrom} />
                          <circle cx={CENTER + RADIUS} cy={CENTER} r="1.4" fill="#ffffff" />
                        </g>
                      </svg>
                      {/* Center Readout */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                        <span
                          className="text-[15px] sm:text-[17px] font-extrabold font-mono tabular-nums tracking-tight"
                        >
                          {ring.value}
                        </span>
                        <span className="text-[11px] sm:text-[11px] orbital-muted font-bold uppercase tracking-wider mt-0.5 scale-[0.82] origin-center">
                          {ring.label}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl p-2.5 orbital-surface-pill space-y-2 animate-enter">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums">
                    {timeline?.totalHoursLeft.toLocaleString() ?? '—'}
                  </div>
                  <div className="text-[11px] orbital-muted uppercase font-semibold">Hours Left</div>
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums">
                    {timeline?.elapsedDays !== null && timeline?.elapsedDays !== undefined
                      ? `${timeline.elapsedDays}d`
                      : '—'}
                  </div>
                  <div className="text-[11px] orbital-muted uppercase font-semibold">Elapsed</div>
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums">
                    {timeline?.totalSpanDays !== null && timeline?.totalSpanDays !== undefined
                      ? `${timeline.totalSpanDays}d`
                      : '—'}
                  </div>
                  <div className="text-[11px] orbital-muted uppercase font-semibold">Window</div>
                </div>
              </div>
              {timeline?.elapsedPct !== null && timeline?.elapsedPct !== undefined && (
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full overflow-hidden bg-slate-400/20">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(2, timeline.elapsedPct)}%`,
                        background:
                          themeKind === 'sepia'
                            ? 'linear-gradient(90deg, #b45309, #d97706)'
                            : 'linear-gradient(90deg, #a78bfa, #22d3ee, #2dd4bf)',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] orbital-muted tabular-nums">
                    <span>Since 29 Dec 2026</span>
                    <span className="font-semibold">{timeline.elapsedPct.toFixed(1)}% elapsed</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : inExamWindow ? (
        <p className="relative z-10 text-xs font-semibold text-teal-700 dark:text-teal-300">
          Examination window is active (24–27 April 2027). Stay calm, revise key facts, and verify your admit card shift.
        </p>
      ) : postExamWindow || cfg.announcement_status === 'completed' ? (
        <p className="relative z-10 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          Examination window completed. {cfg.result_date ? `Expected result: by ${cfg.result_date}.` : ''}
        </p>
      ) : cfg.announcement_status === 'postponed' ? (
        <p className="relative z-10 text-xs font-semibold text-amber-700 dark:text-amber-300">
          Examination postponed. Countdown paused until revised official schedule is published.
        </p>
      ) : cfg.announcement_status === 'cancelled' ? (
        <p className="relative z-10 text-xs font-semibold text-rose-700 dark:text-rose-300">
          Examination cancelled. Check official BPSC announcements for updates.
        </p>
      ) : (
        <p className="relative z-10 text-xs orbital-muted">
          Official BPSC TRE 4.0 schedule: check official calendar updates.
        </p>
      )}

      {/* Compact 1-line Footer on wide screens */}
      <div className="relative z-10 pt-2 border-t border-indigo-500/15 dark:border-slate-500/20 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 orbital-muted">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Target className="w-3 h-3 shrink-0" />
            <b className="font-semibold">Window:</b>{' '}
            {cfg.exam_date && cfg.exam_end_date ? '24–27 Apr 2027' : cfg.exam_date || 'Pending'}
          </span>
          {cfg.advertisement_number && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <FileText className="w-3 h-3 shrink-0" />
              Advt. {cfg.advertisement_number}
            </span>
          )}
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="w-3 h-3 shrink-0" />
            Target: {targetDate === '2027-04-24' ? '24 Apr 2027' : targetDate} (IST)
          </span>
        </div>

        {cfg.official_notification_url && (
          <a
            href={cfg.official_notification_url}
            target="_blank"
            rel="noopener noreferrer"
            className="orbital-surface-pill inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold hover:opacity-90 transition shrink-0"
            style={{
              color:
                themeKind === 'dark' ? '#67e8f9' : themeKind === 'sepia' ? '#92400e' : '#0f766e',
            }}
          >
            <span>Official BPSC Calendar (29 Dec 2026)</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        )}
      </div>
    </section>
  );
};
