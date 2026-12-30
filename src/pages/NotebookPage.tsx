import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Copy, Download, Eraser, Highlighter, PenTool, Pencil, Plus, Printer, Redo2, Trash2, Undo2,
} from 'lucide-react';
import { downloadNotebookPdf } from '../services/pdfService';
import { getActiveDbUserId } from '../storage/db';

type Tool = 'pen' | 'pencil' | 'highlighter' | 'eraser';
type PaperStyle = 'blank' | 'ruled' | 'grid' | 'dotted';

interface Point { x: number; y: number; p?: number; }
interface Stroke {
  tool: Tool;
  color: string;
  width: number;
  points: Point[];
}
interface NotebookPageData {
  id: string;
  paper: PaperStyle;
  strokes: Stroke[];
}
interface NotebookDoc {
  id: string;
  title: string;
  subject: string;
  pages: NotebookPageData[];
  updatedAt: number;
}

const COLORS = ['#0f2342', '#1b3b6f', '#0f766e', '#b91c1c', '#15803d', '#eab308', '#7e22ce', '#ffffff'];

function storageKey(): string {
  const uid = getActiveDbUserId() || 'guest';
  return `tre_handwritten_notebooks_${uid}`;
}

function drawPaper(ctx: CanvasRenderingContext2D, w: number, h: number, style: PaperStyle) {
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, w, h);
  if (style === 'blank') return;
  ctx.strokeStyle = '#cbd5e1';
  ctx.fillStyle = '#94a3b8';
  ctx.lineWidth = 0.8;
  if (style === 'ruled') {
    for (let y = 36; y < h; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = '#f87171';
    ctx.beginPath(); ctx.moveTo(56, 0); ctx.lineTo(56, h); ctx.stroke();
  } else if (style === 'grid') {
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  } else if (style === 'dotted') {
    for (let x = 24; x < w; x += 24) {
      for (let y = 24; y < h; y += 24) {
        ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function renderStrokes(ctx: CanvasRenderingContext2D, w: number, h: number, page: NotebookPageData) {
  drawPaper(ctx, w, h, page.paper);
  for (const s of page.strokes) {
    if (s.points.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (s.tool === 'eraser') {
      ctx.strokeStyle = '#fffdf8';
      ctx.lineWidth = s.width * 3.5;
      ctx.globalAlpha = 1;
    } else if (s.tool === 'highlighter') {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width * 4.5;
      ctx.globalAlpha = 0.28;
    } else if (s.tool === 'pencil') {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1, s.width * 0.75);
      ctx.globalAlpha = 0.72;
    } else {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.moveTo(s.points[0].x, s.points[0].y);
    for (let i = 1; i < s.points.length; i++) {
      ctx.lineTo(s.points[i].x, s.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export const NotebookPage: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const [books, setBooks] = useState<NotebookDoc[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey());
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return [{
      id: `nb-${Date.now()}`,
      title: 'My TRE English Notes',
      subject: 'English Grammar',
      updatedAt: Date.now(),
      pages: [{ id: `pg-${Date.now()}`, paper: 'ruled', strokes: [] }],
    }];
  });
  const [activeBookIdx, setActiveBookIdx] = useState(0);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#0f2342');
  const [width, setWidth] = useState(3);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);

  const book = books[activeBookIdx] ?? books[0];
  const page = book?.pages[activePageIdx] ?? book?.pages[0];

  // Auto-save editable stroke JSON scoped strictly per user UUID
  useEffect(() => {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(books));
    } catch { /* ignore quota errors */ }
  }, [books]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !page) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderStrokes(ctx, c.width, c.height, page);
  }, [page]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
      p: e.pressure || 0.5,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPos(e);
    drawingRef.current = { tool, color, width, points: [pt] };
    setRedoStack([]);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !page) return;
    const pt = getPos(e);
    drawingRef.current.points.push(pt);
    const c = canvasRef.current!;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderStrokes(ctx, c.width, c.height, { ...page, strokes: [...page.strokes, drawingRef.current] });
  };

  const onPointerUp = () => {
    if (!drawingRef.current || !page || !book) return;
    const finalStroke = drawingRef.current;
    drawingRef.current = null;
    if (finalStroke.points.length < 2) return;
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : {
      ...b, updatedAt: Date.now(),
      pages: b.pages.map((p, pi) => pi !== activePageIdx ? p : { ...p, strokes: [...p.strokes, finalStroke] }),
    }));
  };

  const undo = () => {
    if (!page || page.strokes.length === 0) return;
    const popped = page.strokes[page.strokes.length - 1];
    setRedoStack((r) => [...r, popped]);
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : {
      ...b, pages: b.pages.map((p, pi) => pi !== activePageIdx ? p : { ...p, strokes: p.strokes.slice(0, -1) }),
    }));
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const restored = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : {
      ...b, pages: b.pages.map((p, pi) => pi !== activePageIdx ? p : { ...p, strokes: [...p.strokes, restored] }),
    }));
  };

  const addPage = (dup = false) => {
    const newPg: NotebookPageData = {
      id: `pg-${Date.now()}`,
      paper: page.paper,
      strokes: dup ? JSON.parse(JSON.stringify(page.strokes)) : [],
    };
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : { ...b, pages: [...b.pages, newPg] }));
    setActivePageIdx(book.pages.length);
  };

  const addNotebook = () => {
    const title = window.prompt('Notebook title:', `Notes ${books.length + 1}`);
    if (!title?.trim()) return;
    setBooks((prev) => [...prev, {
      id: `nb-${Date.now()}`, title: title.trim(), subject: 'English',
      updatedAt: Date.now(), pages: [{ id: `pg-${Date.now()}`, paper: 'ruled', strokes: [] }],
    }]);
    setActiveBookIdx(books.length);
    setActivePageIdx(0);
  };

  const exportPNG = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${book.title.replace(/\s+/g, '_')}_p${activePageIdx + 1}.png`;
    a.click();
  };

  const exportPDF = () => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 1100;
    offscreen.height = 720;
    const octx = offscreen.getContext('2d');
    if (!octx) return;
    const urls = book.pages.map((pg) => {
      renderStrokes(octx, offscreen.width, offscreen.height, pg);
      return offscreen.toDataURL('image/png');
    });
    downloadNotebookPdf(book.title, urls);
  };

  const deletePage = (idxToDel: number) => {
    if (book.pages.length <= 1) {
      window.alert('A notebook must have at least one page.');
      return;
    }
    if (!window.confirm(`Delete Page ${idxToDel + 1}? This cannot be undone.`)) return;
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : {
      ...b, updatedAt: Date.now(), pages: b.pages.filter((_, pi) => pi !== idxToDel),
    }));
    setActivePageIdx((cur) => Math.max(0, Math.min(cur, book.pages.length - 2)));
  };

  const movePage = (dir: -1 | 1) => {
    const target = activePageIdx + dir;
    if (target < 0 || target >= book.pages.length) return;
    setBooks((prev) => prev.map((b, bi) => {
      if (bi !== activeBookIdx) return b;
      const arr = [...b.pages];
      [arr[activePageIdx], arr[target]] = [arr[target], arr[activePageIdx]];
      return { ...b, updatedAt: Date.now(), pages: arr };
    }));
    setActivePageIdx(target);
  };

  const setSubject = (subject: string) => {
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : { ...b, subject, updatedAt: Date.now() }));
  };

  const setPaper = (paper: PaperStyle) => {
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : {
      ...b, pages: b.pages.map((p, pi) => pi !== activePageIdx ? p : { ...p, paper }),
    }));
  };

  const clearPage = () => {
    if (!window.confirm('Clear all ink on this page?')) return;
    setBooks((prev) => prev.map((b, bi) => bi !== activeBookIdx ? b : {
      ...b, pages: b.pages.map((p, pi) => pi !== activePageIdx ? p : { ...p, strokes: [] }),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Handwritten Notebook</h1>
          <p className="text-xs text-muted">Write with finger, stylus, or mouse. Editable strokes auto-save privately to your account.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={addNotebook} className="btn-ghost text-xs"><Plus className="w-3.5 h-3.5" /> New Notebook</button>
          <button onClick={exportPNG} className="btn-ghost text-xs"><Download className="w-3.5 h-3.5" /> Export PNG</button>
          <button onClick={exportPDF} className="btn-primary text-xs"><Download className="w-3.5 h-3.5" /> Download PDF</button>
          <button onClick={() => window.print()} className="btn-teal text-xs"><Printer className="w-3.5 h-3.5" /> Print</button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="card p-3 flex flex-wrap items-center gap-2.5">
        <select value={activeBookIdx} onChange={(e) => { setActiveBookIdx(Number(e.target.value)); setActivePageIdx(0); }} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold">
          {books.map((b, i) => <option key={b.id} value={i}>{b.title}</option>)}
        </select>

        <div className="flex gap-1">
          {([
            ['pen', PenTool, 'Pen'],
            ['pencil', Pencil, 'Pencil'],
            ['highlighter', Highlighter, 'Highlighter'],
            ['eraser', Eraser, 'Eraser'],
          ] as const).map(([t, Icon, lbl]) => (
            <button key={t} onClick={() => setTool(t)} title={lbl} className={`p-2 rounded-lg border text-xs ${tool === t ? 'bg-navy-800 text-white border-navy-800' : 'btn-ghost p-2'}`}>
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {COLORS.map((c) => (
            <button key={c} onClick={() => setColor(c)} aria-label={`Color ${c}`} className={`w-5 h-5 rounded-full border ${color === c ? 'ring-2 ring-teal-500 scale-110' : 'border-slate-300'}`} style={{ backgroundColor: c }} />
          ))}
        </div>

        <label className="flex items-center gap-1.5 text-xs text-muted">
          Width
          <input type="range" min={1} max={12} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-20" />
        </label>

        <select value={page.paper} onChange={(e) => setPaper(e.target.value as PaperStyle)} className="rounded-lg border px-2 py-1.5 text-xs">
          <option value="ruled">Ruled Paper</option>
          <option value="blank">Blank Paper</option>
          <option value="grid">Grid Paper</option>
          <option value="dotted">Dotted Paper</option>
        </select>

        <div className="flex gap-1 ml-auto">
          <button onClick={undo} disabled={!page.strokes.length} className="btn-ghost p-2" title="Undo"><Undo2 className="w-4 h-4" /></button>
          <button onClick={redo} disabled={!redoStack.length} className="btn-ghost p-2" title="Redo"><Redo2 className="w-4 h-4" /></button>
          <button onClick={() => addPage(false)} className="btn-ghost py-1.5 px-2.5 text-xs">+ Page</button>
          <button onClick={() => addPage(true)} className="btn-ghost p-2" title="Duplicate Page"><Copy className="w-4 h-4" /></button>
          <button onClick={clearPage} className="btn-ghost p-2 text-rose-600" title="Clear Page"><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Page Tabs & Tag */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {book.pages.map((p, i) => (
            <div key={p.id} className="inline-flex items-center gap-0.5">
              <button onClick={() => setActivePageIdx(i)} className={i === activePageIdx ? 'btn-primary py-1 px-3 text-xs' : 'btn-ghost py-1 px-3 text-xs'}>
                Page {i + 1} ({p.strokes.length})
              </button>
              {book.pages.length > 1 && i === activePageIdx && (
                <button onClick={() => deletePage(i)} title="Delete Page" className="btn-ghost p-1 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
              )}
            </div>
          ))}
          <button onClick={() => movePage(-1)} disabled={activePageIdx === 0} title="Move page left" className="btn-ghost p-1"><ArrowLeft className="w-3.5 h-3.5" /></button>
          <button onClick={() => movePage(1)} disabled={activePageIdx >= book.pages.length - 1} title="Move page right" className="btn-ghost p-1"><ArrowRight className="w-3.5 h-3.5" /></button>
        </div>
        <select value={book.subject} onChange={(e) => setSubject(e.target.value)} className="rounded-lg border px-2 py-1 text-xs" aria-label="Notebook subject tag">
          <option value="English Grammar">Tag: Grammar</option>
          <option value="English Literature">Tag: Literature</option>
          <option value="Vocabulary">Tag: Vocabulary</option>
          <option value="NCERT & SCERT">Tag: NCERT/SCERT</option>
          <option value="General Studies">Tag: General Studies</option>
          <option value="Mock Mistakes">Tag: Mistake Log</option>
        </select>
      </div>

      {/* Drawing Canvas */}
      <div className="card p-2 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={1100}
          height={720}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="w-full h-auto rounded-lg border border-slate-300 touch-none cursor-crosshair bg-[#fffdf8]"
        />
      </div>
    </div>
  );
};
