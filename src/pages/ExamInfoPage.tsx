import React, { useEffect, useState } from 'react';
import { ExternalLink, Info } from 'lucide-react';
import { contentService } from '../services/contentService';
import {
  DEFAULT_EXAM_CONFIG,
  fetchPublishedExamConfigs,
  statusLabel,
  type ExamConfiguration,
} from '../services/examConfigService';
import { getWeekdayFromIsoDate } from '../utils/timers';

export const ExamInfoPage: React.FC = () => {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof contentService.getExamInfo>> | null>(null);
  const [liveCfg, setLiveCfg] = useState<ExamConfiguration>(DEFAULT_EXAM_CONFIG);

  useEffect(() => {
    contentService.getExamInfo().then(setInfo).catch(() => {});
    fetchPublishedExamConfigs().then((list) => { if (list[0]) setLiveCfg(list[0]); }).catch(() => {});
  }, []);

  if (!info) return <div className="card p-6 text-sm text-slate-500">Loading exam information...</div>;
  const weekday = getWeekdayFromIsoDate(liveCfg.exam_date, liveCfg.timezone);

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{liveCfg.exam_name} ({liveCfg.exam_year})</h1>
          <p className="text-xs text-muted">
            Status: <b>{statusLabel(liveCfg.announcement_status)}</b> &middot; Exam Date:{' '}
            <b>{liveCfg.exam_date ? `${weekday ? `${weekday}, ` : ''}${liveCfg.exam_date}` : 'Not Announced'}</b>
            {liveCfg.start_time ? ` · ${liveCfg.start_time.slice(0, 5)} IST` : ''}
          </p>
        </div>
        <span className="badge-theme text-xs font-bold px-3 py-1 rounded-full">{statusLabel(liveCfg.announcement_status)}</span>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2"><Info className="w-4 h-4 text-teal-700" /> Examination Pattern (150 Qs | 2h 30m)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-navy-800 text-white text-left">
                <th className="p-2.5">Part</th>
                <th className="p-2.5">Section</th>
                <th className="p-2.5">Questions</th>
                <th className="p-2.5">Type</th>
                <th className="p-2.5">Verification Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {info.sections.map((s) => (
                <tr key={s.part}>
                  <td className="p-2.5 font-bold">{s.part}</td>
                  <td className="p-2.5">{s.name}</td>
                  <td className="p-2.5">{s.questions}</td>
                  <td className="p-2.5">{s.type}</td>
                  <td className="p-2.5 text-xs">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-3 text-xs">
          <b>Option (E) &amp; Negative Marking Rule:</b> {info.optionERule}
        </div>
      </div>

      <div className="card p-5 space-y-2.5">
        <h2 className="text-base font-bold">Teaching Levels &amp; Core Textbooks</h2>
        {info.levels.map((l) => (
          <div key={l.code} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-sm">
            <div className="font-bold">{l.name}</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{l.textbooks}</div>
          </div>
        ))}
        <a href={info.officialPortal} target="_blank" rel="noreferrer" className="btn-primary mt-2 text-xs">
          Visit Official BPSC Portal <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};
