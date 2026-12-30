import { supabase } from './supabaseClient';

export type AnnouncementStatus =
  | 'awaiting_announcement'
  | 'tentative'
  | 'officially_confirmed'
  | 'postponed'
  | 'rescheduled'
  | 'completed'
  | 'cancelled';

export interface ExamConfiguration {
  id: string;
  exam_name: string;
  exam_cycle: string;
  exam_year: number;
  notification_year?: number | null;
  advertisement_number?: string | null;
  total_vacancies?: number | null;
  title: string;
  description?: string | null;
  subject: string;
  teaching_level: 'all' | '6-8' | '9-10' | '11-12';
  exam_date?: string | null;
  exam_end_date?: string | null;
  preparation_target_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration_minutes?: number | null;
  reporting_time?: string | null;
  shift_label?: string | null;
  timezone: string;
  total_questions?: number | null;
  max_marks?: number | null;
  negative_marking?: string | null;
  exam_pattern?: string | null;
  application_open_date?: string | null;
  application_close_date?: string | null;
  admit_card_date?: string | null;
  result_date?: string | null;
  calendar_published_date?: string | null;
  official_notification_url?: string | null;
  official_syllabus_url?: string | null;
  important_instructions?: string | null;
  announcement_status: AnnouncementStatus;
  publication_status: 'draft' | 'published' | 'archived';
  updated_at?: string;
}

/**
 * Authoritative BPSC TRE 4.0 schedule verified from BPSC Examination Calendar
 * published 29 December 2026:
 * https://bpsc.bihar.gov.in/wp-content/uploads/2025/06/Calendar-AEDO-TRE_4.pdf
 * Exact teaching-level dates/shifts remain unspecified until BPSC publishes them.
 */
export const DEFAULT_EXAM_CONFIG: ExamConfiguration = {
  id: 'default-tre4-2026',
  exam_name: 'BPSC TRE 4.0',
  exam_cycle: 'TRE-4',
  exam_year: 2027,
  notification_year: 2026,
  advertisement_number: '15/2026',
  total_vacancies: 33320,
  title: 'BPSC TRE 4.0 English Teacher Recruitment Examination (Advt. 15/2026)',
  description:
    'Tentative exam window 24–27 April 2027 per official BPSC calendar dated 29 December 2026. Individual teaching-level dates and shifts are awaited.',
  subject: 'English',
  teaching_level: 'all',
  exam_date: '2027-04-24',
  exam_end_date: '2027-04-27',
  preparation_target_date: '2027-04-24',
  start_time: null,
  end_time: null,
  duration_minutes: 150,
  reporting_time: null,
  shift_label: null,
  timezone: 'Asia/Kolkata',
  total_questions: 150,
  max_marks: 150,
  negative_marking: '-1/3 on merit section (Part-II & III); 0 on Qualifying Part-I',
  exam_pattern: 'Part-I Language (30 Qs) + Part-II GS (40 Qs) + Part-III English (80 Qs)',
  result_date: '2027-07-30',
  calendar_published_date: '2026-12-29',
  official_notification_url: 'https://bpsc.bihar.gov.in/wp-content/uploads/2025/06/Calendar-AEDO-TRE_4.pdf',
  announcement_status: 'tentative',
  publication_status: 'published',
};

export const PREPARATION_PHASES = [
  {
    id: 'phase-1',
    title: 'Phase 1 — Comprehensive Syllabus Coverage',
    start: '2026-12-30',
    end: '2027-02-28',
    focus: 'Detailed academic study, foundational concepts, topic-wise practice & initial PYQ exposure.',
  },
  {
    id: 'phase-2',
    title: 'Phase 2 — Advanced Practice & PYQ Solving',
    start: '2027-03-01',
    end: '2027-03-31',
    focus: 'Complete remaining topics, advanced MCQs, official previous-year papers & weak-topic repair.',
  },
  {
    id: 'phase-3',
    title: 'Phase 3 — Full-Length Mock Tests & Revision',
    start: '2027-04-01',
    end: '2027-04-16',
    focus: 'Full Paper & CBT mock simulations, attempt comparisons, repeated mistakes & comprehensive revision.',
  },
  {
    id: 'phase-4',
    title: 'Phase 4 — Final Revision',
    start: '2027-04-17',
    end: '2027-04-23',
    focus: 'Key concepts, literary chronology, vocabulary, formulas, current affairs & weak areas before 24 Apr 2027.',
  },
] as const;

export async function fetchPublishedExamConfigs(): Promise<ExamConfiguration[]> {
  if (!supabase) return [DEFAULT_EXAM_CONFIG];
  const { data, error } = await supabase
    .from('exam_configurations')
    .select('*')
    .eq('publication_status', 'published')
    .order('exam_year', { ascending: false });
  if (error || !data || data.length === 0) return [DEFAULT_EXAM_CONFIG];

  // Ensure stale awaiting_announcement seed row upgrades seamlessly until migration 008 executes
  const normalized = (data as ExamConfiguration[]).map((row) => {
    if (
      row.id === 'default-tre4-2026' &&
      !row.exam_date &&
      row.announcement_status === 'awaiting_announcement'
    ) {
      return { ...DEFAULT_EXAM_CONFIG, ...row, ...DEFAULT_EXAM_CONFIG };
    }
    return {
      ...row,
      exam_end_date: row.exam_end_date ?? (row.exam_date === '2027-04-24' ? '2027-04-27' : null),
      preparation_target_date: row.preparation_target_date ?? row.exam_date ?? null,
      advertisement_number: row.advertisement_number ?? (row.exam_cycle === 'TRE-4' ? '15/2026' : null),
      total_vacancies: row.total_vacancies ?? (row.exam_cycle === 'TRE-4' ? 33320 : null),
      calendar_published_date: row.calendar_published_date ?? (row.exam_cycle === 'TRE-4' ? '2026-12-29' : null),
    };
  });
  return normalized;
}

export async function fetchAllExamConfigsAdmin(): Promise<ExamConfiguration[]> {
  if (!supabase) return [DEFAULT_EXAM_CONFIG];
  const { data, error } = await supabase
    .from('exam_configurations')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ExamConfiguration[];
}

export async function saveExamConfigAdmin(cfg: ExamConfiguration, action: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is required to save exam configurations.');
  const { data: sessionData } = await supabase.auth.getSession();
  const actor = sessionData.session?.user?.id ?? null;

  const { error } = await supabase.from('exam_configurations').upsert({
    ...cfg,
    updated_by: actor,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;

  await supabase.from('exam_configuration_history').insert({
    config_id: cfg.id,
    snapshot: cfg,
    action,
    actor,
  });
}

export function pickConfigForLevel(configs: ExamConfiguration[], level: string): ExamConfiguration {
  const exact = configs.find((c) => c.teaching_level === level);
  if (exact) return exact;
  return configs.find((c) => c.teaching_level === 'all') ?? configs[0] ?? DEFAULT_EXAM_CONFIG;
}

export function statusLabel(s: AnnouncementStatus): string {
  const map: Record<AnnouncementStatus, string> = {
    awaiting_announcement: 'Awaiting announcement',
    tentative: 'Officially Announced (Tentative)',
    officially_confirmed: 'Officially confirmed',
    postponed: 'Postponed',
    rescheduled: 'Rescheduled',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return map[s] ?? 'Awaiting announcement';
}
