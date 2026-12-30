import { describe, expect, it } from 'vitest';
import { DEFAULT_EXAM_CONFIG, pickConfigForLevel, statusLabel } from '../../src/services/examConfigService';
import {
  computeExamCountdown,
  formatHMS,
  formatISTClock,
  getRemainingSeconds,
  getTimerWarningLevel,
  getWeekdayFromIsoDate,
} from '../../src/utils/timers';

describe('Exam Configuration & Centralized Timer System', () => {
  it('defaults to verified BPSC TRE 4.0 calendar (29 Dec 2026) with 24–27 April 2027 window and no invented shift time', () => {
    expect(DEFAULT_EXAM_CONFIG.exam_name).toBe('BPSC TRE 4.0');
    expect(DEFAULT_EXAM_CONFIG.exam_year).toBe(2027);
    expect(DEFAULT_EXAM_CONFIG.advertisement_number).toBe('15/2026');
    expect(DEFAULT_EXAM_CONFIG.exam_date).toBe('2027-04-24');
    expect(DEFAULT_EXAM_CONFIG.exam_end_date).toBe('2027-04-27');
    expect(DEFAULT_EXAM_CONFIG.preparation_target_date).toBe('2027-04-24');
    expect(DEFAULT_EXAM_CONFIG.total_vacancies).toBe(33320);
    expect(DEFAULT_EXAM_CONFIG.result_date).toBe('2027-07-30');
    expect(DEFAULT_EXAM_CONFIG.start_time).toBeNull();
    expect(DEFAULT_EXAM_CONFIG.announcement_status).toBe('tentative');
    expect(statusLabel('tentative')).toBe('Officially Announced (Tentative)');
  });

  it('auto-calculates weekday accurately in Asia/Kolkata', () => {
    expect(getWeekdayFromIsoDate('2026-12-29')).toBe('Tuesday');
    expect(getWeekdayFromIsoDate(null)).toBeNull();
    expect(getWeekdayFromIsoDate('invalid')).toBeNull();
  });

  it('formats live IST clock in both 12h and 24h formats', () => {
    const dt = new Date('2026-12-29T15:00:45Z'); // 20:30:45 IST
    const s12 = formatISTClock(dt, '12h');
    const s24 = formatISTClock(dt, '24h');
    expect(s12.weekday).toBe('Tuesday');
    expect(s12.timeLine).toContain('IST');
    expect(s24.timeLine).toContain('20:30:45');
  });

  it('computes countdown without ever returning negative values', () => {
    const future = new Date('2026-12-29T10:00:00+05:30').getTime();
    const cd = computeExamCountdown('2026-12-30', '10:00', future);
    expect(cd?.days).toBe(1);
    expect(cd?.hours).toBe(0);
    expect(cd?.isExpired).toBe(false);

    const past = computeExamCountdown('2026-12-01', '10:00', future);
    expect(past?.days).toBe(0);
    expect(past?.totalMs).toBe(0);
    expect(past?.isExpired).toBe(true);
  });

  it('selects level-specific exam config before falling back to common config', () => {
    const list = [
      DEFAULT_EXAM_CONFIG,
      { ...DEFAULT_EXAM_CONFIG, id: 'c-1112', teaching_level: '11-12' as const, exam_year: 2027 },
    ];
    expect(pickConfigForLevel(list, '11-12').id).toBe('c-1112');
    expect(pickConfigForLevel(list, '6-8').id).toBe('default-tre4-2026');
  });

  it('evaluates timer warning levels and absolute deadline remaining seconds', () => {
    expect(getRemainingSeconds(10000, 15000)).toBe(0);
    expect(getRemainingSeconds(70000, 10000)).toBe(60);
    expect(formatHMS(3665)).toBe('01:01:05');
    expect(getTimerWarningLevel(0)).toBe('expired');
    expect(getTimerWarningLevel(45)).toBe('1m');
    expect(getTimerWarningLevel(240)).toBe('5m');
    expect(getTimerWarningLevel(600)).toBe('15m');
    expect(getTimerWarningLevel(1500, 9000)).toBe('30m');
    expect(getTimerWarningLevel(5000, 9000)).toBe('normal');
  });
});
