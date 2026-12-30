# Examination Configuration Report

- **Migration:** `supabase/migrations/007_exam_config_and_timers.sql` (applied live on `dxcpkrzziheksltobika`).
- **Tables:** `public.exam_configurations` (seeded with `default-tre4-2026`: **BPSC TRE 4.0**, year **2026**, subject **English**, time zone **`Asia/Kolkata`**, status **`awaiting_announcement`**, zero invented official dates or times) and `public.exam_configuration_history` (audit snapshots on every change).
- **RLS:** Students/public read only `publication_status = 'published'`. Only `is_admin()` may create, edit, publish, archive, or view history.
- **Admin UI (`src/components/AdminExamConfigPanel.tsx`):** Accessible exclusively under **Admin CMS → Exam Configuration**. Supports exam name, year, teaching level (`all`, `6-8`, `9-10`, `11-12`), announcement status, date (auto-calculated IST weekday), start time, duration, total questions, official URL, instructions, Save Draft, Publish Live, and Archive — updating student views immediately with zero rebuild/redeploy.
- **Student Display:** Live published configuration powers `ExamCountdown.tsx` (Dashboard) and `ExamInfoPage.tsx`.
