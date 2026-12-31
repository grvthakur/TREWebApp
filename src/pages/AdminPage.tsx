import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Archive, CheckCircle2, FileSpreadsheet, FileUp, History, PlusCircle, ShieldAlert, ShieldCheck,
} from 'lucide-react';
import { db, type AdminContentRecord, type AuditLogRecord } from '../storage/db';
import { contentService } from '../services/contentService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { checkCurrentUserRole } from '../services/syncEngine';
import { AdminExamConfigPanel } from '../components/AdminExamConfigPanel';
import { AdminUsersPanel } from '../components/AdminUsersPanel';
import { AdminDeploymentCard } from '../components/AdminBuildInfoButton';
import {
  parseJsonQuestions,
  parseStructuredTxtQuestions,
  SAMPLE_JSON_TEMPLATE,
  SAMPLE_TXT_TEMPLATE,
  type BulkParseSummary,
} from '../utils/bulkImportParser';

type AdminTab = 'dashboard' | 'users' | 'exam-config' | 'questions' | 'mocks' | 'import' | 'lessons' | 'ca' | 'logs';

interface ImportErrorRow { row: number; reason: string; }

export function validateQuestionRow(r: Record<string, unknown>): string | null {
  const stem = String(r.Question ?? r.stem ?? '').trim();
  const ans = String(r.Correct_Answer ?? r.answer ?? '').trim().toUpperCase();
  const a = String(r.Option_A ?? '').trim();
  const b = String(r.Option_B ?? '').trim();
  const c = String(r.Option_C ?? '').trim();
  const d = String(r.Option_D ?? '').trim();
  if (!stem) return 'Missing question text';
  if (!a || !b || !c || !d) return 'Missing one or more required options (A–D)';
  if (new Set([a.toLowerCase(), b.toLowerCase(), c.toLowerCase(), d.toLowerCase()]).size < 4) return 'Duplicate answer options detected';
  if (!['A', 'B', 'C', 'D', 'E'].includes(ans)) return `Invalid answer key "${ans}" (must be A–E)`;
  return null;
}

export const AdminPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState<'loading' | 'admin' | 'student' | 'guest'>('loading');
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [pasteMode, setPasteMode] = useState<'txt' | 'json'>('txt');
  const [pasteText, setPasteText] = useState('');
  const [pasteSummary, setPasteSummary] = useState<BulkParseSummary | null>(null);
  const [batchDefaults, setBatchDefaults] = useState({ subject: 'grammar', level: 'all', topic: 'General', difficulty: 'Moderate' });

  useEffect(() => {
    const t = searchParams.get('tab') as AdminTab | null;
    if (t && ['dashboard', 'users', 'exam-config', 'questions', 'mocks', 'import', 'lessons', 'ca', 'logs'].includes(t)) {
      setTab(t);
    }
  }, [searchParams]);
  const [records, setRecords] = useState<AdminContentRecord[]>([]);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [baseCounts, setBaseCounts] = useState({ mcqs: 0, mocks: 0, vocab: 0, pyqs: 0 });
  const [msg, setMsg] = useState('');

  // Question form state
  const [qForm, setQForm] = useState({
    id: '', subject: 'grammar', level: 'all', stem: '',
    optA: '', optB: '', optC: '', optD: '', optE: 'Not Attempted',
    ans: 'A', exp: '', hindiExp: '',
  });

  // Mock Builder state
  const [mForm, setMForm] = useState({
    title: '', level: '9-10', duration: 150, count: 150,
  });

  // Lesson & CA state
  const [lForm, setLForm] = useState({ module: 'grammar', title: '', body: '', hindi: '' });
  const [caForm, setCaForm] = useState({ title: '', category: 'Bihar', eventDate: new Date().toISOString().slice(0, 10), explanation: '', sourceUrl: '' });

  // Bulk import state
  const [importPreview, setImportPreview] = useState<Record<string, unknown>[]>([]);
  const [importErrors, setImportErrors] = useState<ImportErrorRow[]>([]);
  const [importFilename, setImportFilename] = useState('');

  const loadData = async () => {
    const [recs, lg, qi, mi, vi, pi] = await Promise.all([
      db.adminContent.orderBy('updatedAt').reverse().toArray(),
      db.auditLogs.orderBy('timestamp').reverse().limit(50).toArray(),
      contentService.getQuestionIndex().catch(() => null),
      contentService.getMockIndex().catch(() => null),
      contentService.getVocabulary().catch(() => null),
      contentService.getPYQs().catch(() => null),
    ]);
    setRecords(recs);
    setLogs(lg);
    setBaseCounts({ mcqs: qi?.total ?? 0, mocks: mi?.total ?? 0, vocab: vi?.total ?? 0, pyqs: pi?.total ?? 0 });
  };

  useEffect(() => {
    checkCurrentUserRole().then((r) => setRole(r));
    loadData();
  }, []);

  const addLog = async (action: string, entity: string, entityId: string, summary: string) => {
    await db.auditLogs.add({ action, entity, entityId, summary, actor: isSupabaseConfigured ? role : 'local-admin-draft', timestamp: Date.now() });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateQuestionRow({
      Question: qForm.stem, Option_A: qForm.optA, Option_B: qForm.optB, Option_C: qForm.optC, Option_D: qForm.optD, Correct_Answer: qForm.ans,
    });
    if (err) { setMsg(`Validation failed: ${err}`); return; }
    const id = qForm.id.trim() || `ADM-Q-${Date.now()}`;
    await db.adminContent.put({
      id, kind: 'question', title: qForm.stem.slice(0, 90), status: 'draft', version: 1,
      data: { ...qForm }, updatedAt: Date.now(), updatedBy: 'admin',
    });
    await addLog('CREATE', 'question', id, qForm.stem.slice(0, 60));
    setMsg(`Saved question ${id} as Draft.`);
    setQForm({ ...qForm, id: '', stem: '', optA: '', optB: '', optC: '', optD: '', exp: '', hindiExp: '' });
    loadData();
  };

  const handleCreateMock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mForm.title.trim()) { setMsg('Mock title is required.'); return; }
    const id = `ADM-MOCK-${Date.now()}`;
    await db.adminContent.put({
      id, kind: 'mock', title: mForm.title.trim(), status: 'draft', version: 1,
      data: { ...mForm, createdAt: new Date().toISOString() }, updatedAt: Date.now(), updatedBy: 'admin',
    });
    await addLog('CREATE_MOCK', 'mock', id, `${mForm.title} (${mForm.level}, ${mForm.count} Qs)`);
    setMsg(`Draft mock "${mForm.title}" created successfully. Review and click Publish when ready.`);
    setMForm({ ...mForm, title: '' });
    loadData();
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lForm.title.trim() || !lForm.body.trim()) { setMsg('Lesson title and content are required.'); return; }
    const id = `ADM-LES-${Date.now()}`;
    await db.adminContent.put({
      id, kind: 'lesson', title: lForm.title.trim(), status: 'draft', version: 1,
      data: { ...lForm }, updatedAt: Date.now(), updatedBy: 'admin',
    });
    await addLog('CREATE_LESSON', 'lesson', id, lForm.title);
    setMsg(`Draft lesson "${lForm.title}" saved.`);
    setLForm({ ...lForm, title: '', body: '', hindi: '' });
    loadData();
  };

  const handleSaveCA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caForm.title.trim() || !caForm.explanation.trim()) { setMsg('Title and explanation are required.'); return; }
    const id = `ADM-CA-${Date.now()}`;
    await db.adminContent.put({
      id, kind: 'current-affair', title: caForm.title.trim(), status: 'draft', version: 1,
      data: { ...caForm }, updatedAt: Date.now(), updatedBy: 'admin',
    });
    await addLog('CREATE_CA', 'current-affair', id, caForm.title);
    setMsg(`Current Affair "${caForm.title}" saved as Draft.`);
    setCaForm({ ...caForm, title: '', explanation: '', sourceUrl: '' });
    loadData();
  };

  const setStatus = async (rec: AdminContentRecord, status: AdminContentRecord['status']) => {
    const nextVer = status === 'published' && rec.status === 'published' ? rec.version + 1 : rec.version;
    await db.adminContent.put({ ...rec, status, version: nextVer, updatedAt: Date.now() });
    await addLog(status.toUpperCase(), rec.kind, rec.id, `${rec.title} -> ${status} (v${nextVer})`);
    setMsg(`Updated "${rec.title}" to ${status}.`);
    loadData();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const MAX_FILE_BYTES = 5 * 1024 * 1024;
    const MAX_SHEETS = 5;
    const MAX_ROWS = 5000;
    const lowerName = file.name.toLowerCase();
    const allowedExt = lowerName.endsWith('.json') || lowerName.endsWith('.csv') || lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls');

    if (!allowedExt) {
      setImportPreview([]);
      setImportErrors([]);
      setMsg('Unsupported file type. Please upload a .xlsx, .xls, .csv, or .json file.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setImportPreview([]);
      setImportErrors([]);
      setMsg(`File too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum allowed size is 5 MB.`);
      e.target.value = '';
      return;
    }

    setImportFilename(file.name);
    try {
      const buf = await file.arrayBuffer();
      let rows: Record<string, unknown>[] = [];
      let sheetWarning = '';
      if (lowerName.endsWith('.json')) {
        const parsed = JSON.parse(new TextDecoder().decode(buf));
        rows = Array.isArray(parsed) ? parsed : [parsed];
        if (!rows.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
          throw new Error('JSON import must be an object or array of question objects.');
        }
      } else {
        const wb = XLSX.read(buf, { type: 'array', sheetRows: MAX_ROWS + 2 });
        if (!wb.SheetNames.length) {
          throw new Error('The uploaded spreadsheet contains no sheets.');
        }
        if (wb.SheetNames.length > MAX_SHEETS) {
          throw new Error(`Too many sheets (${wb.SheetNames.length}). Maximum allowed is ${MAX_SHEETS} sheets.`);
        }
        if (wb.SheetNames.length > 1) {
          sheetWarning = ` (using first sheet "${wb.SheetNames[0]}" of ${wb.SheetNames.length})`;
        }
        const sheet = wb.Sheets[wb.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(sheet);
      }
      if (rows.length > MAX_ROWS) {
        setImportPreview([]);
        setImportErrors([]);
        setMsg(`Too many rows (${rows.length}). Maximum allowed per import is ${MAX_ROWS} rows.`);
        e.target.value = '';
        return;
      }
      const errs: ImportErrorRow[] = [];
      const seen = new Set<string>();
      rows.forEach((r, idx) => {
        const reason = validateQuestionRow(r);
        const stemKey = String(r.Question ?? r.stem ?? '').trim().toLowerCase();
        if (reason) errs.push({ row: idx + 2, reason });
        else if (seen.has(stemKey)) errs.push({ row: idx + 2, reason: 'Duplicate question stem in file' });
        seen.add(stemKey);
      });
      setImportPreview(rows);
      setImportErrors(errs);
      setMsg(`Parsed ${rows.length} rows${sheetWarning} (${rows.length - errs.length} valid, ${errs.length} errors).`);
    } catch (err) {
      setImportPreview([]);
      setImportErrors([]);
      setMsg(`Import failed: ${err instanceof Error ? err.message : 'Unable to parse file.'}`);
      e.target.value = '';
    }
  };

  const confirmImport = async () => {
    const badRows = new Set(importErrors.map((e) => e.row));
    let imported = 0;
    for (let i = 0; i < importPreview.length; i++) {
      if (badRows.has(i + 2)) continue;
      const r = importPreview[i];
      const id = String(r.Question_ID ?? '').trim() || `IMP-Q-${Date.now()}-${i}`;
      await db.adminContent.put({
        id, kind: 'question', title: String(r.Question ?? '').slice(0, 90),
        status: 'draft', version: 1, data: r, updatedAt: Date.now(), updatedBy: 'import',
      });
      imported++;
    }
    await addLog('BULK_IMPORT', 'question', importFilename, `Imported ${imported} valid rows (${importErrors.length} skipped)`);
    setMsg(`Imported ${imported} valid questions as Drafts.`);
    setImportPreview([]); setImportErrors([]);
    loadData();
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([{
      Question_ID: 'SAMPLE-001', Subject: 'grammar', Chapter: 'Articles', Topic: 'Definite Article',
      Level: '6-8,9-10,11-12', Difficulty: 'Moderate',
      Question: 'He is ___ honest officer.',
      Option_A: 'a', Option_B: 'an', Option_C: 'the', Option_D: 'no article', Option_E: 'Not Attempted',
      Correct_Answer: 'B', Explanation: 'Silent h begins with a vowel sound, so "an" is used.',
      Hindi_Explanation: 'honest में h साइलेंट है।', Source: 'Original', Tags: 'articles,grammar',
    }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Questions');
    XLSX.writeFile(wb, 'Question_Bank_Import_Template.xlsx');
  };

  // Enforce strict role block when Supabase is configured and user is not admin!
  if (isSupabaseConfigured && role === 'student') {
    return (
      <div className="max-w-lg mx-auto card p-6 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
        <h1 className="text-xl font-bold">Admin Access Restricted</h1>
        <p className="text-sm text-muted">Your account has the <b>student</b> role. Administrative content management is enforced at the database level via Supabase Row Level Security.</p>
      </div>
    );
  }

  const publishedAdmin = records.filter((r) => r.status === 'published').length;
  const draftAdmin = records.filter((r) => r.status === 'draft').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-teal-600" /> Admin CMS</h1>
          <p className="text-xs text-muted">Manage questions, mock tests, lessons, bulk Excel imports, current affairs &amp; publication workflow without redeploying code.</p>
        </div>
        {!isSupabaseConfigured && (
          <span className="callout-warn-theme py-1.5 px-3 font-semibold">Local Draft Sandbox (connect Supabase to enforce cloud RBAC)</span>
        )}
      </div>

      {msg && <div className="callout-ok-theme text-xs font-semibold">{msg}</div>}

      <div className="flex flex-wrap gap-1.5">
        {([
          ['dashboard', 'Dashboard'],
          ['users', 'Users'],
          ['exam-config', 'Exam Configuration'],
          ['questions', 'Add Question'],
          ['mocks', 'Mock Builder'],
          ['import', 'Excel / CSV Import'],
          ['lessons', 'Lesson Editor'],
          ['ca', 'Current Affairs'],
          ['logs', 'Audit Logs'],
        ] as [AdminTab, string][]).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={tab === id ? 'btn-primary py-1.5 px-3 text-xs' : 'btn-ghost py-1.5 px-3 text-xs'}>{label}</button>
        ))}
      </div>

      {tab === 'users' && <AdminUsersPanel />}

      {tab === 'exam-config' && <AdminExamConfigPanel />}

      {tab === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-4"><div className="text-xs text-muted">Base Question Bank</div><div className="text-2xl font-bold">{baseCounts.mcqs.toLocaleString()}</div></div>
            <div className="card p-4"><div className="text-xs text-muted">Base Mock Tests</div><div className="text-2xl font-bold">{baseCounts.mocks}</div></div>
            <div className="card p-4"><div className="text-xs text-muted">CMS Draft Items</div><div className="text-2xl font-bold">{draftAdmin}</div></div>
            <div className="card p-4"><div className="text-xs text-muted">CMS Published Items</div><div className="text-2xl font-bold">{publishedAdmin}</div></div>
          </div>
          <AdminDeploymentCard />
          <div className="card p-5 space-y-2.5">
            <h2 className="text-base font-bold">Managed Content Queue ({records.length})</h2>
            {records.length === 0 ? (
              <p className="text-xs text-muted">No CMS items created yet. Use the tabs above to add questions, mocks, lessons, or bulk import Excel files.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {records.map((r) => (
                  <div key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="badge-theme px-1.5 py-0.5 rounded uppercase font-bold mr-2">{r.kind}</span>
                      <b>{r.title}</b> <span className="text-muted">({r.status} · v{r.version})</span>
                    </div>
                    <div className="flex gap-1.5">
                      {r.status !== 'published' && <button onClick={() => setStatus(r, 'published')} className="btn-teal py-1 px-2 text-xs"><CheckCircle2 className="w-3 h-3" /> Publish</button>}
                      {r.status !== 'archived' && <button onClick={() => setStatus(r, 'archived')} className="btn-ghost py-1 px-2 text-xs"><Archive className="w-3 h-3" /> Archive</button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'questions' && (
        <form onSubmit={handleSaveQuestion} className="card p-5 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2"><PlusCircle className="w-4 h-4 text-teal-600" /> Add New Practice Question</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={qForm.id} onChange={(e) => setQForm({ ...qForm, id: e.target.value })} placeholder="Question ID (optional)" className="rounded-lg border px-3 py-2 text-sm" />
            <select value={qForm.subject} onChange={(e) => setQForm({ ...qForm, subject: e.target.value })} className="rounded-lg border px-3 py-2 text-sm">
              <option value="grammar">English Grammar</option>
              <option value="vocabulary">Vocabulary</option>
              <option value="literature">English Literature</option>
              <option value="general-studies">General Studies</option>
            </select>
            <select value={qForm.ans} onChange={(e) => setQForm({ ...qForm, ans: e.target.value })} className="rounded-lg border px-3 py-2 text-sm">
              {['A', 'B', 'C', 'D'].map((k) => <option key={k} value={k}>Correct Answer: {k}</option>)}
            </select>
          </div>
          <textarea required rows={2} value={qForm.stem} onChange={(e) => setQForm({ ...qForm, stem: e.target.value })} placeholder="Question text..." className="w-full rounded-lg border px-3 py-2 text-sm" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required value={qForm.optA} onChange={(e) => setQForm({ ...qForm, optA: e.target.value })} placeholder="Option A" className="rounded-lg border px-3 py-2 text-sm" />
            <input required value={qForm.optB} onChange={(e) => setQForm({ ...qForm, optB: e.target.value })} placeholder="Option B" className="rounded-lg border px-3 py-2 text-sm" />
            <input required value={qForm.optC} onChange={(e) => setQForm({ ...qForm, optC: e.target.value })} placeholder="Option C" className="rounded-lg border px-3 py-2 text-sm" />
            <input required value={qForm.optD} onChange={(e) => setQForm({ ...qForm, optD: e.target.value })} placeholder="Option D" className="rounded-lg border px-3 py-2 text-sm" />
            <input value={qForm.optE} onChange={(e) => setQForm({ ...qForm, optE: e.target.value })} placeholder="Option E (default: Not Attempted)" className="rounded-lg border px-3 py-2 text-sm sm:col-span-2" />
          </div>
          <textarea rows={2} value={qForm.exp} onChange={(e) => setQForm({ ...qForm, exp: e.target.value })} placeholder="Detailed explanation..." className="w-full rounded-lg border px-3 py-2 text-sm" />
          <button type="submit" className="btn-primary text-xs">Save Question as Draft</button>
        </form>
      )}

      {tab === 'mocks' && (
        <form onSubmit={handleCreateMock} className="card p-5 space-y-3">
          <h2 className="text-base font-bold">Mock Test Builder</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required value={mForm.title} onChange={(e) => setMForm({ ...mForm, title: e.target.value })} placeholder="e.g., Special TGT Revision Mock 11" className="rounded-lg border px-3 py-2 text-sm" />
            <select value={mForm.level} onChange={(e) => setMForm({ ...mForm, level: e.target.value })} className="rounded-lg border px-3 py-2 text-sm">
              <option value="6-8">Classes 6–8 (Middle)</option>
              <option value="9-10">Classes 9–10 (Secondary)</option>
              <option value="11-12">Classes 11–12 (Higher Sec.)</option>
            </select>
            <div>
              <label className="block text-xs font-semibold mb-1">Duration (minutes)</label>
              <input type="number" value={mForm.duration} onChange={(e) => setMForm({ ...mForm, duration: Number(e.target.value) })} className="w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Total Questions</label>
              <input type="number" value={mForm.count} onChange={(e) => setMForm({ ...mForm, count: Number(e.target.value) })} className="w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" className="btn-teal text-xs">Create Draft Mock Test</button>
        </form>
      )}

      {tab === 'import' && (
        <div className="space-y-4">
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2"><FileSpreadsheet className="w-4 h-4 text-teal-600" /> Bulk Excel / CSV / JSON File Import</h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={downloadTemplate} className="btn-ghost text-xs">Download Excel Template</button>
              <label className="btn-primary text-xs cursor-pointer">
                <FileUp className="w-3.5 h-3.5" /> Upload .xlsx / .csv / .json
                <input type="file" accept=".xlsx,.xls,.csv,.json" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
            {importErrors.length > 0 && (
              <div className="callout-warn-theme space-y-1">
                <div className="font-bold">Validation Errors ({importErrors.length}):</div>
                {importErrors.slice(0, 10).map((e, i) => <div key={i}>Row {e.row}: {e.reason}</div>)}
              </div>
            )}
            {importPreview.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold">Preview: {importPreview.length} rows ({importPreview.length - importErrors.length} valid)</div>
                <button onClick={confirmImport} className="btn-teal text-xs">Import Valid Rows as Drafts</button>
              </div>
            )}
          </div>

          <div className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Direct Paste Import (Structured TXT / JSON)</h2>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => { setPasteMode('txt'); setPasteSummary(null); }} className={pasteMode === 'txt' ? 'btn-primary py-1 px-3 text-xs' : 'btn-ghost py-1 px-3 text-xs'}>Structured TXT</button>
                <button type="button" onClick={() => { setPasteMode('json'); setPasteSummary(null); }} className={pasteMode === 'json' ? 'btn-primary py-1 px-3 text-xs' : 'btn-ghost py-1 px-3 text-xs'}>JSON</button>
                <button type="button" onClick={() => setPasteText(pasteMode === 'txt' ? SAMPLE_TXT_TEMPLATE : SAMPLE_JSON_TEMPLATE)} className="btn-ghost py-1 px-3 text-xs">Load Sample</button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <select value={batchDefaults.subject} onChange={(e) => setBatchDefaults({ ...batchDefaults, subject: e.target.value })} className="rounded-lg border px-2.5 py-1.5">
                <option value="grammar">Grammar</option>
                <option value="literature">Literature</option>
                <option value="vocabulary">Vocabulary</option>
                <option value="general-studies">General Studies</option>
              </select>
              <select value={batchDefaults.level} onChange={(e) => setBatchDefaults({ ...batchDefaults, level: e.target.value })} className="rounded-lg border px-2.5 py-1.5">
                <option value="all">All Levels (6–12)</option>
                <option value="6-8">Classes 6–8</option>
                <option value="9-10">Classes 9–10</option>
                <option value="11-12">Classes 11–12</option>
              </select>
              <input value={batchDefaults.topic} onChange={(e) => setBatchDefaults({ ...batchDefaults, topic: e.target.value })} placeholder="Default Topic" className="rounded-lg border px-2.5 py-1.5" />
              <select value={batchDefaults.difficulty} onChange={(e) => setBatchDefaults({ ...batchDefaults, difficulty: e.target.value })} className="rounded-lg border px-2.5 py-1.5">
                <option value="Easy">Easy</option>
                <option value="Moderate">Moderate</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <textarea
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={pasteMode === 'txt' ? SAMPLE_TXT_TEMPLATE : SAMPLE_JSON_TEMPLATE}
              className="w-full rounded-lg border p-3 text-xs font-mono"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMsg('');
                  try {
                    const existing = new Set(records.map((r) => r.title));
                    const summary = pasteMode === 'txt'
                      ? parseStructuredTxtQuestions(pasteText, batchDefaults, existing)
                      : parseJsonQuestions(pasteText, batchDefaults, existing);
                    setPasteSummary(summary);
                  } catch (e) {
                    setPasteSummary(null);
                    setMsg(`Parse error: ${e instanceof Error ? e.message : 'Invalid format'}`);
                  }
                }}
                className="btn-primary text-xs"
              >
                Validate &amp; Preview
              </button>
              {pasteSummary && pasteSummary.valid > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const batchId = `BATCH-${Date.now()}`;
                    let count = 0;
                    for (const item of pasteSummary.items) {
                      if (item.errors.length > 0) continue;
                      await db.adminContent.put({
                        id: `${batchId}-Q${item.index}`,
                        kind: 'question',
                        title: item.stem.slice(0, 90),
                        status: 'draft',
                        version: 1,
                        data: { ...item, batchId },
                        updatedAt: Date.now(),
                        updatedBy: 'bulk-paste',
                      });
                      count++;
                    }
                    await addLog('BULK_PASTE_IMPORT', 'question', batchId, `Imported ${count} valid (${pasteSummary.invalid} skipped, ${pasteSummary.duplicates} duplicates)`);
                    setMsg(`Imported ${count} valid questions as Drafts (Batch ${batchId}).`);
                    setPasteSummary(null);
                    setPasteText('');
                    loadData();
                  }}
                  className="btn-teal text-xs"
                >
                  Import {pasteSummary.valid} Valid as Drafts
                </button>
              )}
            </div>

            {pasteSummary && (
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap gap-3 font-semibold">
                  <span>Detected: {pasteSummary.total}</span>
                  <span className="text-emerald-700">Valid: {pasteSummary.valid}</span>
                  <span className="text-rose-700">Invalid: {pasteSummary.invalid}</span>
                  <span className="text-amber-700">Duplicates: {pasteSummary.duplicates}</span>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y border rounded-lg" style={{ borderColor: 'var(--border-subtle)' }}>
                  {pasteSummary.items.map((it) => (
                    <div key={it.index} className="p-2.5 flex flex-wrap justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="font-bold">Q{it.index}.</span> {it.stem}
                        {it.errors.length > 0 && (
                          <div className="text-rose-600 text-[11px] mt-0.5">{it.errors.join(' · ')}</div>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold self-start ${it.errors.length === 0 ? 'acad-ok' : 'acad-err'}`}>
                        {it.errors.length === 0 ? `Valid (${it.answer})` : 'Invalid'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'lessons' && (
        <form onSubmit={handleSaveLesson} className="card p-5 space-y-3">
          <h2 className="text-base font-bold">Study Lesson Editor</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={lForm.module} onChange={(e) => setLForm({ ...lForm, module: e.target.value })} className="rounded-lg border px-3 py-2 text-sm">
              <option value="grammar">English Grammar</option>
              <option value="literature">English Literature</option>
              <option value="ncert-scert">NCERT &amp; SCERT</option>
              <option value="general-studies">General Studies</option>
            </select>
            <input required value={lForm.title} onChange={(e) => setLForm({ ...lForm, title: e.target.value })} placeholder="Lesson Title" className="rounded-lg border px-3 py-2 text-sm" />
          </div>
          <textarea required rows={4} value={lForm.body} onChange={(e) => setLForm({ ...lForm, body: e.target.value })} placeholder="Lesson body (supports clear paragraphs, rules & examples)..." className="w-full rounded-lg border px-3 py-2 text-sm" />
          <textarea rows={2} value={lForm.hindi} onChange={(e) => setLForm({ ...lForm, hindi: e.target.value })} placeholder="Hindi explanation (सरल हिंदी व्याख्या)..." className="w-full rounded-lg border px-3 py-2 text-sm hindi" />
          <button type="submit" className="btn-primary text-xs">Save Lesson as Draft</button>
        </form>
      )}

      {tab === 'ca' && (
        <form onSubmit={handleSaveCA} className="card p-5 space-y-3">
          <h2 className="text-base font-bold">Current Affairs Editor</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={caForm.title} onChange={(e) => setCaForm({ ...caForm, title: e.target.value })} placeholder="Headline / Title" className="rounded-lg border px-3 py-2 text-sm sm:col-span-2" />
            <input type="date" value={caForm.eventDate} onChange={(e) => setCaForm({ ...caForm, eventDate: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          </div>
          <textarea required rows={3} value={caForm.explanation} onChange={(e) => setCaForm({ ...caForm, explanation: e.target.value })} placeholder="Verified fact explanation..." className="w-full rounded-lg border px-3 py-2 text-sm" />
          <input value={caForm.sourceUrl} onChange={(e) => setCaForm({ ...caForm, sourceUrl: e.target.value })} placeholder="Official source URL (e.g. https://pib.gov.in/...)" className="w-full rounded-lg border px-3 py-2 text-sm" />
          <button type="submit" className="btn-teal text-xs">Save Current Affair Draft</button>
        </form>
      )}

      {tab === 'logs' && (
        <div className="card p-5 space-y-2.5">
          <h2 className="text-base font-bold flex items-center gap-2"><History className="w-4 h-4 text-teal-600" /> Admin Audit Logs</h2>
          {logs.length === 0 ? (
            <p className="text-xs text-muted">No admin actions recorded yet.</p>
          ) : (
            <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              {logs.map((l) => (
                <div key={l.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span><b className="badge-theme px-1.5 py-0.5 rounded mr-1.5">{l.action}</b> {l.summary}</span>
                  <span className="text-muted">{new Date(l.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
