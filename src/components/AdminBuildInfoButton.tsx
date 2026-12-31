import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Info, RefreshCw, X } from 'lucide-react';

export interface BuildInfoPayload {
  appVersion: string;
  environment: string;
  branch: string;
  fullSha: string;
  shortSha: string;
  commitMessage: string;
  commitDate: string;
  builtAt: string;
  deployedAt: string | null;
  deploymentStatus: string;
  workflowRunNumber: number | null;
  workflowUrl: string;
  repositoryUrl: string;
  commitUrl: string;
  latestChangesUrl: string;
  stats: {
    totalUniqueMcqs: number;
    officialPyqs: number;
    studyLessons: number;
    textbooks: number;
    textbookChapters: number;
    mockTests: number;
    dailyQuizzes: number;
    weeklyTests: number;
    generalStudiesQuestions: number;
    mathAndReasoningQuestions: number;
    englishSubjectQuestions: number;
  };
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso || iso === 'Unavailable') return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unavailable';
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d) + ' IST'
  );
}

interface Props {
  isAdminVerified: boolean;
}

export const AdminBuildInfoButton: React.FC<Props> = ({ isAdminVerified }) => {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<BuildInfoPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const fetchInfo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`./build-info.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as BuildInfoPayload;
      setInfo(json);
    } catch {
      setError('Build metadata unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdminVerified || !open) return;
    if (!info && !loading) {
      fetchInfo();
    }
  }, [isAdminVerified, open, info, loading, fetchInfo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  // Strict server-verified RBAC guard: never even mount button in DOM for students/guests
  if (!isAdminVerified) return null;

  const copyDetails = async () => {
    if (!info) return;
    const summary = [
      `TRE English Academy v${info.appVersion} (${info.environment})`,
      `Branch: ${info.branch} | Commit: ${info.shortSha} (${info.fullSha})`,
      `Message: ${info.commitMessage}`,
      `Built: ${formatIstDateTime(info.builtAt)}`,
      `Deployed: ${formatIstDateTime(info.deployedAt)}`,
      `Workflow: ${info.workflowUrl}`,
      `MCQs: ${info.stats.totalUniqueMcqs} | PYQs: ${info.stats.officialPyqs} | Lessons: ${info.stats.studyLessons} | Books/Ch: ${info.stats.textbooks}/${info.stats.textbookChapters}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard denial */
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Deployment and application information"
        aria-expanded={open}
        title="Deployment & App Info (Admin)"
        className="btn-ghost p-1.5 rounded-lg"
      >
        <Info className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Deployment and application information"
          className="fixed right-3 top-14 sm:absolute sm:right-0 sm:top-full sm:mt-2 z-50 w-[min(92vw,360px)] rounded-xl border shadow-xl p-3.5 space-y-3 text-xs"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <div className="font-bold text-sm">App &amp; Deployment Info</div>
              <div className="text-[11px] text-muted uppercase tracking-wider">Admin Only &middot; Live Build Metadata</div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={fetchInfo}
                aria-label="Refresh deployment information"
                className="p-1 rounded hover:opacity-80 text-muted"
                title="Refresh metadata (bypass cache)"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close deployment information"
                className="p-1 rounded hover:opacity-80 text-muted"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {error && <div className="text-rose-600 dark:text-rose-400 font-medium">{error}</div>}
          {!info && loading && <div className="text-muted py-2">Loading build metadata...</div>}

          {info && (
            <>
              <div className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 text-[11px]">
                <span className="text-muted">Version</span>
                <span className="font-semibold">v{info.appVersion} &middot; {info.environment}</span>
                <span className="text-muted">Branch</span>
                <span className="font-mono font-semibold">{info.branch}</span>
                <span className="text-muted">Commit</span>
                <span className="font-mono truncate" title={info.fullSha}>{info.shortSha} &middot; {info.fullSha.slice(0, 12)}</span>
                <span className="text-muted">Message</span>
                <span className="truncate" title={info.commitMessage}>{info.commitMessage}</span>
                <span className="text-muted">Built</span>
                <span>{formatIstDateTime(info.builtAt)}</span>
                <span className="text-muted">Deployed</span>
                <span>{formatIstDateTime(info.deployedAt)}</span>
                <span className="text-muted">Status</span>
                <span className="font-semibold flex items-center justify-between gap-2">
                  <span>{info.deploymentStatus}{info.workflowRunNumber ? ` (#${info.workflowRunNumber})` : ''}</span>
                  <a
                    href={info.workflowUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-600 dark:text-teal-400 underline text-[11px] shrink-0"
                  >
                    Actions &rarr;
                  </a>
                </span>
              </div>

              <div className="border-t pt-2 grid grid-cols-2 gap-1.5 text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="text-muted">Unique MCQs</div>
                  <div className="font-bold text-sm">{info.stats.totalUniqueMcqs.toLocaleString()}</div>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="text-muted">Official PYQs</div>
                  <div className="font-bold text-sm">{info.stats.officialPyqs.toLocaleString()}</div>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="text-muted">Lessons</div>
                  <div className="font-bold">{info.stats.studyLessons}</div>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="text-muted">Books / Chapters</div>
                  <div className="font-bold">{info.stats.textbooks} / {info.stats.textbookChapters}</div>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="text-muted">Mocks / Quizzes</div>
                  <div className="font-bold">{info.stats.mockTests} / {info.stats.dailyQuizzes}D·{info.stats.weeklyTests}W</div>
                </div>
                <div className="rounded-lg px-2 py-1" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="text-muted">GS / Math / Eng</div>
                  <div className="font-bold">{info.stats.generalStudiesQuestions} / {info.stats.mathAndReasoningQuestions} / {info.stats.englishSubjectQuestions}</div>
                </div>
              </div>

              <div className="border-t pt-2 flex flex-wrap gap-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <a href={info.workflowUrl} target="_blank" rel="noopener noreferrer" className="btn-teal py-1 px-2 text-[11px]">
                  Deploy Workflow <ExternalLink className="w-3 h-3" />
                </a>
                <a href={info.repositoryUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1 px-2 text-[11px]">
                  Repo <ExternalLink className="w-3 h-3" />
                </a>
                <a href={info.commitUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1 px-2 text-[11px]">
                  Commit <ExternalLink className="w-3 h-3" />
                </a>
                <a href={info.latestChangesUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1 px-2 text-[11px]">
                  Changes <ExternalLink className="w-3 h-3" />
                </a>
                <button type="button" onClick={copyDetails} className="btn-primary py-1 px-2 text-[11px] ml-auto">
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const AdminDeploymentCard: React.FC = () => {
  const [info, setInfo] = useState<BuildInfoPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`./build-info.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setInfo((await res.json()) as BuildInfoPayload);
    } catch {
      setError('Unable to load build-info.json.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const repoUrl = info?.repositoryUrl || 'https://github.com/grvthakur/TREWebApp';
  const actionsUrl = info?.workflowUrl || 'https://github.com/grvthakur/TREWebApp/actions';

  return (
    <div className="card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-600" /> Deployment &amp; GitHub Details
          </h2>
          <p className="text-xs text-muted">
            Live build metadata from <code>build-info.json</code> (auto-generated on every Vite build &amp; GitHub Actions deploy).
          </p>
        </div>
        <button type="button" onClick={load} className="btn-ghost py-1.5 px-2.5 text-xs">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</div>}

      {info && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="text-muted">Version / Env</div>
            <div className="font-bold mt-0.5">v{info.appVersion} &middot; {info.environment}</div>
          </div>
          <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="text-muted">Branch &amp; Commit</div>
            <div className="font-mono font-bold mt-0.5">{info.branch} &middot; {info.shortSha}</div>
          </div>
          <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="text-muted">Built (IST)</div>
            <div className="font-semibold mt-0.5">{formatIstDateTime(info.builtAt)}</div>
          </div>
          <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="text-muted">Deployed / Status</div>
            <div className="font-semibold mt-0.5">{formatIstDateTime(info.deployedAt)} &middot; {info.deploymentStatus}</div>
          </div>
        </div>
      )}

      {info && (
        <div className="text-xs text-muted">
          Latest Commit: <b style={{ color: 'var(--text)' }}>{info.commitMessage}</b> &middot;{' '}
          {info.stats.totalUniqueMcqs.toLocaleString()} MCQs &middot; {info.stats.officialPyqs} PYQs &middot;{' '}
          {info.stats.studyLessons} lessons &middot; {info.stats.textbooks} books / {info.stats.textbookChapters} chapters &middot;{' '}
          {info.stats.mockTests} mocks &middot; {info.stats.dailyQuizzes}D / {info.stats.weeklyTests}W quizzes
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="btn-primary py-1.5 px-3 text-xs">
          GitHub Repository <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <a href={actionsUrl} target="_blank" rel="noopener noreferrer" className="btn-teal py-1.5 px-3 text-xs">
          GitHub Actions (Deploy Logs) <ExternalLink className="w-3.5 h-3.5" />
        </a>
        {info?.commitUrl && (
          <a href={info.commitUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-3 text-xs">
            View Current Commit <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        {info?.latestChangesUrl && (
          <a href={info.latestChangesUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-3 text-xs">
            Latest Changes <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
};
