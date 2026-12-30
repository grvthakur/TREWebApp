import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import type { TeachingLevel, UserProfile } from '../types';

interface Props {
  profile: UserProfile;
  onSave: (p: UserProfile) => void;
}

export const OnboardingModal: React.FC<Props> = ({ profile, onSave }) => {
  const [name, setName] = useState(profile.name === 'Student' ? '' : profile.name);
  const [levels, setLevels] = useState<TeachingLevel>(profile.levels);
  const [startDate, setStartDate] = useState(profile.startDate);
  const [dailyHours, setDailyHours] = useState(profile.dailyHours);
  const [examDate, setExamDate] = useState(profile.examDate ?? '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...profile,
      name: name.trim() || 'Student',
      levels,
      startDate,
      dailyHours: Number(dailyHours) || 8,
      examDate: examDate || null,
      onboarded: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navy-800 text-teal-300 flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Welcome to TRE English Academy</h1>
            <p className="text-xs text-slate-500">Guest mode — no account required. All progress saves locally.</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Your Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Priya, Aman..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Target Teaching Level(s)</label>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['all', 'All Three Levels (6–12)'],
              ['6-8', 'Classes 6–8 (Middle)'],
              ['9-10', 'Classes 9–10 (Secondary)'],
              ['11-12', 'Classes 11–12 (Higher Sec.)'],
            ] as [TeachingLevel, string][]).map(([val, lbl]) => (
              <button
                type="button"
                key={val}
                onClick={() => setLevels(val)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold text-left transition ${
                  levels === val
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-900/40 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Start Date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Daily Study Hours</label>
            <input type="number" min={1} max={14} value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Official Exam Date (optional — leave blank if not announced)</label>
          <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm" />
        </div>

        <button type="submit" className="btn-primary w-full py-2.5">Start My 90-Day Preparation</button>
      </form>
    </div>
  );
};
