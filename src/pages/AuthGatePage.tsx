import React, { useState } from 'react';
import { Eye, EyeOff, GraduationCap, Loader2, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import type { ThemeMode } from '../types';

interface Props {
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  onAuthenticated?: () => void;
}

export const AuthGatePage: React.FC<Props> = ({ theme, onThemeChange, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'sepia', 'system'];
    onThemeChange(order[(order.indexOf(theme) + 1) % order.length]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!isSupabaseConfigured || !supabase) {
      setError('Authentication backend is not configured. Check .env.local.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const raw = email.trim();
        if (raw.includes('@')) {
          const { error: err } = await supabase.auth.signInWithPassword({
            email: raw,
            password,
          });
          if (err) throw new Error('Invalid login credentials.');
        } else {
          const { data: fnData, error: fnErr } = await supabase.functions.invoke('resolve-login', {
            body: { identifier: raw, password },
          });
          if (fnErr || !fnData?.session) {
            throw new Error('Invalid login credentials.');
          }
          const { error: sessErr } = await supabase.auth.setSession({
            access_token: fnData.session.access_token,
            refresh_token: fnData.session.refresh_token,
          });
          if (sessErr) throw new Error('Invalid login credentials.');
        }
        onAuthenticated?.();
      } else if (mode === 'register') {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: fullName.trim() },
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        });
        if (err) throw err;
        if (data.session) {
          onAuthenticated?.();
        } else {
          setNotice('Account created! Please check your email inbox to verify your account, then sign in.');
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + window.location.pathname,
        });
        if (err) throw err;
        setNotice('Password reset instructions have been sent to your email address.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <div className="absolute top-4 right-4">
        <button onClick={cycleTheme} className="btn-ghost py-1.5 px-2.5 text-xs" aria-label="Switch theme">
          {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span className="capitalize">{theme}</span>
        </button>
      </div>

      <div className="w-full max-w-md card p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-2">
          <div className="w-28 h-28 mx-auto flex items-center justify-center">
            <img src="./branding/saraswati-emblem.png" alt="TRE English Academy Maa Saraswati emblem" className="saraswati-logo w-full h-full object-contain" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">TRE English Academy</h1>
          <p className="text-xs text-muted">BPSC TRE-4 Complete Preparation Portal &middot; Classes 6–8, 9–10 &amp; 11–12</p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg" style={{ backgroundColor: 'var(--elevated)' }}>
          {([
            ['login', 'Sign In'],
            ['register', 'Register'],
            ['forgot', 'Reset'],
          ] as const).map(([m, lbl]) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(''); setNotice(''); }}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                mode === m ? 'bg-navy-800 text-white shadow-sm' : 'text-muted hover:opacity-80'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg px-3.5 py-2.5 text-xs font-semibold" style={{ backgroundColor: 'var(--wrong-bg)', color: 'var(--wrong-text)', border: '1px solid var(--wrong-border)' }}>
            {error}
          </div>
        )}
        {notice && (
          <div className="callout-ok-theme text-xs font-semibold">{notice}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-muted absolute left-3 top-2.5" />
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">
              {mode === 'login' ? 'Email, mobile number or username' : 'Email Address'}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-muted absolute left-3 top-2.5" />
              <input
                required
                type={mode === 'login' ? 'text' : 'email'}
                autoComplete={mode === 'login' ? 'username' : 'email'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'login' ? 'you@example.com, username, or +91...' : 'you@example.com'}
                className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3 top-2.5" />
                <input
                  required
                  type={showPwd ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border pl-9 pr-10 py-2 text-sm outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 text-muted hover:opacity-80"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Confirm Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3 top-2.5" />
                <input
                  required
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-teal w-full py-2.5 text-sm">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Student Account' : 'Send Password Reset Link'}
          </button>
        </form>

        <p className="text-[11px] text-center text-muted">
          All new registrations receive the <b>Student</b> role automatically. Sessions stay signed in securely and sync progress across all your devices.
        </p>
      </div>
    </div>
  );
};
