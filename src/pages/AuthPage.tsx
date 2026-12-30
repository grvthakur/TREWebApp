import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { checkCurrentUserRole, runCloudSync, type SyncReport } from '../services/syncEngine';

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [role, setRole] = useState<'guest' | 'student' | 'admin'>('guest');
  const [msg, setMsg] = useState('');
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    setUserEmail(data.session?.user.email ?? null);
    setRole(await checkCurrentUserRole());
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setMsg('Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setMsg('Signed in successfully! You can now sync your progress.');
      } else if (mode === 'register') {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMsg('Account created! Please check your email for verification if enabled.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        if (error) throw error;
        setMsg('Password reset link sent to your email.');
      }
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    const rep = await runCloudSync();
    setSyncReport(rep);
    await refresh();
    setBusy(false);
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setRole('guest');
    setMsg('Signed out. Your local study progress remains intact.');
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><User className="w-6 h-6 text-teal-600" /> Account &amp; Cloud Sync</h1>
        <p className="text-xs text-muted">Manage your authenticated account and synchronize progress across mobile and laptop.</p>
      </div>

      {!isSupabaseConfigured && (
        <div className="callout-warn-theme space-y-1">
          <div className="font-bold flex items-center gap-1.5"><CloudOff className="w-4 h-4" /> Running in Local-Only Guest Mode</div>
          <p>No Supabase project credentials detected in <code>.env.local</code>. Follow <code>SUPABASE_SETUP_GUIDE.md</code> to connect your free Supabase project and enable cross-device sync &amp; cloud admin roles.</p>
        </div>
      )}

      {msg && <div className="card-elevated p-3 text-xs font-semibold">{msg}</div>}

      {userEmail ? (
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold">{userEmail}</div>
              <div className="text-xs text-muted inline-flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" /> Role: <span className="capitalize font-semibold">{role}</span>
              </div>
            </div>
            <button onClick={handleLogout} className="btn-ghost text-xs"><LogOut className="w-3.5 h-3.5" /> Sign Out</button>
          </div>
          <button onClick={handleSync} disabled={busy} className="btn-teal w-full text-sm">
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> Sync Now
          </button>
          {syncReport && (
            <div className="card-elevated p-3 text-xs space-y-1">
              <div className="font-bold uppercase flex items-center gap-1.5"><Cloud className="w-3.5 h-3.5" /> Status: {syncReport.state}</div>
              <div>{syncReport.message}</div>
              {syncReport.lastSyncedAt && <div className="text-muted">Last synced: {new Date(syncReport.lastSyncedAt).toLocaleString()}</div>}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card p-5 space-y-4">
          <div className="flex gap-2">
            {(['login', 'register', 'forgot'] as const).map((m) => (
              <button type="button" key={m} onClick={() => setMode(m)} className={mode === m ? 'btn-primary py-1.5 px-3 text-xs capitalize' : 'btn-ghost py-1.5 px-3 text-xs capitalize'}>
                {m === 'forgot' ? 'Reset Password' : m}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Email</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="you@example.com" />
          </div>
          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="Minimum 6 characters" />
            </div>
          )}
          <button type="submit" disabled={busy} className="btn-teal w-full py-2.5 text-sm">
            {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Send Reset Link'}
          </button>
        </form>
      )}
    </div>
  );
};
