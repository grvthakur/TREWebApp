import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  Target,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import type { PYQDatasetNotes, PYQItem, PYQMissingRegisterEntry } from '../types';

function buildPracticeLink(q: PYQItem): string {
  const sec = q.relatedPracticeSection || q.section || 'grammar';
  const lvl = q.levelCode === '6-8' || q.levelCode === '9-10' || q.levelCode === '11-12' ? q.levelCode : 'all';
  const params = new URLSearchParams();
  params.set('level', lvl);
  params.set('section', sec);
  if (q.topic) params.set('topic', q.topic);
  return `/topic-practice?${params.toString()}`;
}

export const PYQExplorerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const deepLinkId = searchParams.get('q')?.trim() || '';

  const [rawItems, setRawItems] = useState<PYQItem[]>([]);
  const [missing, setMissing] = useState<PYQMissingRegisterEntry[]>([]);
  const [datasetNotes, setDatasetNotes] = useState<PYQDatasetNotes | undefined>(undefined);

  const [level, setLevel] = useState('ALL');
  const [cycle, setCycle] = useState('ALL');
  const [part, setPart] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [showAns, setShowAns] = useState<Record<string, boolean>>({});
  const [highlightedId, setHighlightedId] = useState<string>('');
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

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

  const verifiedItems = useMemo(
    () => rawItems.filter((it) => !it.isPlaceholder && Boolean(it.stem?.trim()) && Boolean(it.answer?.trim())),
    [rawItems],
  );

  const cycles = useMemo(() => ['ALL', ...Array.from(new Set(verifiedItems.map((x) => x.cycle)))], [verifiedItems]);
  const parts = useMemo(() => ['ALL', ...Array.from(new Set(verifiedItems.map((x) => x.part).filter(Boolean)))], [verifiedItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verifiedItems.filter((it) => {
      if (level !== 'ALL' && it.levelCode !== level) return false;
      if (cycle !== 'ALL' && it.cycle !== cycle) return false;
      if (part !== 'ALL' && it.part !== part) return false;
      if (!q) return true;
      return (
        it.stem.toLowerCase().includes(q) ||
        it.topic.toLowerCase().includes(q) ||
        (it.subtopic || '').toLowerCase().includes(q) ||
        (it.chapter || '').toLowerCase().includes(q) ||
        (it.officialPaperId || '').toLowerCase().includes(q) ||
        it.id.toLowerCase().includes(q)
      );
    });
  }, [verifiedItems, level, cycle, part, search]);

  // Honor ?q=<id> deep-link (emitted by search-index.json)
  useEffect(() => {
    if (!deepLinkId || verifiedItems.length === 0) return;
    const idxAll = verifiedItems.findIndex((x) => x.id === deepLinkId);
    if (idxAll === -1) return;

    // Ensure filters don't hide the deep-linked PYQ
    setLevel('ALL');
    setCycle('ALL');
    setPart('ALL');
    setSearch('');
    const targetPage = Math.floor(idxAll / pageSize) + 1;
    setPage(targetPage);
    setHighlightedId(deepLinkId);
    setShowAns((prev) => ({ ...prev, [deepLinkId]: true }));
  }, [deepLinkId, verifiedItems, pageSize]);

  // Scroll highlighted card into view when visible
  useEffect(() => {
    if (!highlightedId) return;
    const el = cardRefs.current[highlightedId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedId, page, filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const availableCount = datasetNotes?.availableCount ?? verifiedItems.length;

  const paperGroups = useMemo(() => {
    const map = new Map<string, { key: string; cycle: string; levelCode: string; count: number; label: string; integrity: string }>();
    for (const it of verifiedItems) {
      const key = `${it.cycle}__${it.levelCode}`;
      const existing = map.get(key);
      if (existing) {
        existing.count++;
      } else {
        const levelLabel =
          it.levelCode === 'common'
            ? 'Common Qualifying'
            : `Classes ${it.levelCode}`;
        map.set(key, {
          key,
          cycle: it.cycle,
          levelCode: it.levelCode,
          count: 1,
          label: `${it.cycle} — ${levelLabel}`,
          integrity: 'Partial Official Extract',
        });
      }
    }
    return Array.from(map.values())
      .map((g) => ({
        ...g,
        integrity: g.count >= 100 ? 'Official Recovered Paper' : 'Partial Official Extract',
      }))
      .sort((a, b) => a.cycle.localeCompare(b.cycle) || a.levelCode.localeCompare(b.levelCode));
  }, [verifiedItems]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Previous Year Examination Centre ({availableCount})</h1>
          <p className="text-xs text-muted">
            Authentic BPSC TRE 1.0, 2.0 &amp; 3.0 papers with official answer keys, conceptual explanations, and paper citations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/pyq-trends" className="btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5" /> PYQ Trends &amp; Research
          </Link>
          <Link to="/topic-practice" className="btn-teal py-1.5 px-3 text-xs inline-flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" /> Topic-Wise Practice
          </Link>
        </div>
      </div>

      {/* Paper-Wise Official Exam Cards */}
      {paperGroups.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {paperGroups.map((pg) => {
            const active = cycle === pg.cycle && level === pg.levelCode;
            return (
              <button
                key={pg.key}
                type="button"
                onClick={() => {
                  if (active) {
                    setCycle('ALL');
                    setLevel('ALL');
                  } else {
                    setCycle(pg.cycle);
                    setLevel(pg.levelCode);
                  }
                  setPage(1);
                }}
                className={`card p-3 text-left transition border ${
                  active ? 'border-teal-600 ring-1 ring-teal-600' : 'hover:border-teal-500/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                  <span className={`px-1.5 py-0.5 rounded ${pg.count >= 100 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                    {pg.integrity}
                  </span>
                  <span className="font-bold text-teal-700 dark:text-teal-400">{pg.count} Qs</span>
                </div>
                <div className="text-xs font-bold mt-2 leading-snug">{pg.label}</div>
                <div className="text-[11px] text-muted mt-1">{active ? 'Showing below (click to clear)' : 'Click card to practise'}</div>
                <div className="mt-2 pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <Link
                    to={`/mocks/pyq__${encodeURIComponent(pg.cycle)}__${pg.levelCode}`}
                    onClick={(e) => e.stopPropagation()}
                    className="btn-teal py-1 px-2.5 text-[10px] font-bold"
                  >
                    Start Timed Exam
                  </Link>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          aria-label="Filter by Teaching Level"
          value={level}
          onChange={(e) => {
            setLevel(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 dark:border-slate-600 bg-[var(--input-bg)] px-3 py-2 text-sm"
        >
          <option value="ALL">All Levels ({verifiedItems.length})</option>
          <option value="common">Common Qualifying</option>
          <option value="6-8">Classes 6–8 (Middle)</option>
          <option value="9-10">Classes 9–10 (Secondary)</option>
          <option value="11-12">Classes 11–12 (Higher Sec.)</option>
        </select>

        <select
          aria-label="Filter by Exam Cycle"
          value={cycle}
          onChange={(e) => {
            setCycle(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 dark:border-slate-600 bg-[var(--input-bg)] px-3 py-2 text-sm"
        >
          {cycles.map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'All Exam Cycles' : c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Exam Part"
          value={part}
          onChange={(e) => {
            setPart(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 dark:border-slate-600 bg-[var(--input-bg)] px-3 py-2 text-sm"
        >
          {parts.map((p) => (
            <option key={p} value={p}>
              {p === 'ALL' ? 'All Exam Parts' : p}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 bg-[var(--input-bg)]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search question, topic, paper ID..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      {/* Pagination Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {filtered.length > 0
            ? `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} of ${filtered.length} matching PYQs`
            : '0 matching PYQs'}
        </span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5">
            <span>Per page:</span>
            <select
              aria-label="Items per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-slate-300 dark:border-slate-600 bg-[var(--input-bg)] px-2 py-1 text-xs"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-ghost py-1 px-2 text-xs disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <span className="font-mono">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-ghost py-1 px-2 text-xs disabled:opacity-40"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Honest 6-8 Disclosure when selected */}
      {level === '6-8' && filtered.length === 0 && (
        <div className="card p-4 border-amber-300 bg-amber-50/70 dark:bg-amber-950/20 text-xs space-y-1.5">
          <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" /> Classes 6–8 (Middle) Official Booklet Availability
          </div>
          <p className="text-muted">
            BPSC TRE-1 did not conduct Classes 6–8 English recruitment, and TRE-2 / TRE-3 Classes 6–8 booklets were not released for open download (only Official Answer Keys are available in the register below). Practise syllabus-aligned Classes 6–8 questions in{' '}
            <Link to="/topic-practice?level=6-8" className="font-semibold text-indigo-600 underline">
              Topic-Wise Practice (Classes 6–8)
            </Link>
            .
          </p>
        </div>
      )}

      {/* Question List */}
      <div className="space-y-3">
        {pagedItems.map((q) => {
          const rev = Boolean(showAns[q.id]);
          const isHighlighted = highlightedId === q.id;
          return (
            <div
              key={q.id}
              ref={(el) => {
                cardRefs.current[q.id] = el;
              }}
              data-pyq-id={q.id}
              className={`card p-4 space-y-2.5 transition ${isHighlighted ? 'ring-2 ring-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-navy-800 text-white font-semibold">{q.cycle}</span>
                  <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-semibold">{q.level}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-medium">{q.part}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                    {q.topic}
                    {q.subtopic ? ` · ${q.subtopic}` : ''}
                  </span>
                </div>
                <span className="text-muted font-mono">{q.officialPaperId || `Official Q#${q.qno}`}</span>
              </div>

              <div className="text-sm font-semibold whitespace-pre-line">{q.stem}</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {(['A', 'B', 'C', 'D', 'E'] as const).map((k) =>
                  q.options[k] ? (
                    <div
                      key={k}
                      className={`rounded border px-2.5 py-1.5 ${
                        rev && k === q.answer
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 font-semibold'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <b>({k})</b> {q.options[k]}
                    </div>
                  ) : null,
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAns((p) => ({ ...p, [q.id]: !rev }))}
                  className="btn-ghost py-1 px-2.5 text-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {rev ? 'Hide Answer & Explanation' : 'Show Official Answer'}
                </button>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {q.relatedLessonRoute && (
                    <Link
                      to={q.relatedLessonRoute}
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Study Notes
                    </Link>
                  )}
                  <Link
                    to={buildPracticeLink(q)}
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                  >
                    <Target className="w-3.5 h-3.5" /> Topic Practice
                  </Link>
                  {rev && (
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      Official Key: ({q.answer})
                    </span>
                  )}
                </div>
              </div>

              {rev && (
                <div
                  className="rounded-lg border p-3 text-xs space-y-1"
                  style={{ borderColor: 'var(--def-border)', backgroundColor: 'var(--def-bg)' }}
                >
                  <div className="font-semibold" style={{ color: 'var(--def-text)' }}>
                    Conceptual Explanation ({q.keyStatus})
                  </div>
                  {q.explanation && <p className="leading-relaxed">{q.explanation}</p>}
                  <div className="text-[11px] text-muted">
                    Source: {q.source} {q.chapter ? `· Chapter: ${q.chapter}` : ''}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination Bottom Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs pt-2">
          <span className="text-muted">
            Page {safePage} of {totalPages} ({filtered.length} total matching PYQs)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-ghost py-1.5 px-3 text-xs disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-ghost py-1.5 px-3 text-xs disabled:opacity-40"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Honest Missing-Paper Register */}
      <div className="card p-5 border-amber-300 bg-amber-50/50 dark:bg-amber-950/20">
        <h2 className="text-sm font-bold flex items-center gap-2 mb-3 text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4" /> Official Paper Availability Register (Zero Fabrication)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-amber-100 dark:bg-amber-900/40 text-left">
                <th className="p-2 font-semibold">Cycle</th>
                <th className="p-2 font-semibold">Level</th>
                <th className="p-2 font-semibold">Status</th>
                <th className="p-2 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-200/70 dark:divide-amber-800/40">
              {missing.map((m, i) => (
                <tr key={i}>
                  <td className="p-2 font-medium">{m.cycle}</td>
                  <td className="p-2">{m.level}</td>
                  <td className="p-2 font-semibold">{m.status}</td>
                  <td className="p-2">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
