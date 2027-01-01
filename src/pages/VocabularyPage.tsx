import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUp, Download, LayoutGrid, List, RotateCcw, Search, Star, Table2, Volume2,
} from 'lucide-react';
import { contentService } from '../services/contentService';
import { downloadVocabularyPdf } from '../services/pdfService';
import { cleanDevanagariArtifacts } from './StudyLessonPage';
import { db } from '../storage/db';
import { nextVocabSchedule, type ReviewRating } from '../utils/spacedRepetition';
import type { VocabItem, VocabProgress } from '../types';

type ViewMode = 'compact' | 'detailed' | 'table';
type StatusFilter = 'all' | 'fav' | 'familiar' | 'mastered' | 'due' | 'pyq';
type TierFilter = 'all' | '1' | '2' | '3';

const TIER_LABELS: Record<number, { label: string; cls: string }> = {
  1: { label: 'Must Learn', cls: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25' },
  2: { label: 'High Priority', cls: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25' },
  3: { label: 'Advanced', cls: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25' },
};

const INITIAL_RENDER = 120;
const RENDER_STEP = 120;

export const VocabularyPage: React.FC = () => {
  const [params] = useSearchParams();
  const [items, setItems] = useState<VocabItem[]>([]);
  const [prog, setProg] = useState<Record<string, VocabProgress>>({});
  const [mode, setMode] = useState<'dictionary' | 'flashcards'>('dictionary');
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('tre_vocab_view');
    return saved === 'detailed' || saved === 'table' ? saved : 'compact';
  });
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [letter, setLetter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dayFilter, setDayFilter] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(INITIAL_RENDER);
  const [showTop, setShowTop] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    contentService.getVocabulary().then((d) => setItems(d.items)).catch(() => {});
    db.vocabProgress.toArray().then((arr) => {
      const m: Record<string, VocabProgress> = {};
      arr.forEach((p) => { m[p.vocabId] = p; });
      setProg(m);
    });
  }, []);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of items) {
      counts.set(v.category, (counts.get(v.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return items.filter((v) => {
      if (letter !== 'ALL' && v.letter !== letter) return false;
      if (tierFilter !== 'all' && String(v.priorityTier || '') !== tierFilter) return false;
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (dayFilter !== 'all' && String(v.revisionDay || '') !== dayFilter) return false;
      const p = prog[v.id];
      if (statusFilter === 'fav' && !p?.favourite) return false;
      if (statusFilter === 'familiar' && p?.state !== 'familiar') return false;
      if (statusFilter === 'mastered' && p?.state !== 'mastered') return false;
      if (statusFilter === 'due' && (!p || p.nextReview > now)) return false;
      if (statusFilter === 'pyq' && (!v.pyqIds || v.pyqIds.length === 0)) return false;
      if (!q) return true;
      return (
        v.word.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        v.hindi.includes(q) ||
        (v.synonyms || '').toLowerCase().includes(q) ||
        (v.antonyms || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, letter, tierFilter, categoryFilter, dayFilter, statusFilter, prog]);

  const pageItems = filtered.slice(0, visibleLimit);

  const resetPaging = () => {
    setVisibleLimit(INITIAL_RENDER);
    setCardIdx(0);
    setRevealed(false);
  };

  const changeView = (vm: ViewMode) => {
    setViewMode(vm);
    localStorage.setItem('tre_vocab_view', vm);
  };

  const rateCard = async (rating: ReviewRating) => {
    const cur = filtered[cardIdx];
    if (!cur) return;
    const updated = nextVocabSchedule(prog[cur.id], cur.id, rating);
    await db.vocabProgress.put(updated);
    setProg((p) => ({ ...p, [cur.id]: updated }));
    setRevealed(false);
    setCardIdx((i) => (i + 1) % Math.max(1, filtered.length));
  };

  const toggleFav = async (v: VocabItem) => {
    const prev = prog[v.id] ?? {
      vocabId: v.id, state: 'new' as const, intervalDays: 0, ease: 2.5, reps: 0, nextReview: Date.now(), favourite: false,
    };
    const next = { ...prev, favourite: !prev.favourite };
    await db.vocabProgress.put(next);
    setProg((p) => ({ ...p, [v.id]: next }));
  };

  const speakWord = (w: string) => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(w);
        u.lang = 'en-GB';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    } catch { /* graceful fallback */ }
  };

  const mastered = Object.values(prog).filter((p) => p.state === 'mastered' || p.state === 'familiar').length;
  const activeCard = filtered[cardIdx];
  const cleanHi = (s: string) => cleanDevanagariArtifacts(s);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Vocabulary Master ({items.length.toLocaleString()})</h1>
          <p className="text-xs text-muted">
            Familiar / Mastered: <b>{mastered}</b> &middot; Must Learn / High Priority / Advanced &middot; 100-Day Plan &middot; Flashcards
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadVocabularyPdf(filtered, letter === 'ALL' ? 'All_Letters' : `Letter_${letter}`)}
            className="btn-ghost py-1.5 px-3 text-xs"
          >
            <Download className="w-3.5 h-3.5" /> PDF ({filtered.length})
          </button>
          <button
            onClick={() => setMode('dictionary')}
            className={mode === 'dictionary' ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
          >
            Dictionary
          </button>
          <button
            onClick={() => { setMode('flashcards'); setCardIdx(0); setRevealed(false); }}
            className={mode === 'flashcards' ? 'btn-teal py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
          >
            Flashcards
          </button>
        </div>
      </div>

      <div className="sticky top-14 z-20 card p-3.5 space-y-2.5 backdrop-blur" style={{ backgroundColor: 'var(--header-bg)' }}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5 flex-1 min-w-[200px]" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <Search className="w-4 h-4 text-muted" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); resetPaging(); }}
              placeholder="Search word, English meaning, Hindi, synonym..."
              className="flex-1 bg-transparent text-sm outline-none"
            />
          </div>

          <select
            aria-label="Filter by priority tier"
            value={tierFilter}
            onChange={(e) => { setTierFilter(e.target.value as TierFilter); resetPaging(); }}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
          >
            <option value="all">All Priorities</option>
            <option value="1">Tier 1: Must Learn</option>
            <option value="2">Tier 2: High Priority</option>
            <option value="3">Tier 3: Advanced</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); resetPaging(); }}
            className="rounded-lg border px-2.5 py-1.5 text-xs max-w-[190px]"
          >
            <option value="all">All Categories</option>
            {categories.map(([cat, count]) => (
              <option key={cat} value={cat}>{cat} ({count})</option>
            ))}
          </select>

          <select
            aria-label="Filter by 100-day revision day"
            value={dayFilter}
            onChange={(e) => { setDayFilter(e.target.value); resetPaging(); }}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
          >
            <option value="all">100-Day Plan (All)</option>
            {Array.from({ length: 100 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={String(d)}>Day {d} (30 words)</option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as StatusFilter); resetPaging(); }}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
          >
            <option value="all">All Words</option>
            <option value="pyq">PYQ-Linked</option>
            <option value="fav">Bookmarked</option>
            <option value="due">Due for Review</option>
            <option value="familiar">Familiar</option>
            <option value="mastered">Mastered</option>
          </select>

          {mode === 'dictionary' && (
            <div className="inline-flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              {([
                ['compact', LayoutGrid, 'Compact'],
                ['detailed', List, 'Detailed'],
                ['table', Table2, 'Table'],
              ] as const).map(([vm, Icon, lbl]) => (
                <button
                  key={vm}
                  onClick={() => changeView(vm)}
                  title={lbl}
                  aria-label={`${lbl} view`}
                  className={`px-2.5 py-1.5 text-xs flex items-center gap-1 ${viewMode === vm ? 'bg-indigo-600 text-white' : 'hover:opacity-80'}`}
                >
                  <Icon className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{lbl}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {['ALL', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')].map((l) => (
            <button
              key={l}
              onClick={() => { setLetter(l); resetPaging(); }}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${letter === l ? 'bg-indigo-600 text-white' : 'badge-theme hover:opacity-80'}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {mode === 'dictionary' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>
              Showing <b>{pageItems.length.toLocaleString()}</b> of <b>{filtered.length.toLocaleString()}</b> matching words
            </span>
            <Link to="/topic-practice?section=vocabulary&level=all&autostart=1" className="font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
              Practice Vocabulary MCQs (1,500) &rarr;
            </Link>
          </div>

          {viewMode === 'table' ? (
            <div className="card overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr style={{ backgroundColor: 'var(--table-head-bg)', color: 'var(--table-head-text)' }}>
                    <th className="p-2.5 text-left">Word / IPA (US)</th>
                    <th className="p-2.5 text-left">English Meaning</th>
                    <th className="p-2.5 text-left">Hindi</th>
                    <th className="p-2.5 text-left">Syn / Ant</th>
                    <th className="p-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((v, ri) => {
                    const p = prog[v.id];
                    return (
                      <tr key={v.id} style={ri % 2 === 1 ? { backgroundColor: 'var(--table-row-alt)' } : undefined}>
                        <td className="p-2.5 border-t font-bold whitespace-nowrap" style={{ borderColor: 'var(--border-subtle)' }}>
                          <div className="flex items-center gap-1.5">
                            <span>{v.word}</span>
                            <button onClick={() => speakWord(v.word)} aria-label={`Pronounce ${v.word}`} className="text-muted hover:text-teal-600"><Volume2 className="w-3 h-3" /></button>
                            {v.pyqIds?.length ? (
                              <Link to={`/pyq?q=${v.pyqIds[0]}`} className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 hover:underline">
                                PYQ
                              </Link>
                            ) : null}
                          </div>
                          {v.ipaUs && <div className="text-[11px] font-normal text-muted">/{v.ipaUs}/</div>}
                        </td>
                        <td className="p-2.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>{v.meaning}</td>
                        <td className="p-2.5 border-t hindi text-cyan-800 dark:text-cyan-300" style={{ borderColor: 'var(--border-subtle)' }}>{cleanHi(v.hindi)}</td>
                        <td className="p-2.5 border-t text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
                          {v.synonyms && <div><b>S:</b> {v.synonyms}</div>}
                          {v.antonyms && <div><b>A:</b> {v.antonyms}</div>}
                        </td>
                        <td className="p-2.5 border-t text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                          <button onClick={() => toggleFav(v)} aria-label="Toggle bookmark">
                            <Star className={`w-3.5 h-3.5 ${p?.favourite ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : viewMode === 'compact' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {pageItems.map((v) => {
                const p = prog[v.id];
                const tier = v.priorityTier ? TIER_LABELS[v.priorityTier] : null;
                return (
                  <div key={v.id} className="card card-interactive p-3 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-sm font-bold truncate">{v.word}</span>
                        <button onClick={() => speakWord(v.word)} aria-label={`Pronounce ${v.word}`} className="text-muted hover:text-teal-600 shrink-0"><Volume2 className="w-3 h-3" /></button>
                        {v.pyqIds?.length ? (
                          <Link to={`/pyq?q=${v.pyqIds[0]}`} className="text-[11px] font-bold px-1 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 shrink-0 hover:underline">
                            PYQ
                          </Link>
                        ) : null}
                      </div>
                      <button onClick={() => toggleFav(v)} aria-label="Toggle bookmark" className="shrink-0">
                        <Star className={`w-3.5 h-3.5 ${p?.favourite ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
                      </button>
                    </div>
                    {v.ipaUs && <div className="text-[11px] text-muted leading-none">/{v.ipaUs}/</div>}
                    <div className="text-xs text-secondary leading-snug">{v.meaning}</div>
                    {v.hindi && <div className="text-xs text-cyan-800 dark:text-cyan-300 hindi leading-snug">{cleanHi(v.hindi)}</div>}
                    {(tier || v.revisionDay) && (
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        {tier && <span className={`text-[11px] font-semibold px-1.5 py-0.2 rounded border ${tier.cls}`}>{tier.label}</span>}
                        {v.revisionDay && <span className="text-[11px] text-muted">D{v.revisionDay}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pageItems.map((v) => {
                const p = prog[v.id];
                const tier = v.priorityTier ? TIER_LABELS[v.priorityTier] : null;
                return (
                  <div key={v.id} className="card card-interactive p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-base font-bold">{v.word}</span>
                        {v.ipaUs && <span className="text-xs text-muted font-normal">/{v.ipaUs}/</span>}
                        <button onClick={() => speakWord(v.word)} aria-label={`Pronounce ${v.word}`} className="text-muted hover:text-teal-600"><Volume2 className="w-3.5 h-3.5" /></button>
                        {tier && <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded border ${tier.cls}`}>{tier.label}</span>}
                        {v.revisionDay && <span className="text-[11px] px-1.5 py-0.5 rounded badge-theme">Day {v.revisionDay}</span>}
                        {v.pyqIds?.length ? (
                          <Link to={`/pyq?q=${v.pyqIds[0]}`} className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 hover:underline">
                            PYQ ({v.pyqIds.length})
                          </Link>
                        ) : null}
                        {p && <span className="text-[11px] uppercase font-bold px-1.5 py-0.5 rounded badge-theme">{p.state}</span>}
                      </div>
                      <button onClick={() => toggleFav(v)} aria-label="Toggle bookmark">
                        <Star className={`w-4 h-4 ${p?.favourite ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
                      </button>
                    </div>
                    <div className="text-sm">{v.meaning}</div>
                    {v.hindi && <div className="text-sm text-cyan-800 dark:text-cyan-300 hindi font-medium">{cleanHi(v.hindi)}</div>}
                    {(v.synonyms || v.antonyms) && (
                      <div className="text-xs text-muted">
                        {v.synonyms && <span><b>Syn:</b> {v.synonyms} </span>}
                        {v.antonyms && <span>&middot; <b>Ant:</b> {v.antonyms}</span>}
                      </div>
                    )}
                    {v.example && <div className="text-xs italic text-muted">&ldquo;{v.example}&rdquo;</div>}
                  </div>
                );
              })}
            </div>
          )}

          {filtered.length > visibleLimit && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + RENDER_STEP)}
                className="btn-primary py-2 px-5 text-xs"
              >
                Load More (+{Math.min(RENDER_STEP, filtered.length - visibleLimit)})
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filtered.length)}
                className="btn-ghost py-2 px-4 text-xs"
              >
                Show All ({filtered.length.toLocaleString()})
              </button>
            </div>
          )}

          <div className="text-[11px] text-muted text-center pt-2">
            US pronunciation hints powered by CMUdict (BSD-style license in <code>public/data/CMUdict-LICENSE.txt</code>).
          </div>

          {showTop && (
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="fixed bottom-6 right-6 z-30 btn-primary rounded-full shadow-lg py-2 px-3.5 text-xs"
              aria-label="Back to top"
            >
              <ArrowUp className="w-4 h-4" /> Top
            </button>
          )}
        </>
      ) : activeCard ? (
        <div className="max-w-xl mx-auto card p-6 text-center space-y-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Card {cardIdx + 1} of {filtered.length.toLocaleString()}</span>
            {activeCard.priorityTier && TIER_LABELS[activeCard.priorityTier] && (
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${TIER_LABELS[activeCard.priorityTier].cls}`}>
                {TIER_LABELS[activeCard.priorityTier].label}{activeCard.revisionDay ? ` · Day ${activeCard.revisionDay}` : ''}
              </span>
            )}
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <div className="text-3xl font-bold">{activeCard.word}</div>
              <button onClick={() => speakWord(activeCard.word)} aria-label={`Pronounce ${activeCard.word}`} className="text-muted hover:text-teal-600">
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
            {activeCard.ipaUs && <div className="text-xs text-muted">/{activeCard.ipaUs}/ (US approx.)</div>}
          </div>
          {!revealed ? (
            <button onClick={() => setRevealed(true)} className="btn-primary px-6 py-2.5">
              <RotateCcw className="w-4 h-4" /> Reveal Meaning &amp; Hindi
            </button>
          ) : (
            <div className="space-y-3 text-left border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
              <div><b>English:</b> {activeCard.meaning}</div>
              {activeCard.hindi && <div className="hindi text-cyan-800 dark:text-cyan-300"><b>Hindi:</b> {cleanHi(activeCard.hindi)}</div>}
              {activeCard.synonyms && <div className="text-sm"><b>Synonyms:</b> {activeCard.synonyms}</div>}
              {activeCard.antonyms && <div className="text-sm"><b>Antonyms:</b> {activeCard.antonyms}</div>}
              {activeCard.example && <div className="text-sm italic text-muted">&ldquo;{activeCard.example}&rdquo;</div>}
              {activeCard.pyqIds?.length ? (
                <div className="text-xs">
                  <b>PYQ Link:</b>{' '}
                  <Link to={`/pyq?q=${activeCard.pyqIds[0]}`} className="text-teal-700 dark:text-teal-300 font-semibold hover:underline">
                    View Official PYQ ({activeCard.pyqIds[0]}) &rarr;
                  </Link>
                </div>
              ) : null}
              <div className="grid grid-cols-4 gap-2 pt-3">
                <button onClick={() => rateCard('again')} className="rounded-lg bg-rose-600 text-white py-2 text-xs font-bold hover:bg-rose-500">
                  <div>Again</div><div className="text-[11px] font-normal opacity-90">12h</div>
                </button>
                <button onClick={() => rateCard('hard')} className="rounded-lg bg-amber-600 text-white py-2 text-xs font-bold hover:bg-amber-500">
                  <div>Hard</div><div className="text-[11px] font-normal opacity-90">1d</div>
                </button>
                <button onClick={() => rateCard('good')} className="rounded-lg bg-teal-700 text-white py-2 text-xs font-bold hover:bg-teal-600">
                  <div>Good</div><div className="text-[11px] font-normal opacity-90">1d → 3d</div>
                </button>
                <button onClick={() => rateCard('easy')} className="rounded-lg bg-emerald-700 text-white py-2 text-xs font-bold hover:bg-emerald-600">
                  <div>Easy</div><div className="text-[11px] font-normal opacity-90">4d+</div>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card p-8 text-center text-sm text-muted">No vocabulary cards match your filter.</div>
      )}
    </div>
  );
};
