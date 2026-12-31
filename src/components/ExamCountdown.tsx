import React, { useEffect, useState } from 'react';
import { CalendarDays, ExternalLink } from 'lucide-react';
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

export const ExamCountdown: React.FC<Props> = ({ level = 'all' }) => {
  const [cfg, setCfg] = useState<ExamConfiguration>(DEFAULT_EXAM_CONFIG);
  const [nowMs, setNowMs] = useState(() => Date.now());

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
    return () => window.clearInterval(t);
  }, [showCountdown]);

  // Countdown uses start of targetDate IST for preparation deadline (never claims midnight is official exam start time)
  const cd = showCountdown ? computeExamCountdown(targetDate, null, nowMs) : null;
  const windowEndMs = cfg.exam_end_date
    ? new Date(`${cfg.exam_end_date}T23:59:59+05:30`).getTime()
    : null;
  const inExamWindow = Boolean(cd?.isExpired && windowEndMs && nowMs <= windowEndMs);
  const postExamWindow = Boolean(cd?.isExpired && (!windowEndMs || nowMs > windowEndMs));

  return (
    <div className="card card-interactive p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
          <CalendarDays className="w-4 h-4" />
          <span>{cfg.exam_name} — {cfg.exam_year}</span>
        </div>
        <span className="badge-theme text-[11px] font-bold px-2 py-0.5 rounded-full">
          {statusLabel(cfg.announcement_status)}
        </span>
      </div>

      {cd && !cd.isExpired ? (
        <>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              [cd.days, 'Days'],
              [cd.hours, 'Hours'],
              [cd.minutes, 'Min'],
              [cd.seconds, 'Sec'],
            ].map(([val, lbl]) => (
              <div key={String(lbl)} className="rounded-lg py-2 px-1" style={{ backgroundColor: 'var(--elevated)' }}>
                <div className="text-lg font-bold font-mono tabular-nums">{String(val).padStart(2, '0')}</div>
                <div className="text-[11px] text-muted uppercase">{lbl}</div>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-muted space-y-0.5">
            <div>
              <b>Exam Window:</b>{' '}
              {cfg.exam_date && cfg.exam_end_date
                ? '24–27 April 2027'
                : cfg.exam_date || 'Pending'}{' '}
              {cfg.advertisement_number && <>&middot; Advt. {cfg.advertisement_number}</>}
            </div>
            <div>
              <b>Preparation Target:</b> {targetDate === '2027-04-24' ? '24 April 2027' : targetDate} (IST)
            </div>
          </div>
        </>
      ) : inExamWindow ? (
        <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
          Examination window is active (24–27 April 2027). Stay calm, revise key facts, and verify your admit card shift.
        </p>
      ) : postExamWindow || cfg.announcement_status === 'completed' ? (
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          Examination window completed. {cfg.result_date ? `Expected result: by ${cfg.result_date}.` : ''}
        </p>
      ) : cfg.announcement_status === 'postponed' ? (
        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
          Examination postponed. Countdown paused until revised official schedule is published.
        </p>
      ) : cfg.announcement_status === 'cancelled' ? (
        <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
          Examination cancelled. Check official BPSC announcements for updates.
        </p>
      ) : (
        <p className="text-xs text-muted">
          Official BPSC TRE 4.0 schedule: check official calendar updates.
        </p>
      )}

      {cfg.official_notification_url && (
        <a
          href={cfg.official_notification_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline"
        >
          Official BPSC Calendar (29 Dec 2026) <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
};
