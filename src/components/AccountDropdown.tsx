import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown, Cloud, HelpCircle, LogOut, Palette, Settings, ShieldCheck, Sliders, User,
} from 'lucide-react';
import { getActiveDbUserId } from '../storage/db';

interface Props {
  displayName: string;
  userRole: 'student' | 'admin' | 'guest';
  adminViewMode?: 'student' | 'admin';
  onSwitchAdminView?: () => void;
  onCycleTheme: () => void;
  onSignOut?: () => void;
}

export const AccountDropdown: React.FC<Props> = ({
  displayName, userRole, adminViewMode = 'student', onSwitchAdminView, onCycleTheme, onSignOut,
}) => {
  const [open, setOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const uid = getActiveDbUserId() || 'guest';
    setAvatarUrl(localStorage.getItem(`tre_avatar_${uid}`));
  }, [displayName, open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initials = displayName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'ST';

  const isAdmin = userRole === 'admin';

  return (
    <div ref={wrapRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full pl-1 pr-2.5 py-1 border transition hover:ring-2 hover:ring-indigo-500/30"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={displayName} className="w-7 h-7 rounded-full object-cover" />
        ) : (
          <div className="w-7 h-7 rounded-full bg-indigo-700 text-white text-[11px] font-bold flex items-center justify-center">
            {initials}
          </div>
        )}
        <span className="hidden md:inline text-xs font-semibold max-w-[120px] truncate">{displayName}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 card shadow-xl z-50 overflow-hidden animate-enter"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="px-3.5 py-3 border-b" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--elevated)' }}>
            <div className="text-sm font-bold truncate">{displayName}</div>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full badge-theme">
                <ShieldCheck className="w-3 h-3" /> Administrator ({adminViewMode === 'admin' ? 'Admin View' : 'Student View'})
              </span>
            )}
          </div>

          <div className="py-1.5 text-xs">
            <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-indigo-500/10 transition">
              <User className="w-4 h-4 text-muted" /> My Profile
            </Link>
            <Link to="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-indigo-500/10 transition">
              <Settings className="w-4 h-4 text-muted" /> Account Settings
            </Link>
            <Link to="/planner" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-indigo-500/10 transition">
              <Sliders className="w-4 h-4 text-muted" /> Learning Preferences
            </Link>
            <button onClick={() => { onCycleTheme(); }} className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-indigo-500/10 transition text-left">
              <Palette className="w-4 h-4 text-muted" /> Switch Reading Theme
            </button>
            <Link to="/auth" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-indigo-500/10 transition">
              <Cloud className="w-4 h-4 text-muted" /> Sync &amp; Backup
            </Link>
            <Link to="/exam-info" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-indigo-500/10 transition">
              <HelpCircle className="w-4 h-4 text-muted" /> Help &amp; Exam Info
            </Link>

            {isAdmin && onSwitchAdminView && (
              <button
                onClick={() => { onSwitchAdminView(); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 transition text-left border-t mt-1 pt-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <ShieldCheck className="w-4 h-4" />
                {adminViewMode === 'admin' ? 'Switch to Student View' : 'Open Admin Portal'}
              </button>
            )}

            {onSignOut && (
              <button
                onClick={() => { setOpen(false); onSignOut(); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 font-semibold text-rose-600 hover:bg-rose-500/10 transition text-left border-t mt-1 pt-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
