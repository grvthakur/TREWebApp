import React, { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Flag, XCircle } from 'lucide-react';
import { PassageCard } from './PassageCard';
import type { OptionKey, Question } from '../types';

type BookFilter = 'all' | 'unanswered' | 'correct' | 'incorrect' | 'bookmarked';
type LevelBand = '6-8' | '9-10' | '11-12';

interface Props {
  questions: Question[];
  answers: Record<number, OptionKey>;
  revealed: Record<number, boolean>;
  mode: 'learning' | 'test';
  bookmarkedIds: Set<string>;
  reportedIds: Set<string>;
  onChoose: (q: Question, qIdx: number, k: OptionKey) => void;
  onToggleBookmark: (q: Question) => void;
  onReport: (q: Question) => void;
}

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const BANDS: LevelBand[] = ['6-8', '9-10', '11-12'];

function resolvePrimaryBand(q: Question): LevelBand {
  const pl = (q as Question & { primaryLevel?: string }).primaryLevel;
  if (pl === '6-8' || pl === '9-10' || pl === '11-12') return pl;
  if (q.levels?.includes('6-8') && !q.levels.includes('11-12')) return '6-8';
  if (q.levels?.includes('11-12')) return '11-12';
  return '9-10';
}

export const QuestionBookView: React.FC<Props> = ({
  questions,
  answers,
  revealed,
  mode,
  bookmarkedIds,
  reportedIds,
  onChoose,
  onToggleBookmark,
  onReport,
}) => {
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<BookFilter>('all');
  const [activeBand, setActiveBand] = useState<LevelBand | null>(null);
  const [collapsedExp, setCollapsedExp] = useState<Set<number>>(new Set());

  // Group unique questions deterministically by primaryLevel (each unique question appears ONCE!)
  const orderedWithBand = useMemo(() => {
    const groups: Record<LevelBand, Array<{ q: Question; origIdx: number; band: LevelBand }>> = {
      '6-8': [], '9-10': [], '11-12': [],
    };
    questions.forEach((q, origIdx) => {
      const band = resolvePrimaryBand(q);
      groups[band].push({ q, origIdx, band });
    });
    const flat: Array<{ q: Question; origIdx: number; band: LevelBand; seq: number }> = [];
    const bandRanges: Array<{ band: LevelBand; startSeq: number; endSeq: number; count: number; firstFlatIdx: number }> = [];
    for (const band of BANDS) {
      if (groups[band].length === 0) continue;
      const startSeq = flat.length + 1;
      const firstFlatIdx = flat.length;
      for (const item of groups[band]) {
        flat.push({ ...item, seq: flat.length + 1 });
      }
      bandRanges.push({ band, startSeq, endSeq: flat.length, count: groups[band].length, firstFlatIdx });
    }
    return { flat, bandRanges };
  }, [questions]);

  const filtered = useMemo(() => {
    return orderedWithBand.flat.filter(({ q, origIdx }) => {
      const ans = answers[origIdx];
      const isRight = Boolean(ans && ans !== 'E' && ans === q.answer);
      const isWrong = Boolean(ans && ans !== 'E' && ans !== q.answer);
      if (filter === 'unanswered') return !ans || ans === 'E';
      if (filter === 'correct') return mode === 'learning' && Boolean(revealed[origIdx]) && isRight;
      if (filter === 'incorrect') return mode === 'learning' && Boolean(revealed[origIdx]) && isWrong;
      if (filter === 'bookmarked') return bookmarkedIds.has(q.id);
      return true;
    });
  }, [orderedWithBand.flat, answers, revealed, mode, bookmarkedIds, filter]);

  const effectiveSize = pageSize === 0 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * effectiveSize;
  const visible = filtered.slice(start, start + effectiveSize);

  const jumpToBand = (band: LevelBand, firstFlatIdx: number) => {
    setActiveBand(band);
    setFilter('all');
    const targetPage = pageSize === 0 ? 1 : Math.floor(firstFlatIdx / effectiveSize) + 1;
    setPage(targetPage);
    window.setTimeout(() => {
      const target = orderedWithBand.flat[firstFlatIdx];
      if (target) {
        document.getElementById(`qb-q-${target.origIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  };

  const jumpFirstUnanswered = () => {
    const firstIdx = orderedWithBand.flat.findIndex(({ origIdx }) => !answers[origIdx]);
    if (firstIdx < 0) return;
    setFilter('all');
    const targetPage = pageSize === 0 ? 1 : Math.floor(firstIdx / effectiveSize) + 1;
    setPage(targetPage);
    const target = orderedWithBand.flat[firstIdx];
    window.setTimeout(() => {
      document.getElementById(`qb-q-${target.origIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  return (
    <div className="space-y-3">
      {/* Compact Class-Wise Section Jump Bar (only shown when >1 teaching level band is present) */}
      {orderedWithBand.bandRanges.length > 1 && (
        <div
          className="card p-3 grid grid-cols-1 sm:grid-cols-3 gap-2"
          aria-label="Class-wise question sections"
        >
          {orderedWithBand.bandRanges.map((br) => (
            <div
              key={br.band}
              className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-xs transition ${
                activeBand === br.band ? 'border-indigo-500 bg-indigo-500/10' : ''
              }`}
              style={activeBand !== br.band ? { borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' } : undefined}
            >
              <div className="min-w-0">
                <div className="font-bold">Classes {br.band}</div>
                <div className="text-[11px] text-muted">
                  Q{br.startSeq}–Q{br.endSeq} &middot; {br.count} unique Qs
                </div>
              </div>
              <button
                type="button"
                onClick={() => jumpToBand(br.band, br.firstFlatIdx)}
                className="btn-primary py-1 px-2.5 text-[11px] shrink-0"
              >
                Start
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Compact Book Mode Filter & Pagination Bar */}
      <div className="card p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1">
          {([
            ['all', 'All'],
            ['unanswered', 'Unanswered'],
            ['correct', 'Correct'],
            ['incorrect', 'Incorrect'],
            ['bookmarked', 'Bookmarked'],
          ] as [BookFilter, string][]).map(([f, lbl]) => (
            <button
              key={f}
              type="button"
              onClick={() => { setFilter(f); setPage(1); }}
              className={filter === f ? 'btn-primary py-1 px-2.5 text-[11px]' : 'btn-ghost py-1 px-2.5 text-[11px]'}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={jumpFirstUnanswered} className="btn-ghost py-1 px-2.5 text-[11px]">
            Jump to Unanswered
          </button>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="rounded border px-2 py-1 text-[11px]"
            aria-label="Questions per page"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
            <option value={0}>All ({filtered.length})</option>
          </select>
        </div>
      </div>

      {/* Continuous Question List with Class-Wise Section Headers */}
      <div className="card divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {visible.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">No questions match this filter.</div>
        ) : (
          visible.map(({ q, origIdx, band, seq }, visIdx) => {
            const prevBand = visIdx > 0 ? visible[visIdx - 1].band : null;
            const showBandHeader = orderedWithBand.bandRanges.length > 1 && band !== prevBand;
            const br = showBandHeader ? orderedWithBand.bandRanges.find((r) => r.band === band) : null;
            const chosen = answers[origIdx];
            const showAns = mode === 'learning' && Boolean(revealed[origIdx]);
            const isBm = bookmarkedIds.has(q.id);
            const isRep = reportedIds.has(q.id);
            const shortOptions = (['A', 'B', 'C', 'D'] as OptionKey[]).every(
              (k) => (q.options[k] || '').length <= 38,
            );
            const expCollapsed = collapsedExp.has(origIdx);

            return (
              <React.Fragment key={`${q.id}-${origIdx}`}>
                {showBandHeader && br && (
                  <div
                    className="px-4 py-2 text-xs font-bold flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--badge-bg)', color: 'var(--badge-text)' }}
                  >
                    <span>Classes {br.band} Section (Q{br.startSeq}–Q{br.endSeq})</span>
                    <span>{br.count} unique questions</span>
                  </div>
                )}
                <div
                  id={`qb-q-${origIdx}`}
                  className="p-4 space-y-2.5 scroll-mt-32"
                >
                  {q.passage && (
                    <PassageCard title={q.passageTitle} passage={q.passage} compact />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div className={`text-sm font-semibold leading-snug ${DEVANAGARI_RE.test(q.stem) ? 'hindi' : ''}`}>
                      <span className="text-indigo-700 dark:text-indigo-300 font-bold mr-1.5">Q{seq}.</span>
                      {q.stem}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(q)}
                        aria-label="Bookmark question"
                        className={`p-1 rounded hover:bg-indigo-500/10 ${isBm ? 'text-amber-600' : 'text-muted'}`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isBm ? 'fill-amber-400' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onReport(q)}
                        aria-label="Report question"
                        className={`p-1 rounded hover:bg-rose-500/10 ${isRep ? 'text-rose-600' : 'text-muted'}`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className={`grid gap-1.5 ${shortOptions ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                    {(['A', 'B', 'C', 'D', 'E'] as OptionKey[]).map((k) => {
                      const txt = q.options[k] || (k === 'E' ? 'Not Attempted' : '');
                      if (!txt) return null;
                      const isChosen = chosen === k;
                      const isRight = k === q.answer;
                      let cls = 'opt-btn py-2 px-3 text-xs';
                      if (showAns && isRight) cls = 'opt-btn opt-btn-correct py-2 px-3 text-xs';
                      else if (showAns && isChosen && !isRight) cls = 'opt-btn opt-btn-wrong py-2 px-3 text-xs';
                      else if (isChosen) cls = 'opt-btn opt-btn-selected py-2 px-3 text-xs';
                      return (
                        <button
                          key={k}
                          type="button"
                          disabled={showAns && mode === 'learning'}
                          onClick={() => onChoose(q, origIdx, k)}
                          className={`${cls} ${DEVANAGARI_RE.test(txt) ? 'hindi' : ''}`}
                        >
                          <span><b>({k})</b> {txt}</span>
                          {showAns && isRight && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                          {showAns && isChosen && !isRight && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {showAns && (q.explanation || (q.solutionSteps && q.solutionSteps.length > 0)) && (
                    <div className="acad-box acad-rev my-1 py-2 px-3 text-xs space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setCollapsedExp((prev) => {
                          const n = new Set(prev);
                          if (n.has(origIdx)) n.delete(origIdx); else n.add(origIdx);
                          return n;
                        })}
                        className="w-full flex items-center justify-between font-bold"
                      >
                        <span>Answer: ({q.answer}) {q.sourceRef ? `· ${q.sourceRef}` : ''}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expCollapsed ? '-rotate-90' : ''}`} />
                      </button>
                      {!expCollapsed && (
                        <>
                          {q.explanation && <div className={DEVANAGARI_RE.test(q.explanation) ? 'hindi' : ''}>{q.explanation}</div>}
                          {q.solutionSteps && q.solutionSteps.length > 0 && (
                            <ol className="list-decimal pl-4 space-y-0.5 text-[11px]">
                              {q.solutionSteps.map((s, si) => <li key={si}>{s}</li>)}
                            </ol>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => { setPage((p) => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="btn-ghost py-1.5 px-3 text-xs"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev Page
          </button>
          <span className="text-muted">Page <b>{safePage}</b> of <b>{totalPages}</b> ({filtered.length} matching)</span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="btn-ghost py-1.5 px-3 text-xs"
          >
            Next Page <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
