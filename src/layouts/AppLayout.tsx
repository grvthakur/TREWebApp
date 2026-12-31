import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bookmark, BookOpen, Calculator, CalendarDays, CheckSquare, ChevronDown, ChevronLeft, ChevronRight,
  ClipboardList, Compass, Download, FileQuestion, FileText, Globe, GraduationCap, HelpCircle, History, Home,
  Info, KeyRound, Languages, Layers, Library, ListChecks, MapPin, Menu, Moon, PenTool, Search, Settings,
  ShieldCheck, SlidersHorizontal, Sparkles, Sun, Target, Timer, TrendingUp, User, X,
} from 'lucide-react';
import type { SearchEntry, ThemeMode } from '../types';
import { contentService } from '../services/contentService';
import { AccountDropdown } from '../components/AccountDropdown';
import { AdminBuildInfoButton } from '../components/AdminBuildInfoButton';
import { LiveClock } from '../components/LiveClock';

const NAV_GROUPS = [
  {
    label: 'Home & Plan',
    items: [
      { to: '/', label: 'Dashboard', icon: Home },
      { to: '/planner', label: 'Study Planner', icon: CalendarDays },
      { to: '/syllabus', label: 'Syllabus Explorer', icon: ListChecks },
      { to: '/tutorial', label: 'How to Use (Tutorial)', icon: HelpCircle },
    ],
  },
  {
    label: 'Study Material',
    items: [
      { to: '/study/grammar', label: 'English Grammar', icon: BookOpen },
      { to: '/study/literature', label: 'English Literature', icon: GraduationCap },
      { to: '/vocabulary', label: 'Vocabulary Cards', icon: Sparkles },
      { to: '/comprehension', label: 'Comprehension', icon: FileText },
      { to: '/study/terms', label: 'Literary Terms', icon: Layers },
      { to: '/study/linguistics', label: 'Criticism & Linguistics', icon: Compass },
      { to: '/textbooks', label: 'Textbook Library', icon: Library },
      { to: '/general-studies', label: 'General Studies', icon: Globe },
      { to: '/mathematics', label: 'Mathematics & Quant', icon: Calculator },
      { to: '/study/bihar-ca', label: 'Bihar Special', icon: MapPin },
      { to: '/study/qualifying-language', label: 'Qualifying Language', icon: Languages },
      { to: '/study/pedagogy', label: 'Pedagogy (Ref)', icon: ClipboardList },
    ],
  },
  {
    label: 'Practice & Exams',
    items: [
      { to: '/pyq', label: 'Previous-Year Qs', icon: FileQuestion },
      { to: '/pyq-trends', label: 'PYQ Exam Trends', icon: TrendingUp },
      { to: '/current-affairs', label: 'Monthly Current Affairs', icon: CalendarDays },
      { to: '/practice', label: 'Practice Centre', icon: Target },
      { to: '/mocks', label: 'Mock Tests (60)', icon: Timer },
      { to: '/custom-test', label: 'Custom Test Builder', icon: SlidersHorizontal },
      { to: '/test-history', label: 'Test History', icon: History },
      { to: '/revision', label: 'Revision Centre', icon: Bookmark },
      { to: '/notebook', label: 'My Notebook', icon: PenTool },
      { to: '/downloads', label: 'PDF Downloads', icon: Download },
    ],
  },
  {
    label: 'Tracking & Info',
    items: [
      { to: '/analytics', label: 'Progress Analytics', icon: BarChart3 },
      { to: '/profile', label: 'My Profile', icon: User },
      { to: '/exam-info', label: 'Exam Information', icon: Info },
      { to: '/auth', label: 'Account & Sync', icon: KeyRound },
      { to: '/admin', label: 'Admin CMS', icon: ShieldCheck },
      { to: '/settings', label: 'Settings & Backup', icon: Settings },
    ],
  },
];

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Admin Dashboard', icon: ShieldCheck },
  { to: '/admin?tab=users', label: 'Registered Users', icon: User },
  { to: '/admin?tab=exam-config', label: 'Exam Configuration', icon: CalendarDays },
  { to: '/admin?tab=questions', label: 'Question Bank', icon: FileQuestion },
  { to: '/admin?tab=mocks', label: 'Mock Test Manager', icon: Timer },
  { to: '/admin?tab=import', label: 'Bulk Import (JSON/TXT/XLSX)', icon: Download },
  { to: '/admin?tab=lessons', label: 'Study Material Manager', icon: BookOpen },
  { to: '/textbooks?tab=references', label: 'Textbooks & References', icon: Library },
  { to: '/admin?tab=ca', label: 'Current Affairs', icon: Info },
  { to: '/admin?tab=logs', label: 'Audit Logs', icon: ClipboardList },
];

interface Props {
  children: React.ReactNode;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  studentName: string;
  userRole?: 'student' | 'admin' | 'guest';
  adminViewMode?: 'student' | 'admin';
  onToggleAdminView?: (mode: 'student' | 'admin') => void;
  onSignOut?: () => void;
}

export const AppLayout: React.FC<Props> = ({
  children, theme, onThemeChange, studentName, userRole = 'student', adminViewMode = 'student', onToggleAdminView, onSignOut,
}) => {
  const isAdminVerified = userRole === 'admin';
  const showAdminUI = isAdminVerified && adminViewMode === 'admin';
  const [collapsed, setCollapsed] = useState(false);
  const [focusHidden, setFocusHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // UX-05: Collapsible sidebar groups (persisted safely in localStorage)
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('tre_sidebar_closed_groups');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const toggleGroup = (label: string) => {
    setClosedGroups((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      try { localStorage.setItem('tre_sidebar_closed_groups', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  useEffect(() => {
    const onFocusReading = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setFocusHidden(Boolean(detail?.active));
    };
    window.addEventListener('tre:focus-reading', onFocusReading);
    return () => window.removeEventListener('tre:focus-reading', onFocusReading);
  }, []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchIdx, setSearchIdx] = useState<SearchEntry[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen && searchIdx.length === 0) {
      contentService.getSearchIndex().then(setSearchIdx).catch(() => {});
    }
  }, [searchOpen, searchIdx.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = query.trim().length < 2
    ? []
    : searchIdx.filter((item) =>
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.sub.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 20);

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'sepia', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    onThemeChange(next);
  };

  return (
    <div className="flex min-h-screen">
      {/* UX-01: Keyboard Skip-to-Content Link (WCAG 2.4.1 Bypass Blocks) */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Desktop Sidebar — sticky full-viewport height so it NEVER goes blank on long lesson scroll */}
      {!focusHidden && (
      <aside className={`app-sidebar hidden lg:flex flex-col shrink-0 lg:sticky lg:top-0 lg:h-screen border-r transition-all duration-200 ${collapsed ? 'w-16' : 'w-64'}`} style={{ backgroundColor: 'var(--sidebar-bg)', color: 'var(--sidebar-text)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-3.5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./branding/saraswati-emblem.png"
              alt="TRE English Academy Maa Saraswati emblem"
              className={`saraswati-logo shrink-0 transition-all duration-200 ${collapsed ? 'w-9 h-9' : 'w-11 h-11'}`}
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight truncate">TRE English Academy</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--accent)' }}>BPSC TRE 4.0 · 2027</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Toggle sidebar"
            className="rounded-md p-1.5 transition hover:opacity-80"
            style={{ color: 'var(--sidebar-muted)' }}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
          {showAdminUI ? (
            <div>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  Admin Portal Workspace
                </div>
              )}
              <div className="space-y-0.5">
                {ADMIN_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className="sidebar-nav-link flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium"
                      style={{ color: 'var(--sidebar-text)' }}
                    >
                      <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ) : NAV_GROUPS.map((g) => {
            const isOpen = collapsed || !closedGroups[g.label];
            return (
            <div key={g.label}>
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(g.label)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between px-2.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider rounded py-0.5 hover:opacity-80 transition"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>{g.label}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? '' : '-rotate-90'}`} />
                </button>
              )}
              {isOpen && (
              <div className="space-y-0.5">
                {g.items.filter((it) => it.to !== '/admin' || showAdminUI).map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `sidebar-nav-link flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] ${
                          isActive ? 'font-bold shadow-sm' : 'font-medium'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive
                          ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)', boxShadow: 'inset 3px 0 0 var(--accent)' }
                          : { color: 'var(--sidebar-text)' }
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0 opacity-85" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
              )}
            </div>
            );
          })}
        </nav>
      </aside>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] flex flex-col shadow-xl" style={{ backgroundColor: 'var(--sidebar-bg)', color: 'var(--sidebar-text)' }}>
            <div className="flex items-center justify-between px-4 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-2.5">
                <img src="./branding/saraswati-emblem.png" alt="TRE English Academy Maa Saraswati emblem" className="saraswati-logo w-10 h-10 shrink-0" />
                <div>
                  <div className="text-sm font-bold">TRE English Academy</div>
                  <div className="text-[11px]" style={{ color: 'var(--accent)' }}>BPSC TRE 4.0 · 2027</div>
                </div>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded hover:opacity-80" aria-label="Close menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
              {NAV_GROUPS.map((g) => (
                <div key={g.label}>
                  <div className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>{g.label}</div>
                  {g.items.filter((it) => it.to !== '/admin' || showAdminUI).map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                            isActive ? 'bg-teal-700 text-white' : 'hover:opacity-90'
                          }`
                        }
                        style={({ isActive }) => (isActive ? undefined : { color: 'var(--sidebar-text)' })}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="app-header sticky top-0 z-30 flex items-center justify-between gap-3 px-4 lg:px-6 h-14 backdrop-blur">
          <div className="flex items-center gap-2.5 min-w-0">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-1.5 rounded-lg hover:opacity-80" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm w-48 sm:w-72 transition"
              style={{ backgroundColor: 'var(--input-bg)', color: 'var(--muted)', border: '1px solid var(--border)' }}
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="truncate">Search lessons, vocab, PYQs...</span>
              <kbd className="hidden sm:inline ml-auto text-[11px] px-1.5 py-0.5 rounded badge-theme">Ctrl+K</kbd>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <LiveClock compact />
            {showAdminUI && <AdminBuildInfoButton isAdminVerified={showAdminUI} />}
            <button
              onClick={cycleTheme}
              title={`Theme: ${theme} (click to switch Light / Dark / Sepia / System)`}
              aria-label="Switch reading theme"
              className="btn-ghost py-1.5 px-2.5 text-xs"
            >
              {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline capitalize">{theme}</span>
            </button>
            {isAdminVerified && onToggleAdminView && (
              <div
                role="group"
                aria-label="Switch workspace portal"
                className="inline-flex items-center rounded-lg p-0.5 border text-xs shrink-0"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => { onToggleAdminView('student'); navigate('/'); }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    adminViewMode === 'student' ? 'bg-teal-700 text-white shadow-sm' : 'text-muted hover:opacity-80'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Student Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onToggleAdminView('admin'); navigate('/admin'); }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    adminViewMode === 'admin' ? 'bg-indigo-700 text-white shadow-sm' : 'text-muted hover:opacity-80'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Admin Portal</span>
                </button>
              </div>
            )}
            <AccountDropdown
              displayName={studentName}
              userRole={userRole}
              adminViewMode={adminViewMode}
              onSwitchAdminView={isAdminVerified && onToggleAdminView ? () => {
                const next = adminViewMode === 'admin' ? 'student' : 'admin';
                onToggleAdminView(next);
                navigate(next === 'admin' ? '/admin' : '/');
              } : undefined}
              onCycleTheme={cycleTheme}
              onSignOut={onSignOut}
            />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 lg:p-6 pb-20 lg:pb-8 max-w-7xl w-full mx-auto focus:outline-none">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="app-header lg:hidden fixed bottom-0 left-0 right-0 z-30 flex justify-around items-center h-14 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {[
            { to: '/', label: 'Home', icon: Home },
            { to: '/study/grammar', label: 'Study', icon: BookOpen },
            { to: '/practice', label: 'Practice', icon: CheckSquare },
            { to: '/mocks', label: 'Mocks', icon: Timer },
            { to: '/planner', label: 'Plan', icon: CalendarDays },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 text-[11px] font-medium px-2 py-1 ${
                    isActive ? 'text-teal-700 dark:text-teal-300' : 'text-muted'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/50 backdrop-blur-sm" onClick={() => setSearchOpen(false)}>
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type English word, Hindi meaning, grammar topic, or PYQ..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button onClick={() => setSearchOpen(false)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {query.trim().length < 2 && (
                <div className="p-6 text-center text-xs text-slate-500">Type at least 2 characters to search across lessons, vocabulary, Hindi meanings, and PYQs.</div>
              )}
              {query.trim().length >= 2 && results.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">No matches found for "{query}".</div>
              )}
              {results.map((r) => (
                <button
                  key={`${r.t}-${r.id}`}
                  onClick={() => {
                    navigate(r.route);
                    setSearchOpen(false);
                    setQuery('');
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{r.title}</div>
                    <div className="text-xs text-slate-500 truncate hindi">{r.sub}</div>
                  </div>
                  <span className="shrink-0 text-[11px] uppercase font-bold px-2 py-0.5 rounded bg-navy-100 text-navy-800 dark:bg-slate-700 dark:text-slate-200">
                    {r.t}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
