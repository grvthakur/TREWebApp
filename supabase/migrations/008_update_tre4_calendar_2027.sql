-- Non-destructive migration: add official BPSC TRE 4.0 calendar metadata & update default row
-- Source: https://bpsc.bihar.gov.in/wp-content/uploads/2025/06/Calendar-AEDO-TRE_4.pdf (Published 29 Dec 2026)

ALTER TABLE public.exam_configurations
  ADD COLUMN IF NOT EXISTS advertisement_number TEXT,
  ADD COLUMN IF NOT EXISTS notification_year INTEGER,
  ADD COLUMN IF NOT EXISTS total_vacancies INTEGER,
  ADD COLUMN IF NOT EXISTS exam_end_date DATE,
  ADD COLUMN IF NOT EXISTS preparation_target_date DATE,
  ADD COLUMN IF NOT EXISTS calendar_published_date DATE;

UPDATE public.exam_configurations
SET
  exam_name = 'BPSC TRE 4.0',
  exam_cycle = 'TRE-4',
  exam_year = 2027,
  notification_year = 2026,
  advertisement_number = '15/2026',
  total_vacancies = 33320,
  title = 'BPSC TRE 4.0 English Teacher Recruitment Examination (Advt. 15/2026)',
  description = 'Official BPSC examination calendar dated 29 December 2026 (tentative). Detailed teaching-level dates and shifts are awaited.',
  exam_date = '2027-04-24',
  exam_end_date = '2027-04-27',
  preparation_target_date = '2027-04-24',
  start_time = NULL,
  end_time = NULL,
  result_date = '2027-07-30',
  calendar_published_date = '2026-12-29',
  official_notification_url = 'https://bpsc.bihar.gov.in/wp-content/uploads/2025/06/Calendar-AEDO-TRE_4.pdf',
  announcement_status = 'tentative',
  publication_status = 'published',
  updated_at = now()
WHERE id = 'default-tre4-2026' OR (exam_cycle = 'TRE-4' AND teaching_level = 'all' AND announcement_status = 'awaiting_announcement');
