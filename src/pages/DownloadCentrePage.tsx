import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Loader2, Printer } from 'lucide-react';
import { contentService } from '../services/contentService';
import {
  downloadLessonPdf,
  downloadQuestionsPdf,
  downloadSyllabusPdf,
  downloadVocabularyPdf,
} from '../services/pdfService';

interface DownloadItem {
  id: string;
  title: string;
  cat: string;
  route: string;
  action: () => Promise<void>;
}

export const DownloadCentrePage: React.FC = () => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string>('');

  const run = async (id: string, label: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setMsg('');
    try {
      await fn();
      setMsg(`Downloaded PDF: ${label}`);
    } catch (e) {
      setMsg(`Failed to generate PDF: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusyId(null);
    }
  };

  const items: DownloadItem[] = [
    {
      id: 'syl-all', title: 'Complete Official Syllabus (6–12)', cat: 'Syllabus', route: '/syllabus',
      action: async () => downloadSyllabusPdf(await contentService.getSyllabus(), 'All_Levels_6-12'),
    },
    {
      id: 'syl-68', title: 'Syllabus — Classes 6–8', cat: 'Syllabus', route: '/syllabus',
      action: async () => {
        const all = await contentService.getSyllabus();
        downloadSyllabusPdf(all.filter((x) => x.levels.includes('6-8')), 'Classes_6-8');
      },
    },
    {
      id: 'syl-910', title: 'Syllabus — Classes 9–10', cat: 'Syllabus', route: '/syllabus',
      action: async () => {
        const all = await contentService.getSyllabus();
        downloadSyllabusPdf(all.filter((x) => x.levels.includes('9-10')), 'Classes_9-10');
      },
    },
    {
      id: 'syl-1112', title: 'Syllabus — Classes 11–12', cat: 'Syllabus', route: '/syllabus',
      action: async () => {
        const all = await contentService.getSyllabus();
        downloadSyllabusPdf(all.filter((x) => x.levels.includes('11-12')), 'Classes_11-12');
      },
    },
    {
      id: 'mod-grammar', title: 'English Grammar Notes (Ch. 1 Overview)', cat: 'Study Notes', route: '/study/grammar',
      action: async () => {
        const m = await contentService.getLessonModule('grammar');
        if (m.lessons[0]) downloadLessonPdf(m.title, m.lessons[0]);
      },
    },
    {
      id: 'mod-lit', title: 'English Literature Notes (Ch. 1 Overview)', cat: 'Study Notes', route: '/study/literature',
      action: async () => {
        const m = await contentService.getLessonModule('literature');
        if (m.lessons[0]) downloadLessonPdf(m.title, m.lessons[0]);
      },
    },
    {
      id: 'vocab-500', title: 'Vocabulary Handbook (First 500 Entries)', cat: 'Vocabulary', route: '/vocabulary',
      action: async () => {
        const v = await contentService.getVocabulary();
        downloadVocabularyPdf(v.items, 'Top_500_Entries');
      },
    },
    {
      id: 'mod-ling', title: 'Criticism, Theory & Linguistics (11–12)', cat: 'Advanced Notes', route: '/study/linguistics',
      action: async () => {
        const m = await contentService.getLessonModule('linguistics');
        if (m.lessons[0]) downloadLessonPdf(m.title, m.lessons[0]);
      },
    },
    {
      id: 'mod-gs', title: 'General Studies & Worked Maths', cat: 'Part-II GS', route: '/study/general-studies',
      action: async () => {
        const m = await contentService.getLessonModule('general-studies');
        if (m.lessons[0]) downloadLessonPdf(m.title, m.lessons[0]);
      },
    },
    {
      id: 'mod-rev', title: 'Last-Minute Revision Sheet', cat: 'Revision', route: '/study/revision',
      action: async () => {
        const m = await contentService.getLessonModule('revision');
        if (m.lessons[0]) downloadLessonPdf(m.title, m.lessons[0]);
      },
    },
    {
      id: 'pyq-set', title: 'Verified Official PYQs (Questions + Key)', cat: 'PYQs', route: '/pyq',
      action: async () => {
        const p = await contentService.getPYQs();
        downloadQuestionsPdf(
          'BPSC_TRE_Verified_Official_PYQs',
          p.items.slice(0, 150).map((it, idx) => ({
            id: it.id,
            section: 'PYQ',
            sectionLabel: `${it.cycle} (${it.level})`,
            subtopic: it.topic,
            levels: [it.levelCode],
            difficulty: 'Official',
            stem: `[${it.cycle} ${it.level} Q${it.qno}] ${it.stem}`,
            options: it.options,
            answer: it.answer,
            explanation: `Official Key Status: ${it.keyStatus} | Source: ${it.source}`,
            mockNo: idx + 1,
          })),
          true,
        );
      },
    },
    {
      id: 'mock-1', title: 'Full-Length Mock Paper (Sample 150 Qs)', cat: 'Mock Tests', route: '/mocks',
      action: async () => {
        const idx = await contentService.getMockIndex();
        const first = idx.mocks[0];
        if (!first) return;
        const m = await contentService.getMock(first.id);
        downloadQuestionsPdf(m.title, m.questions, true);
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">PDF Download &amp; Print Centre</h1>
          <p className="text-xs text-muted">
            Click <b>Download PDF</b> for an immediate `.pdf` file. For full Devanagari (Hindi) script rendering or full multi-chapter books, open the module and use <b>Print</b>.
          </p>
        </div>
        <button onClick={() => window.print()} className="btn-ghost text-xs">
          <Printer className="w-3.5 h-3.5" /> Print Current Page
        </button>
      </div>

      {msg && <div className="callout-ok-theme text-xs font-semibold">{msg}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((it) => (
          <div key={it.id} className="card p-4 flex flex-col justify-between gap-3">
            <div>
              <span className="badge-theme text-[10px] uppercase font-bold px-2 py-0.5 rounded">{it.cat}</span>
              <h2 className="text-sm font-bold mt-2">{it.title}</h2>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => run(it.id, it.title, it.action)}
                disabled={busyId === it.id}
                className="btn-primary py-1.5 px-3 text-xs flex-1 justify-center"
              >
                {busyId === it.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                {busyId === it.id ? 'Generating...' : 'Download PDF'}
              </button>
              <Link to={it.route} className="btn-ghost py-1.5 px-2.5 text-xs" title="Open module">
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
