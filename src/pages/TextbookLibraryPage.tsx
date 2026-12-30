import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookMarked, BookOpen, CheckCircle2, ExternalLink, Filter, Layers, Search, Sparkles } from 'lucide-react';
import { db } from '../storage/db';
import { contentService } from '../services/contentService';
import { ACADEMIC_REFERENCES, type ReferenceCategory } from '../data/textbookReferences';
import { TextbookReferenceCard } from '../components/TextbookReferenceCard';

interface MatrixChapter {
  board: string;
  schoolClass: string;
  textbook: string;
  bookType?: string;
  chapterId: string;
  chapterTitle: string;
  existingMcqCount: number;
  targetMcqCount: number;
  deficit: number;
  sourceFiles: Record<string, number>;
  teachingLevels?: string[];
  officialPortalUrl?: string;
  isSeriesOverview?: boolean;
  validationStatus?: string;
}

interface MatrixPayload {
  validatedAt?: string;
  totalQuestionsMapped: number;
  realChapterCount?: number;
  seriesOverviewCount?: number;
  fixedBoardAssignments?: number;
  fixedClassAssignments?: number;
  chapters: MatrixChapter[];
}

const CLASS_ORDER = ['Class 6', 'Class 7', 'Class 8', 'Classes 6–8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Classes 11–12'];

const STANDALONE_CHAPTER_ROUTES: Record<string, string> = {
  'bihar-scert-class-12-rainbow-ii-indian-civilization-culture': '/study/ncert-scert/rainbow2-prose-01',
  'bihar-scert-class-12-rainbow-ii-indian-civilization-and-culture': '/study/ncert-scert/rainbow2-prose-01',
  'bihar-scert-class-12-rainbow-ii-bharat-is-my-home': '/study/ncert-scert/rainbow2-prose-02',
  'bihar-scert-class-12-rainbow-ii-a-pinch-of-snuff': '/study/ncert-scert/rainbow2-prose-03',
  'bihar-scert-class-12-rainbow-ii-i-have-a-dream': '/study/ncert-scert/rainbow2-prose-04',
  'bihar-scert-class-12-rainbow-ii-ideas-that-have-helped-mankind': '/study/ncert-scert/rainbow2-prose-05',
  'bihar-scert-class-12-rainbow-ii-the-artist': '/study/ncert-scert/rainbow2-prose-06',
  'bihar-scert-class-12-rainbow-ii-a-child-is-born': '/study/ncert-scert/rainbow2-prose-07',
  'bihar-scert-class-12-rainbow-ii-how-free-is-the-press': '/study/ncert-scert/rainbow2-prose-08',
  'bihar-scert-class-12-rainbow-ii-the-earth': '/study/ncert-scert/rainbow2-prose-09',
  'bihar-scert-class-12-rainbow-ii-india-through-a-traveller': '/study/ncert-scert/rainbow2-prose-10',
  'bihar-scert-class-12-rainbow-ii-a-marriage-proposal-scert': '/study/ncert-scert/rainbow2-prose-11',
  'bihar-scert-class-12-rainbow-ii-sweetest-love-i-do-not-goe': '/study/ncert-scert/rainbow2-poetry-01',
  'bihar-scert-class-12-rainbow-ii-song-of-myself': '/study/ncert-scert/rainbow2-poetry-02',
  'bihar-scert-class-12-rainbow-ii-now-the-leaves-are-falling-fast': '/study/ncert-scert/rainbow2-poetry-03',
  'bihar-scert-class-12-rainbow-ii-ode-to-autumn': '/study/ncert-scert/rainbow2-poetry-04',
  'bihar-scert-class-12-rainbow-ii-an-epitaph': '/study/ncert-scert/rainbow2-poetry-05',
  'bihar-scert-class-12-rainbow-ii-the-soldier': '/study/ncert-scert/rainbow2-poetry-06',
  'bihar-scert-class-12-rainbow-ii-macavity-the-mystery-cat': '/study/ncert-scert/rainbow2-poetry-07',
  'bihar-scert-class-12-rainbow-ii-fire-hymn': '/study/ncert-scert/rainbow2-poetry-08',
  'bihar-scert-class-12-rainbow-ii-snake': '/study/ncert-scert/rainbow2-poetry-09',
  'bihar-scert-class-12-rainbow-ii-my-grandmother': '/study/ncert-scert/rainbow2-poetry-10',
  'bihar-scert-class-10-panorama-ii-the-pace-for-living': '/study/ncert-scert/panorama2-prose-01',
  'bihar-scert-class-10-panorama-ii-me-and-the-ecology-bit': '/study/ncert-scert/panorama2-prose-02',
  'bihar-scert-class-10-panorama-ii-gillu': '/study/ncert-scert/panorama2-prose-03',
  'bihar-scert-class-10-panorama-ii-what-is-wrong-with-indian-films': '/study/ncert-scert/panorama2-prose-04',
  'bihar-scert-class-10-panorama-ii-acceptance-speech': '/study/ncert-scert/panorama2-prose-05',
  'bihar-scert-class-10-panorama-ii-god-made-the-country': '/study/ncert-scert/panorama2-poetry-01',
  'bihar-scert-class-10-panorama-ii-ode-on-solitude': '/study/ncert-scert/panorama2-poetry-02',
  'bihar-scert-class-10-panorama-ii-polythene-bag': '/study/ncert-scert/panorama2-poetry-03',
  'bihar-scert-class-10-panorama-ii-the-empty-heart': '/study/ncert-scert/panorama2-poetry-04',
  'bihar-scert-class-10-panorama-ii-koel': '/study/ncert-scert/panorama2-poetry-05',
  'bihar-scert-class-10-panorama-ii-the-sleeping-porter': '/study/ncert-scert/panorama2-poetry-06',
  'bihar-scert-class-10-panorama-ii-martha': '/study/ncert-scert/panorama2-poetry-07',
};

function sectionFromSourceFiles(sf: Record<string, number>): string {
  const keys = Object.keys(sf).filter((k) => sf[k] > 0);
  if (keys.length > 1) return 'all';
  if (keys.includes('textbooks-68.json')) return 'textbooks-68';
  if (keys.includes('textbooks-910.json')) return 'textbooks-910';
  if (keys.includes('textbooks-1112.json')) return 'textbooks-1112';
  return 'textbooks-shared';
}

export const TextbookLibraryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: 'library' | 'references' = searchParams.get('tab') === 'references' ? 'references' : 'library';
  const [data, setData] = useState<MatrixPayload | null>(null);
  const [board, setBoard] = useState<'ALL' | 'NCERT' | 'Bihar SCERT'>('ALL');
  const [teachingLevel, setTeachingLevel] = useState<'ALL' | '6-8' | '9-10' | '11-12'>('ALL');
  const [schoolClass, setSchoolClass] = useState<string>('ALL');
  const [refCat, setRefCat] = useState<'ALL' | ReferenceCategory>('ALL');
  const [search, setSearch] = useState('');
  const [showOverview, setShowOverview] = useState(false);
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(new Set());
  const [attemptedByQid, setAttemptedByQid] = useState<Map<string, boolean>>(new Map());
  const [dynamicRoutes, setDynamicRoutes] = useState<Record<string, string>>({});

  const switchTab = (next: 'library' | 'references') => {
    const sp = new URLSearchParams(searchParams);
    if (next === 'references') sp.set('tab', 'references');
    else sp.delete('tab');
    setSearchParams(sp, { replace: true });
  };

  useEffect(() => {
    fetch('./data/textbook-chapter-matrix.json')
      .then((r) => r.json())
      .then((json: MatrixPayload) => setData(json))
      .catch(() => {});
    contentService.getLessonModule('ncert-scert')
      .then((mod) => {
        const routes: Record<string, string> = {};
        for (const l of mod.lessons) {
          const cid = l.practiceFilter?.chapterId;
          if (cid) routes[cid] = `/study/ncert-scert/${l.id}`;
        }
        setDynamicRoutes(routes);
      })
      .catch(() => {});
    db.completed.where('kind').equals('lesson').toArray()
      .then((arr) => setCompletedLessons(new Set(arr.map((c) => c.id))))
      .catch(() => {});
    db.attempts.toArray()
      .then((atts) => {
        const latest = new Map<string, boolean>();
        atts.forEach((a) => latest.set(a.questionId, a.isCorrect));
        setAttemptedByQid(latest);
      })
      .catch(() => {});
  }, []);

  const chapters = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.chapters.filter((ch) => {
      if (!showOverview && ch.isSeriesOverview) return false;
      if (board !== 'ALL' && ch.board !== board) return false;
      if (schoolClass !== 'ALL' && ch.schoolClass !== schoolClass) return false;
      if (teachingLevel !== 'ALL' && !(ch.teachingLevels || []).includes(teachingLevel)) return false;
      if (q && !(`${ch.textbook} ${ch.chapterTitle} ${ch.schoolClass} ${ch.board}`.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [data, board, schoolClass, teachingLevel, search, showOverview]);

  const filteredRefs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ACADEMIC_REFERENCES.filter((r) => {
      if (teachingLevel !== 'ALL' && !r.levels.includes(teachingLevel)) return false;
      if (refCat !== 'ALL' && r.category !== refCat) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.keyChapters.toLowerCase().includes(q) ||
        r.authority.toLowerCase().includes(q) ||
        (r.author?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [teachingLevel, refCat, search]);

  const classOptions = useMemo(() => {
    if (!data) return [];
    const s = new Set(data.chapters.filter((c) => !c.isSeriesOverview && (board === 'ALL' || c.board === board)).map((c) => c.schoolClass));
    return CLASS_ORDER.filter((c) => s.has(c));
  }, [data, board]);

  // Group visibly by Board -> School Class -> Textbook (NO nested accordions — every chapter directly clickable!)
  const groupedBooks = useMemo(() => {
    const map = new Map<string, { board: string; schoolClass: string; textbook: string; bookType: string; portalUrl?: string; chapters: MatrixChapter[] }>();
    for (const ch of chapters) {
      const k = `${ch.board}||${ch.schoolClass}||${ch.textbook}`;
      let g = map.get(k);
      if (!g) {
        g = { board: ch.board, schoolClass: ch.schoolClass, textbook: ch.textbook, bookType: ch.bookType || 'Reader', portalUrl: ch.officialPortalUrl, chapters: [] };
        map.set(k, g);
      }
      g.chapters.push(ch);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.board !== b.board) return a.board.localeCompare(b.board);
      const ca = CLASS_ORDER.indexOf(a.schoolClass);
      const cb = CLASS_ORDER.indexOf(b.schoolClass);
      if (ca !== cb) return ca - cb;
      return a.textbook.localeCompare(b.textbook);
    });
  }, [chapters]);

  const totalQs = chapters.reduce((s, c) => s + c.existingMcqCount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Unified Textbook Library</h1>
          <p className="text-xs text-muted mt-0.5">
            One place for <b>NCERT</b>, <b>Bihar SCERT</b> &amp; <b>Additional References</b> &middot; Board &rarr; Class &rarr; Textbook &rarr; Chapter.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="https://ncert.nic.in/textbook.php" target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-3 text-xs">
            NCERT Portal <ExternalLink className="w-3 h-3" />
          </a>
          <a href="https://scert.bihar.gov.in/" target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-3 text-xs">
            Bihar SCERT Portal <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Unified Primary / Secondary Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--border)' }}>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => { switchTab('library'); setBoard('NCERT'); setSchoolClass('ALL'); }}
            className={activeTab === 'library' && board === 'NCERT' ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
          >
            <BookOpen className="w-3.5 h-3.5" /> NCERT
          </button>
          <button
            type="button"
            onClick={() => { switchTab('library'); setBoard('Bihar SCERT'); setSchoolClass('ALL'); }}
            className={activeTab === 'library' && board === 'Bihar SCERT' ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
          >
            <BookOpen className="w-3.5 h-3.5" /> Bihar SCERT
          </button>
          <button
            type="button"
            onClick={() => { switchTab('library'); setBoard('ALL'); setSchoolClass('ALL'); }}
            className={activeTab === 'library' && board === 'ALL' ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
          >
            All Textbooks ({data?.realChapterCount ?? 0})
          </button>
        </div>
        <button
          type="button"
          onClick={() => switchTab('references')}
          className={activeTab === 'references' ? 'btn-teal py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}
        >
          <BookMarked className="w-3.5 h-3.5" /> Additional References ({ACADEMIC_REFERENCES.length})
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold text-muted uppercase">Validated Chapters</div>
          <div className="text-2xl font-bold mt-1">{data?.realChapterCount ?? 0}</div>
          <div className="text-[11px] text-muted">{data?.seriesOverviewCount ?? 0} series overviews excluded</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold text-muted uppercase">Matching Chapters</div>
          <div className="text-2xl font-bold mt-1">{chapters.length}</div>
          <div className="text-[11px] text-muted">Across {groupedBooks.length} textbooks</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold text-muted uppercase">Mapped Verified MCQs</div>
          <div className="text-2xl font-bold mt-1">{totalQs.toLocaleString()}</div>
          <div className="text-[11px] text-muted">Of {data?.totalQuestionsMapped ?? 0} total textbook Qs</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold text-muted uppercase">Your Reading Progress</div>
          <div className="text-2xl font-bold mt-1">{completedLessons.size}</div>
          <div className="text-[11px] text-muted">Lessons marked complete</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-muted" />
          <select
            value={teachingLevel}
            onChange={(e) => setTeachingLevel(e.target.value as 'ALL' | '6-8' | '9-10' | '11-12')}
            className="rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Filter by target TRE teaching level"
          >
            <option value="ALL">All TRE Levels</option>
            <option value="6-8">TRE 6–8</option>
            <option value="9-10">TRE 9–10</option>
            <option value="11-12">TRE 11–12</option>
          </select>
        </div>

        {activeTab === 'library' ? (
          <select
            value={schoolClass}
            onChange={(e) => setSchoolClass(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Filter by school class"
          >
            <option value="ALL">All Classes (6–12)</option>
            {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        ) : (
          <select
            value={refCat}
            onChange={(e) => setRefCat(e.target.value as 'ALL' | ReferenceCategory)}
            className="rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Filter references by source type"
          >
            <option value="ALL">All Sources</option>
            <option value="official">Official BPSC</option>
            <option value="literature">Public-Domain Lit</option>
            <option value="ncert">NCERT Guides</option>
            <option value="scert">Bihar SCERT Guides</option>
          </select>
        )}

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={activeTab === 'library' ? 'Search textbook or chapter title...' : 'Search reference, author, or portal...'}
            className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs bg-transparent"
            style={{ borderColor: 'var(--border)' }}
          />
        </div>

        {activeTab === 'library' && (
          <label className="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer">
            <input type="checkbox" checked={showOverview} onChange={(e) => setShowOverview(e.target.checked)} />
            Show series overviews
          </label>
        )}
      </div>

      {activeTab === 'references' ? (
        <div className="space-y-4">
          <p className="text-xs text-muted">
            Copyright-compliant bibliographic references to official NCERT, Bihar SCERT, BPSC portals, and legally accessible public-domain literature. No third-party textbooks are mirrored or bundled.
          </p>
          {filteredRefs.length === 0 ? (
            <div className="card p-8 text-center text-sm text-muted">No references match your current filter.</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredRefs.map((ref) => (
                <TextbookReferenceCard key={ref.id} reference={ref} />
              ))}
            </div>
          )}
        </div>
      ) : (
      /* Directly Visible Textbook & Chapter Cards */
      <div className="space-y-5">
        {groupedBooks.map((book) => (
          <section key={`${book.board}-${book.schoolClass}-${book.textbook}`} className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                  <span className="badge-theme px-2 py-0.5 rounded">{book.board}</span>
                  <span className="text-indigo-700 dark:text-indigo-300">{book.schoolClass}</span>
                  <span className="text-muted">&middot; {book.bookType}</span>
                </div>
                <h2 className="text-lg font-bold mt-0.5">{book.textbook}</h2>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted font-semibold">{book.chapters.length} chapters</span>
                {book.portalUrl && (
                  <a href={book.portalUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1 px-2.5 text-xs">
                    Official Portal <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {book.chapters.map((ch) => {
                const sec = sectionFromSourceFiles(ch.sourceFiles);
                const noteRoute = dynamicRoutes[ch.chapterId] || STANDALONE_CHAPTER_ROUTES[ch.chapterId];
                const lessonId = noteRoute ? noteRoute.split('/').pop() || '' : '';
                const isRead = Boolean(lessonId && completedLessons.has(lessonId));
                const origUrl = ch.officialPortalUrl || book.portalUrl || (ch.board === 'NCERT' ? 'https://ncert.nic.in/textbook.php' : 'https://scert.bihar.gov.in/');
                return (
                  <div key={ch.chapterId} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{ch.chapterTitle}</span>
                        {noteRoute && (
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${isRead ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'}`}>
                            {isRead && <CheckCircle2 className="w-3 h-3" />}
                            {isRead ? 'Read' : 'Notes Ready'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted mt-0.5">
                        <span>{ch.existingMcqCount} practice {ch.existingMcqCount === 1 ? 'question' : 'questions'} available</span>
                        {ch.teachingLevels && ch.teachingLevels.length > 0 && (
                          <span>&middot; Recruitment Level: {ch.teachingLevels.join(', ')}</span>
                        )}
                        {attemptedByQid.size > 0 && (
                          <span>&middot; Live practice tracking active</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {noteRoute ? (
                        <Link to={noteRoute} className="btn-primary py-1 px-2.5 text-xs">
                          <Sparkles className="w-3.5 h-3.5" /> Read Notes
                        </Link>
                      ) : (
                        <span className="text-[11px] font-medium px-2 py-1 rounded border text-muted" style={{ borderColor: 'var(--border)' }}>
                          Notes Pending
                        </span>
                      )}
                      <Link
                        to={`/topic-practice?section=${encodeURIComponent(sec)}&chapter=${encodeURIComponent(ch.chapterId)}&autostart=1`}
                        className="btn-teal py-1 px-2.5 text-xs"
                      >
                        <Layers className="w-3.5 h-3.5" /> Practise MCQs ({ch.existingMcqCount})
                      </Link>
                      <a
                        href={origUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost py-1 px-2.5 text-xs"
                        title="Opens the official board textbook portal"
                      >
                        Open textbook portal <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      )}
    </div>
  );
};
