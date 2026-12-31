import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileQuestion,
  Filter,
  Layers,
  Search,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import type { PYQDatasetNotes, PYQItem, PYQMissingRegisterEntry } from '../types';

const COLORS = ['#4f46e5', '#0d9488', '#7c3aed', '#0284c7', '#d97706', '#059669', '#e11d48', '#ea580c'];

type AnalysisTab = 'overview' | 'topics' | 'chapters' | 'marks' | 'table';

const OFFICIAL_PATTERN_ROWS = [
  {
    cycle: 'TRE-1 (26/2023)',
    level: 'Common (Paper-1)',
    officialPattern: '100 Qs / 100 Marks (25 English + 75 Hindi/Urdu/Bengali, Qualifying)',
    availablePartI: 25,
    availablePartII: 0,
    availablePartIII: 0,
    status: 'Part-I English (25/25) verified; Hindi Part-II key on disk (legacy PDF font)',
  },
  {
    cycle: 'TRE-1 (26/2023)',
    level: 'Classes 9–10 (Paper-3)',
    officialPattern: '120 Qs / 120 Marks (40 General Studies + 80 English)',
    availablePartI: 0,
    availablePartII: 40,
    availablePartIII: 80,
    status: '100% Recovered (120/120 verified from Official Booklet + Final Key)',
  },
  {
    cycle: 'TRE-1 (26/2023)',
    level: 'Classes 11–12 (Paper-4)',
    officialPattern: '120 Qs / 120 Marks (40 General Studies + 80 English)',
    availablePartI: 0,
    availablePartII: 40,
    availablePartIII: 80,
    status: '100% Recovered (120/120 verified from Official Booklet + Final Key)',
  },
  {
    cycle: 'TRE-2 (27/2023)',
    level: 'Classes 6–8 (Middle)',
    officialPattern: '150 Qs (30 Qualifying + 40 GS + 80 English; 120 Merit Marks)',
    availablePartI: 0,
    availablePartII: 0,
    availablePartIII: 0,
    status: 'Official Final Answer Key on disk; question booklet unavailable',
  },
  {
    cycle: 'TRE-2 (27/2023)',
    level: 'Classes 9–10 (Secondary)',
    officialPattern: '150 Qs (30 Qualifying + 40 GS + 80 English; 120 Merit Marks)',
    availablePartI: 0,
    availablePartII: 0,
    availablePartIII: 0,
    status: 'Official Final Answer Key on disk; question booklet unavailable',
  },
  {
    cycle: 'TRE-2 (27/2023)',
    level: 'Classes 11–12 (Higher Sec.)',
    officialPattern: '150 Qs (30 Qualifying + 40 GS + 80 English; 120 Merit Marks)',
    availablePartI: 8,
    availablePartII: 40,
    availablePartIII: 80,
    status: '128/128 English-printed Qs recovered (Part-I Eng 8 + GS 40 + English 80)',
  },
  {
    cycle: 'TRE-3 (22/2024)',
    level: 'Classes 6–8 (Middle)',
    officialPattern: '150 Qs (30 Qualifying + 40 GS + 80 English; 120 Merit Marks)',
    availablePartI: 0,
    availablePartII: 0,
    availablePartIII: 0,
    status: 'Official Answer Key on disk; question booklet unavailable',
  },
  {
    cycle: 'TRE-3 (22/2024)',
    level: 'Classes 9–10 (Secondary)',
    officialPattern: '150 Qs (30 Qualifying + 40 GS + 80 English; 120 Merit Marks)',
    availablePartI: 0,
    availablePartII: 0,
    availablePartIII: 0,
    status: 'Official Answer Key on disk; question booklet unavailable',
  },
  {
    cycle: 'TRE-3 (22/2024)',
    level: 'Classes 11–12 (Higher Sec.)',
    officialPattern: '150 Qs (30 Qualifying + 40 GS + 80 English; 120 Merit Marks)',
    availablePartI: 8,
    availablePartII: 39,
    availablePartIII: 80,
    status: '127 valid English-printed Qs recovered (Part-I Eng 8 + GS 39 [Q.69 deleted] + English 80)',
  },
];

export function buildTopicPracticeRoute(item: PYQItem): string {
  const section = item.relatedPracticeSection || item.section || 'grammar';
  const lvl = item.levelCode === '6-8' || item.levelCode === '9-10' || item.levelCode === '11-12' ? item.levelCode : 'all';
  const params = new URLSearchParams();
  params.set('level', lvl);
  params.set('section', section);
  if (item.topic) params.set('topic', item.topic);
  return `/topic-practice?${params.toString()}`;
}

function getLevelDisplayLabel(code: string): string {
  if (code === '6-8') return 'Classes 6–8 (Middle)';
  if (code === '9-10') return 'Classes 9–10 (Secondary)';
  if (code === '11-12') return 'Classes 11–12 (Higher Sec.)';
  if (code === 'common') return 'Common (Part-I Qualifying)';
  return code;
}

export const PYQTrendsPage: React.FC = () => {
  const [rawItems, setRawItems] = useState<PYQItem[]>([]);
  const [missing, setMissing] = useState<PYQMissingRegisterEntry[]>([]);
  const [datasetNotes, setDatasetNotes] = useState<PYQDatasetNotes | undefined>(undefined);

  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [cycleFilter, setCycleFilter] = useState<string>('ALL');
  const [partFilter, setPartFilter] = useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<AnalysisTab>('overview');

  const [tablePage, setTablePage] = useState<number>(1);
  const [tablePageSize, setTablePageSize] = useState<number>(25);
  const [selectedQuestion, setSelectedQuestion] = useState<PYQItem | null>(null);

  useEffect(() => {
    contentService
      .getPYQs()
      .then((d) => {
        setRawItems(d.items ?? []);
        setMissing(d.missingRegister ?? []);
        setDatasetNotes(d.datasetNotes);
      })
      .catch(() => {});
  }, []);

  // Strictly separate verified populated items from any placeholder entries
  const verifiedItems = useMemo(
    () => rawItems.filter((it) => !it.isPlaceholder && Boolean(it.stem?.trim()) && Boolean(it.answer?.trim())),
    [rawItems],
  );

  const cycles = useMemo(() => Array.from(new Set(verifiedItems.map((i) => i.cycle))), [verifiedItems]);
  const parts = useMemo(() => Array.from(new Set(verifiedItems.map((i) => i.part).filter(Boolean))), [verifiedItems]);
  const sections = useMemo(
    () => Array.from(new Set(verifiedItems.map((i) => i.section || i.relatedPracticeSection).filter(Boolean))) as string[],
    [verifiedItems],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return verifiedItems.filter((it) => {
      if (levelFilter !== 'ALL' && it.levelCode !== levelFilter) return false;
      if (cycleFilter !== 'ALL' && it.cycle !== cycleFilter) return false;
      if (partFilter !== 'ALL' && it.part !== partFilter) return false;
      if (sectionFilter !== 'ALL' && (it.section || it.relatedPracticeSection || '') !== sectionFilter) return false;
      if (!q) return true;
      return (
        it.stem.toLowerCase().includes(q) ||
        it.topic.toLowerCase().includes(q) ||
        (it.subtopic || '').toLowerCase().includes(q) ||
        (it.chapter || '').toLowerCase().includes(q) ||
        (it.officialPaperId || '').toLowerCase().includes(q) ||
        it.qno.toLowerCase().includes(q)
      );
    });
  }, [verifiedItems, levelFilter, cycleFilter, partFilter, sectionFilter, searchQuery]);

  // Reset pagination when filters change
  useEffect(() => {
    setTablePage(1);
  }, [levelFilter, cycleFilter, partFilter, sectionFilter, searchQuery]);

  const byCycle = useMemo(() => {
    const m = new Map<string, number>();
    filtered.forEach((x) => m.set(x.cycle, (m.get(x.cycle) ?? 0) + 1));
    return Array.from(m.entries()).map(([name, count]) => ({ name, count }));
  }, [filtered]);

  const byLevel = useMemo(() => {
    const codes = ['common', '6-8', '9-10', '11-12'];
    const m = new Map<string, number>();
    codes.forEach((c) => m.set(c, 0));
    filtered.forEach((x) => m.set(x.levelCode, (m.get(x.levelCode) ?? 0) + 1));
    return Array.from(m.entries()).map(([code, count]) => ({
      code,
      name: getLevelDisplayLabel(code),
      count,
    }));
  }, [filtered]);

  const byPart = useMemo(() => {
    const m = new Map<string, number>();
    filtered.forEach((x) => m.set(x.part || 'Unclassified', (m.get(x.part || 'Unclassified') ?? 0) + 1));
    return Array.from(m.entries()).map(([name, count]) => ({ name, count }));
  }, [filtered]);

  const bySection = useMemo(() => {
    const m = new Map<string, { count: number; sample?: PYQItem }>();
    filtered.forEach((x) => {
      const sec = x.section || x.relatedPracticeSection || 'unclassified';
      const cur = m.get(sec);
      if (cur) cur.count += 1;
      else m.set(sec, { count: 1, sample: x });
    });
    return Array.from(m.entries())
      .map(([name, info]) => ({ name, count: info.count, sample: info.sample }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const byTopic = useMemo(() => {
    const m = new Map<string, { count: number; sample?: PYQItem }>();
    filtered.forEach((x) => {
      const t = x.topic || 'Unclassified';
      const cur = m.get(t);
      if (cur) cur.count += 1;
      else m.set(t, { count: 1, sample: x });
    });
    return Array.from(m.entries())
      .map(([name, info]) => ({ name, count: info.count, sample: info.sample }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const bySubtopic = useMemo(() => {
    const m = new Map<string, { count: number; topic: string; sample?: PYQItem }>();
    filtered.forEach((x) => {
      const st = x.subtopic || x.topic || 'General';
      const cur = m.get(st);
      if (cur) cur.count += 1;
      else m.set(st, { count: 1, topic: x.topic, sample: x });
    });
    return Array.from(m.entries())
      .map(([name, info]) => ({ name, count: info.count, topic: info.topic, sample: info.sample }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const byChapter = useMemo(() => {
    const m = new Map<string, { count: number; lessonRoute: string; practiceSection: string; sample?: PYQItem }>();
    filtered.forEach((x) => {
      const ch = x.chapter || x.topic || 'General';
      const cur = m.get(ch);
      if (cur) cur.count += 1;
      else {
        m.set(ch, {
          count: 1,
          lessonRoute: x.relatedLessonRoute || '/study/grammar',
          practiceSection: x.relatedPracticeSection || x.section || 'grammar',
          sample: x,
        });
      }
    });
    return Array.from(m.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const topConcepts = useMemo(() => bySubtopic.slice(0, 8), [bySubtopic]);

  const totalTablePages = Math.max(1, Math.ceil(filtered.length / tablePageSize));
  const safeTablePage = Math.min(tablePage, totalTablePages);
  const pagedRows = useMemo(() => {
    const start = (safeTablePage - 1) * tablePageSize;
    return filtered.slice(start, start + tablePageSize);
  }, [filtered, safeTablePage, tablePageSize]);

  const availableCount = datasetNotes?.availableCount ?? verifiedItems.length;

  return (
    <div className="space-y-5 animate-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-600" /> PYQ Research &amp; Exam Trends
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Strict empirical analysis of <b>{availableCount}</b> verified official BPSC TRE 1.0–3.0 questions.
            Available dataset counts are separated from the complete historical exam universe with zero extrapolation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/pyq" className="btn-primary py-1.5 px-3 text-xs">
            <FileQuestion className="w-3.5 h-3.5" /> Explore Official PYQs
          </Link>
          <Link to="/topic-practice" className="btn-teal py-1.5 px-3 text-xs">
            <Target className="w-3.5 h-3.5" /> Topic-Wise Practice
          </Link>
        </div>
      </div>

      {/* Explicit Separation Banner: Available Verified Dataset vs Complete Historical Exam Universe */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-4 border-l-4 border-l-indigo-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              1. Available Verified Dataset Distribution
            </span>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200">
              {availableCount} Official Qs
            </span>
          </div>
          <p className="text-xs text-muted mt-1.5 leading-relaxed">
            Every frequency count, topic share, and chapter breakdown below reflects <b>only</b> the {availableCount}{' '}
            verified questions extracted directly from official BPSC booklets and answer keys ({datasetNotes?.cyclesCovered?.join(', ') || 'TRE-1, TRE-2, TRE-3'}).
          </p>
        </div>
        <div className="card p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              2. Complete Historical Exam Universe (Gaps Disclosed)
            </span>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
              {missing.length} Disclosed Entries
            </span>
          </div>
          <p className="text-xs text-muted mt-1.5 leading-relaxed">
            TRE-2 &amp; TRE-3 booklets for Classes 6–8 and 9–10 are not openly downloadable (only official answer keys exist on disk).
            We <b>never</b> extrapolate missing booklets into predicted exam weightage.
          </p>
        </div>
      </div>

      {/* Multi-Dimensional Filters */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-indigo-600" /> Multi-Dimensional Research Filters
          </span>
          <span className="text-muted">
            Matching verified questions: <b>{filtered.length}</b> of {verifiedItems.length}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <label className="flex flex-col gap-1 font-semibold">
            Teaching Level
            <select
              aria-label="Teaching Level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 bg-[var(--input-bg)]"
              style={{ borderColor: 'var(--input-border)' }}
            >
              <option value="ALL">All Levels ({verifiedItems.length})</option>
              <option value="6-8">Classes 6–8 (Middle)</option>
              <option value="9-10">Classes 9–10 (Secondary)</option>
              <option value="11-12">Classes 11–12 (Higher Sec.)</option>
              <option value="common">Common (Part-I Qualifying)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Exam Cycle
            <select
              aria-label="Exam Cycle"
              value={cycleFilter}
              onChange={(e) => setCycleFilter(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 bg-[var(--input-bg)]"
              style={{ borderColor: 'var(--input-border)' }}
            >
              <option value="ALL">All Cycles ({cycles.length})</option>
              {cycles.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Exam Part
            <select
              aria-label="Exam Part"
              value={partFilter}
              onChange={(e) => setPartFilter(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 bg-[var(--input-bg)]"
              style={{ borderColor: 'var(--input-border)' }}
            >
              <option value="ALL">All Parts</option>
              {parts.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Subject Section
            <select
              aria-label="Subject Section"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 bg-[var(--input-bg)]"
              style={{ borderColor: 'var(--input-border)' }}
            >
              <option value="ALL">All Sections</option>
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Search Stems / Concepts / ID
            <div
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 bg-[var(--input-bg)]"
              style={{ borderColor: 'var(--input-border)' }}
            >
              <Search className="w-3.5 h-3.5 text-muted shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter topic, chapter, keyword..."
                className="flex-1 bg-transparent text-xs outline-none"
              />
            </div>
          </label>
        </div>
        {(levelFilter !== 'ALL' || cycleFilter !== 'ALL' || partFilter !== 'ALL' || sectionFilter !== 'ALL' || searchQuery) && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setLevelFilter('ALL');
                setCycleFilter('ALL');
                setPartFilter('ALL');
                setSectionFilter('ALL');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Honest Notice when 6-8 yields 0 booklets */}
      {levelFilter === '6-8' && filtered.length === 0 && (
        <div className="card p-4 border-amber-400 bg-amber-50/70 dark:bg-amber-950/20 text-xs space-y-1.5">
          <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" /> Classes 6–8 (Middle) Official Booklet Status
          </div>
          <p className="text-muted">
            BPSC TRE-1 did not recruit Classes 6–8 English, and for TRE-2 (10 Dec 2023) &amp; TRE-3 (19 Jul 2024) only official Answer Keys are publicly available (question booklets were never released for download). Use{' '}
            <Link to="/topic-practice?level=6-8" className="font-semibold text-indigo-600 underline">
              Classes 6–8 Topic-Wise Practice
            </Link>{' '}
            for syllabus-aligned drills.
          </p>
        </div>
      )}

      {/* Analysis Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'Level & Section Overview' },
            { id: 'topics', label: `Topics & Subtopics (${bySubtopic.length})` },
            { id: 'chapters', label: `Chapter Mapping (${byChapter.length})` },
            { id: 'marks', label: 'Historical Marks & Universe' },
            { id: 'table', label: `Question-Wise Research Table (${filtered.length})` },
          ] as { id: AnalysisTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-[var(--surface)] hover:bg-[var(--hover-bg)]'
            }`}
            style={activeTab === tab.id ? undefined : { borderColor: 'var(--border)' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview (Level-wise, Cycle-wise, Section-wise, Frequently Tested Concepts) */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Teaching-Level Breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {byLevel.map((lv) => (
              <div key={lv.code} className="card p-4 space-y-1">
                <div className="text-[11px] font-semibold text-muted">{lv.name}</div>
                <div className="text-2xl font-bold font-mono">{lv.count}</div>
                <div className="text-[11px] text-muted">
                  {lv.code === '6-8'
                    ? '0 booklets released (keys only in register)'
                    : `${filtered.length ? ((lv.count / filtered.length) * 100).toFixed(1) : '0.0'}% of filtered dataset`}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5 space-y-3">
              <h2 className="text-base font-bold">Verified PYQs by Examination Cycle (Available Set)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byCycle} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {byCycle.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 space-y-3">
              <h2 className="text-base font-bold">Top Tested Topics (Available Verified Set)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byTopic.slice(0, 10)} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis type="number" tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={145} tick={{ fill: 'var(--text)', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                      {byTopic.slice(0, 10).map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Section-Wise Analysis (Part-I, Part-II, Part-III + Subject Section) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" /> Section-Wise Breakdown (Official Exam Parts)
              </h2>
              <div className="space-y-2 text-xs">
                {byPart.map((p) => {
                  const pct = filtered.length ? (p.count / filtered.length) * 100 : 0;
                  return (
                    <div key={p.name} className="space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{p.name}</span>
                        <span className="font-mono">
                          {p.count} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--elevated)' }}>
                        <div className="h-full bg-indigo-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal-600" /> Frequently Tested Concepts Summary
              </h2>
              <p className="text-[11px] text-muted">
                Highest-frequency subtopics observed in the currently filtered verified PYQ set:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {topConcepts.map((c) => (
                  <div
                    key={c.name}
                    className="rounded-lg border p-2.5 flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{c.name}</div>
                      <div className="text-[11px] text-muted truncate">{c.topic}</div>
                    </div>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300 shrink-0">{c.count} Qs</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Subject-Section Frequency Table */}
          <div className="card overflow-x-auto">
            <div className="p-4 border-b text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
              Subject-Section Distribution (Mapped to Practice Bank Slugs)
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                  <th className="p-2.5 text-left">Subject Section</th>
                  <th className="p-2.5 text-right">Verified Questions</th>
                  <th className="p-2.5 text-right">Share of Filtered Set</th>
                  <th className="p-2.5 text-right">Practice &amp; Study</th>
                </tr>
              </thead>
              <tbody>
                {bySection.map((row, ri) => (
                  <tr key={row.name} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                    <td className="p-2.5 border-t font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.name}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.count}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {filtered.length ? `${((row.count / filtered.length) * 100).toFixed(1)}%` : '0%'}
                    </td>
                    <td className="p-2.5 border-t text-right space-x-3" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.sample?.relatedLessonRoute && (
                        <Link to={row.sample.relatedLessonRoute} className="text-teal-700 dark:text-teal-300 font-semibold hover:underline">
                          Notes
                        </Link>
                      )}
                      <Link
                        to={`/topic-practice?section=${encodeURIComponent(row.name)}`}
                        className="text-indigo-600 dark:text-indigo-300 font-semibold hover:underline"
                      >
                        Practice →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Topic-Wise & Subtopic-Wise Analysis */}
      {activeTab === 'topics' && (
        <div className="space-y-5">
          <div className="card overflow-x-auto">
            <div className="p-4 border-b text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
              Topic-Wise Frequency ({byTopic.length} Topics)
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                  <th className="p-2.5 text-left">Topic</th>
                  <th className="p-2.5 text-right">Questions</th>
                  <th className="p-2.5 text-right">Share (Available Set)</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {byTopic.map((row, ri) => (
                  <tr key={row.name} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                    <td className="p-2.5 border-t font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.name}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.count}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {filtered.length ? `${((row.count / filtered.length) * 100).toFixed(1)}%` : '0%'}
                    </td>
                    <td className="p-2.5 border-t text-right space-x-3" style={{ borderColor: 'var(--border-subtle)' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery(row.name);
                          setActiveTab('table');
                        }}
                        className="text-indigo-600 dark:text-indigo-300 font-semibold hover:underline"
                      >
                        Filter Qs
                      </button>
                      {row.sample && (
                        <Link to={buildTopicPracticeRoute(row.sample)} className="text-teal-700 dark:text-teal-300 font-semibold hover:underline">
                          Practice →
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card overflow-x-auto">
            <div className="p-4 border-b text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
              Subtopic-Wise Granular Analysis ({bySubtopic.length} Subtopics)
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                  <th className="p-2.5 text-left">Subtopic</th>
                  <th className="p-2.5 text-left">Parent Topic</th>
                  <th className="p-2.5 text-right">Questions</th>
                  <th className="p-2.5 text-right">Share</th>
                  <th className="p-2.5 text-right">Study / Practice</th>
                </tr>
              </thead>
              <tbody>
                {bySubtopic.map((row, ri) => (
                  <tr key={row.name} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                    <td className="p-2.5 border-t font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.name}
                    </td>
                    <td className="p-2.5 border-t text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.topic}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.count}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {filtered.length ? `${((row.count / filtered.length) * 100).toFixed(1)}%` : '0%'}
                    </td>
                    <td className="p-2.5 border-t text-right space-x-3" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.sample?.relatedLessonRoute && (
                        <Link to={row.sample.relatedLessonRoute} className="text-teal-700 dark:text-teal-300 font-semibold hover:underline">
                          Notes
                        </Link>
                      )}
                      {row.sample && (
                        <Link to={buildTopicPracticeRoute(row.sample)} className="text-indigo-600 dark:text-indigo-300 font-semibold hover:underline">
                          Practice →
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Chapter-Wise Analysis */}
      {activeTab === 'chapters' && (
        <div className="card overflow-x-auto">
          <div className="p-4 border-b text-sm font-bold flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
            <span>Chapter-Wise Distribution (Mapped to Academy Study Modules)</span>
            <span className="text-xs font-normal text-muted">{byChapter.length} mapped chapters</span>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                <th className="p-2.5 text-left">Chapter / Unit</th>
                <th className="p-2.5 text-right">Verified PYQs</th>
                <th className="p-2.5 text-right">Share</th>
                <th className="p-2.5 text-right">Direct Links</th>
              </tr>
            </thead>
            <tbody>
              {byChapter.map((ch, ri) => (
                <tr key={ch.name} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                  <td className="p-2.5 border-t font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                    {ch.name}
                  </td>
                  <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                    {ch.count}
                  </td>
                  <td className="p-2.5 border-t text-right font-mono text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                    {filtered.length ? `${((ch.count / filtered.length) * 100).toFixed(1)}%` : '0%'}
                  </td>
                  <td className="p-2.5 border-t text-right space-x-3" style={{ borderColor: 'var(--border-subtle)' }}>
                    <Link to={ch.lessonRoute} className="text-teal-700 dark:text-teal-300 font-semibold hover:underline">
                      Study Notes
                    </Link>
                    <Link
                      to={`/topic-practice?section=${encodeURIComponent(ch.practiceSection)}`}
                      className="text-indigo-600 dark:text-indigo-300 font-semibold hover:underline"
                    >
                      Practice →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: Historical Marks Distribution & Complete Historical Universe */}
      {activeTab === 'marks' && (
        <div className="space-y-5">
          <div className="card overflow-x-auto">
            <div className="p-4 border-b space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
              <h2 className="text-sm font-bold">
                Historical Marks Distribution — Official Pattern vs Verified Recovered Coverage
              </h2>
              <p className="text-[11px] text-muted">
                Every official BPSC TRE paper awards <b>1 mark per question</b>. Below is the official marks structure per cycle/level alongside exact recovered question counts (no synthetic estimates).
              </p>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                  <th className="p-2.5 text-left">Cycle</th>
                  <th className="p-2.5 text-left">Teaching Level</th>
                  <th className="p-2.5 text-left">Official Marks Structure</th>
                  <th className="p-2.5 text-right">Avail. Part-I</th>
                  <th className="p-2.5 text-right">Avail. Part-II (GS)</th>
                  <th className="p-2.5 text-right">Avail. Part-III (Eng)</th>
                  <th className="p-2.5 text-left">Verification Note</th>
                </tr>
              </thead>
              <tbody>
                {OFFICIAL_PATTERN_ROWS.map((row, ri) => (
                  <tr key={`${row.cycle}-${row.level}`} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                    <td className="p-2.5 border-t font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.cycle}
                    </td>
                    <td className="p-2.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.level}
                    </td>
                    <td className="p-2.5 border-t text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.officialPattern}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.availablePartI}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.availablePartII}
                    </td>
                    <td className="p-2.5 border-t text-right font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.availablePartIII}
                    </td>
                    <td className="p-2.5 border-t text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Searchable Question-Wise Research Table */}
      {activeTab === 'table' && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-sm font-bold">
              Question-Wise Research Table ({filtered.length} verified questions)
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span>Per page:</span>
              <select
                value={tablePageSize}
                onChange={(e) => {
                  setTablePageSize(Number(e.target.value));
                  setTablePage(1);
                }}
                className="rounded border px-2 py-1 bg-[var(--input-bg)]"
                style={{ borderColor: 'var(--input-border)' }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                  <th className="p-2.5 text-left">Official ID</th>
                  <th className="p-2.5 text-left">Cycle &amp; Level</th>
                  <th className="p-2.5 text-left">Part / Topic</th>
                  <th className="p-2.5 text-left">Question Stem</th>
                  <th className="p-2.5 text-center">Key</th>
                  <th className="p-2.5 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((item, ri) => {
                  const shortStem = item.stem.split('\n\n[')[0];
                  return (
                    <tr key={item.id} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                      <td className="p-2.5 border-t font-mono text-[11px] whitespace-nowrap" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div>{item.id}</div>
                        <div className="text-[11px] text-muted">Q#{item.qno}</div>
                      </td>
                      <td className="p-2.5 border-t whitespace-nowrap" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="font-semibold">{item.cycle}</div>
                        <div className="text-[11px] text-muted">{item.level}</div>
                      </td>
                      <td className="p-2.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="font-semibold">{item.topic}</div>
                        <div className="text-[11px] text-muted">{item.subtopic || item.part}</div>
                      </td>
                      <td className="p-2.5 border-t max-w-md" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="line-clamp-2">{shortStem}</div>
                      </td>
                      <td className="p-2.5 border-t text-center font-mono font-bold text-emerald-700 dark:text-emerald-300" style={{ borderColor: 'var(--border-subtle)' }}>
                        ({item.answer})
                      </td>
                      <td className="p-2.5 border-t text-right whitespace-nowrap" style={{ borderColor: 'var(--border-subtle)' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedQuestion(item)}
                          className="btn-ghost py-1 px-2 text-xs inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> Drill-Down
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {pagedRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted">
                      No verified official PYQs match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filtered.length > 0 && (
            <div className="p-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-muted">
                Showing {(safeTablePage - 1) * tablePageSize + 1}–{Math.min(safeTablePage * tablePageSize, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeTablePage <= 1}
                  onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                  className="btn-ghost py-1 px-2.5 text-xs disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="font-mono">
                  Page {safeTablePage} / {totalTablePages}
                </span>
                <button
                  type="button"
                  disabled={safeTablePage >= totalTablePages}
                  onClick={() => setTablePage((p) => Math.min(totalTablePages, p + 1))}
                  className="btn-ghost py-1 px-2.5 text-xs disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Honest Missing Official Paper Register (Always visible for transparency) */}
      {missing.length > 0 && (
        <div className="card p-5 space-y-2.5">
          <h2 className="text-sm font-bold flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" /> Complete Historical Exam Universe — Missing / Unavailable Register ({missing.length})
          </h2>
          <p className="text-xs text-muted">
            {datasetNotes?.recoverableNote ||
              'Percentages above reflect strictly verified available booklets. Unavailable papers and non-Unicode legacy-font sections are disclosed transparently.'}
          </p>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {missing.map((m, idx) => (
              <div key={idx} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <b>{m.cycle}</b> &middot; {m.level}
                </span>
                <span className="text-muted">
                  <b>{m.status}</b> — {m.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actual Question Drill-Down Modal */}
      {selectedQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Official PYQ Drill-Down"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setSelectedQuestion(null)}
        >
          <div
            className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-semibold">{selectedQuestion.cycle}</span>
                  <span className="px-2 py-0.5 rounded bg-teal-600 text-white font-semibold">{selectedQuestion.level}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-medium">{selectedQuestion.part}</span>
                  {selectedQuestion.marks && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-medium">{selectedQuestion.marks} Mark</span>
                  )}
                </div>
                <div className="text-xs font-mono text-muted">
                  {selectedQuestion.officialPaperId || `${selectedQuestion.id} · Q#${selectedQuestion.qno}`}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close drill-down"
                onClick={() => setSelectedQuestion(null)}
                className="btn-ghost p-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-sm font-semibold whitespace-pre-line leading-relaxed">{selectedQuestion.stem}</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(['A', 'B', 'C', 'D', 'E'] as const).map((k) =>
                selectedQuestion.options[k] ? (
                  <div
                    key={k}
                    className={`rounded-lg border px-3 py-2 ${
                      k === selectedQuestion.answer
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 font-semibold'
                        : 'border-[var(--border)]'
                    }`}
                  >
                    <b>({k})</b> {selectedQuestion.options[k]}
                  </div>
                ) : null,
              )}
            </div>

            <div className="rounded-lg border p-3 space-y-1.5 text-xs" style={{ borderColor: 'var(--correct-border)', backgroundColor: 'var(--correct-bg)' }}>
              <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--correct-text)' }}>
                <CheckCircle2 className="w-4 h-4" />
                Official Key: ({selectedQuestion.answer}) &middot; {selectedQuestion.keyStatus}
              </div>
              <div className="text-[11px] opacity-90">
                Source: {selectedQuestion.source} &middot; {selectedQuestion.verification}
              </div>
            </div>

            {selectedQuestion.explanation && (
              <div className="rounded-lg border p-3 space-y-1 text-xs" style={{ borderColor: 'var(--def-border)', backgroundColor: 'var(--def-bg)' }}>
                <div className="font-bold" style={{ color: 'var(--def-text)' }}>
                  Conceptual Explanation
                </div>
                <p className="leading-relaxed">{selectedQuestion.explanation}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-muted">
                Chapter: <b>{selectedQuestion.chapter || selectedQuestion.topic}</b>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedQuestion.relatedLessonRoute && (
                  <Link
                    to={selectedQuestion.relatedLessonRoute}
                    className="btn-ghost py-1.5 px-3 text-xs inline-flex items-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Study Notes
                  </Link>
                )}
                <Link
                  to={buildTopicPracticeRoute(selectedQuestion)}
                  className="btn-teal py-1.5 px-3 text-xs inline-flex items-center gap-1"
                >
                  <Target className="w-3.5 h-3.5" /> Topic-Wise Practice
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
