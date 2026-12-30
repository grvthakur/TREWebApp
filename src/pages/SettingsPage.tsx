import React, { useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { exportFullBackup, importFullBackup, resetAllProgress, validateBackupPayload } from '../storage/db';
import { getCloudSyncStatus } from '../services/supabaseAdapter';
import type { ThemeMode, UserProfile } from '../types';

interface Props {
  profile: UserProfile;
  onUpdateProfile: (p: UserProfile) => void;
}

export const SettingsPage: React.FC<Props> = ({ profile, onUpdateProfile }) => {
  const [msg, setMsg] = useState('');
  const sync = getCloudSyncStatus();

  const handleExport = async () => {
    const data = await exportFullBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TRE_English_Academy_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('Backup exported successfully.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!validateBackupPayload(parsed)) {
        setMsg('Invalid backup file format.');
        return;
      }
      await importFullBackup(parsed);
      if (parsed.profile) onUpdateProfile(parsed.profile);
      setMsg('Backup restored successfully!');
    } catch {
      setMsg('Failed to read backup file.');
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset ALL saved progress, bookmarks, notes, and test history?')) return;
    await resetAllProgress();
    setMsg('All progress has been reset.');
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Settings, Backup &amp; Sync</h1>
        <p className="text-xs text-slate-500">All student progress is saved locally in your browser&apos;s IndexedDB.</p>
      </div>

      {msg && <div className="card p-3 bg-teal-50 border-teal-300 text-xs font-semibold text-teal-800">{msg}</div>}

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold">Student Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Display Name</label>
            <input value={profile.name} onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reading Theme</label>
            <select value={profile.theme} onChange={(e) => onUpdateProfile({ ...profile, theme: e.target.value as ThemeMode })} className="w-full rounded-lg border px-3 py-2 text-sm">
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
              <option value="sepia">Sepia Reading Mode</option>
              <option value="system">System Default</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold">Data Backup &amp; Recovery</h2>
        <p className="text-xs text-slate-500">Export a JSON backup regularly so you never lose progress if browser storage is cleared.</p>
        <div className="flex flex-wrap gap-2.5">
          <button onClick={handleExport} className="btn-primary text-xs"><Download className="w-3.5 h-3.5" /> Export Backup JSON</button>
          <label className="btn-ghost text-xs cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import Backup JSON
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
          <button onClick={handleReset} className="rounded-lg border border-rose-300 text-rose-700 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-50">
            <RotateCcw className="w-3.5 h-3.5" /> Reset All Progress
          </button>
        </div>
      </div>

      <div className="card p-5 space-y-1.5">
        <h2 className="text-base font-bold">Optional Cloud Sync (Supabase)</h2>
        <div className="text-xs font-semibold text-teal-700 uppercase">{sync.mode}</div>
        <p className="text-xs text-slate-600 dark:text-slate-400">{sync.message}</p>
      </div>
    </div>
  );
};
