import React, { useMemo, useState } from 'react';
import { BookMarked, Search } from 'lucide-react';
import { ACADEMIC_REFERENCES, type ReferenceCategory } from '../data/textbookReferences';
import { TextbookReferenceCard } from '../components/TextbookReferenceCard';

export const ReferencesPage: React.FC = () => {
  const [level, setLevel] = useState<'ALL' | '6-8' | '9-10' | '11-12'>('ALL');
  const [cat, setCat] = useState<'ALL' | ReferenceCategory>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACADEMIC_REFERENCES.filter((r) => {
      if (level !== 'ALL' && !r.levels.includes(level)) return false;
      if (cat !== 'ALL' && r.category !== cat) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.keyChapters.toLowerCase().includes(q) ||
        r.authority.toLowerCase().includes(q) ||
        (r.author?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [level, cat, query]);

  return (
    <div className="space-y-5 animate-enter">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookMarked className="w-6 h-6 text-indigo-600" /> Textbooks &amp; Original References
        </h1>
        <p className="text-xs text-muted mt-0.5">
          Copyright-compliant bibliographic references to official NCERT, Bihar SCERT, BPSC portals, and legally accessible public-domain literature. No third-party textbooks are mirrored or bundled.
        </p>
      </div>

      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 rounded-lg border px-3 py-2" style={{ borderColor: 'var(--border)' }}>
          <Search className="w-4 h-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search textbook, chapter, author, or portal..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['ALL', '6-8', '9-10', '11-12'] as const).map((lv) => (
            <button key={lv} onClick={() => setLevel(lv)} className={level === lv ? 'btn-primary py-1 px-3 text-xs' : 'btn-ghost py-1 px-3 text-xs'}>
              {lv === 'ALL' ? 'All Levels' : `Classes ${lv}`}
            </button>
          ))}
          <span className="border-r mx-1" style={{ borderColor: 'var(--border)' }} />
          {([
            ['ALL', 'All Sources'],
            ['ncert', 'NCERT'],
            ['scert', 'Bihar SCERT'],
            ['literature', 'Public-Domain Lit'],
            ['official', 'Official BPSC'],
          ] as const).map(([c, lbl]) => (
            <button key={c} onClick={() => setCat(c)} className={cat === c ? 'btn-teal py-1 px-3 text-xs' : 'btn-ghost py-1 px-3 text-xs'}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">No references match your current filter.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((ref) => (
            <TextbookReferenceCard key={ref.id} reference={ref} />
          ))}
        </div>
      )}
    </div>
  );
};
