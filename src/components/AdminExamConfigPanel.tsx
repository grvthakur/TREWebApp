import React, { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Save } from 'lucide-react';
import {
  DEFAULT_EXAM_CONFIG,
  fetchAllExamConfigsAdmin,
  saveExamConfigAdmin,
  type AnnouncementStatus,
  type ExamConfiguration,
} from '../services/examConfigService';
import { getWeekdayFromIsoDate } from '../utils/timers';

export const AdminExamConfigPanel: React.FC = () => {
  const [configs, setConfigs] = useState<ExamConfiguration[]>([DEFAULT_EXAM_CONFIG]);
  const [form, setForm] = useState<ExamConfiguration>(DEFAULT_EXAM_CONFIG);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const list = await fetchAllExamConfigsAdmin();
      setConfigs(list);
      if (list[0]) setForm(list[0]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load exam configurations.');
    }
  };

  useEffect(() => { load(); }, []);

  const save = async (pubStatus: 'draft' | 'published' | 'archived') => {
    setBusy(true); setErr(''); setMsg('');
    try {
      await saveExamConfigAdmin({ ...form, publication_status: pubStatus }, pubStatus);
      setMsg(`Saved examination configuration (${pubStatus}). Live student views update automatically without redeploying.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save configuration.');
    } finally {
      setBusy(false);
    }
  };

  const weekday = getWeekdayFromIsoDate(form.exam_date, form.timezone);

  return (
    <div className="space-y-4">
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-indigo-600" /> Examination Configuration (Live Control)
            </h2>
            <p className="text-xs text-muted">Changes published here immediately update the Dashboard countdown, Exam Info page, and headers — zero rebuild needed.</p>
          </div>
          <select
            value={form.id}
            onChange={(e) => {
              const found = configs.find((c) => c.id === e.target.value);
              if (found) setForm(found);
            }}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
          >
            {configs.map((c) => (
              <option key={c.id} value={c.id}>{c.exam_name} ({c.exam_year}) — {c.teaching_level} [{c.publication_status}]</option>
            ))}
          </select>
        </div>

        {err && <div className="acad-box acad-err text-xs font-semibold">{err}</div>}
        {msg && <div className="callout-ok-theme text-xs font-semibold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> {msg}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Examination Name</label>
            <input value={form.exam_name} onChange={(e) => setForm({ ...form, exam_name: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Examination Year</label>
            <input type="number" min={2024} max={2035} value={form.exam_year} onChange={(e) => setForm({ ...form, exam_year: Number(e.target.value) })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Teaching Level</label>
            <select value={form.teaching_level} onChange={(e) => setForm({ ...form, teaching_level: e.target.value as ExamConfiguration['teaching_level'] })} className="w-full rounded-lg border px-3 py-2">
              <option value="all">All Levels (Common)</option>
              <option value="6-8">Classes 6–8</option>
              <option value="9-10">Classes 9–10</option>
              <option value="11-12">Classes 11–12</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Announcement Status</label>
            <select value={form.announcement_status} onChange={(e) => setForm({ ...form, announcement_status: e.target.value as AnnouncementStatus })} className="w-full rounded-lg border px-3 py-2">
              <option value="awaiting_announcement">Awaiting announcement</option>
              <option value="tentative">Tentative</option>
              <option value="officially_confirmed">Officially confirmed</option>
              <option value="postponed">Postponed</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Exam Start Date</label>
            <input type="date" value={form.exam_date || ''} onChange={(e) => setForm({ ...form, exam_date: e.target.value || null })} className="w-full rounded-lg border px-3 py-2" />
            {weekday && <div className="text-[11px] text-teal-700 mt-0.5 font-semibold">Auto weekday: {weekday}</div>}
          </div>
          <div>
            <label className="block font-semibold mb-1">Exam End Date (Window)</label>
            <input type="date" value={form.exam_end_date || ''} onChange={(e) => setForm({ ...form, exam_end_date: e.target.value || null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Preparation Target Date</label>
            <input type="date" value={form.preparation_target_date || ''} onChange={(e) => setForm({ ...form, preparation_target_date: e.target.value || null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Advertisement Number</label>
            <input value={form.advertisement_number || ''} onChange={(e) => setForm({ ...form, advertisement_number: e.target.value || null })} placeholder="e.g. 15/2026" className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Total Vacancies</label>
            <input type="number" value={form.total_vacancies ?? ''} onChange={(e) => setForm({ ...form, total_vacancies: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Expected Result Date</label>
            <input type="date" value={form.result_date || ''} onChange={(e) => setForm({ ...form, result_date: e.target.value || null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Calendar Published Date</label>
            <input type="date" value={form.calendar_published_date || ''} onChange={(e) => setForm({ ...form, calendar_published_date: e.target.value || null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Start Time (IST, optional)</label>
            <input type="time" value={form.start_time?.slice(0, 5) || ''} onChange={(e) => setForm({ ...form, start_time: e.target.value || null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Duration (minutes, optional)</label>
            <input type="number" min={10} max={360} value={form.duration_minutes ?? ''} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Total Questions (optional)</label>
            <input type="number" value={form.total_questions ?? ''} onChange={(e) => setForm({ ...form, total_questions: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-lg border px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Official Notification URL (optional)</label>
            <input type="url" value={form.official_notification_url || ''} onChange={(e) => setForm({ ...form, official_notification_url: e.target.value || null })} placeholder="https://www.bpsc.bih.nic.in/..." className="w-full rounded-lg border px-3 py-2" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Important Instructions / Description</label>
          <textarea rows={2} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs" />
        </div>

        <div className="flex flex-wrap gap-2">
          <button disabled={busy} onClick={() => save('draft')} className="btn-ghost text-xs"><Save className="w-3.5 h-3.5" /> Save Draft</button>
          <button disabled={busy} onClick={() => save('published')} className="btn-teal text-xs"><CheckCircle2 className="w-3.5 h-3.5" /> Publish Live</button>
          <button disabled={busy} onClick={() => save('archived')} className="btn-ghost text-xs text-amber-700">Archive</button>
        </div>
      </div>
    </div>
  );
};
