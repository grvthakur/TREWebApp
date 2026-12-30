import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

export interface AdminUserRow {
  user_id: string;
  email: string | null;
  display_name: string;
  full_name: string | null;
  username: string | null;
  mobile_login: string | null;
  levels: string;
  daily_hours: number;
  role: string;
  created_at: string;
  last_sign_in_at: string | null;
  updated_at: string | null;
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const AdminUsersPanel: React.FC = () => {
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'admin'>('all');

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured in this environment.');
      setLoading(false);
      return;
    }
    try {
      const { data, error: rpcErr } = await supabase.rpc('admin_list_users');
      if (rpcErr) {
        if (/admin_list_users|does not exist|schema cache/i.test(rpcErr.message)) {
          setError('RPC_MISSING');
        } else {
          setError(rpcErr.message);
        }
        setRows([]);
      } else {
        setRows((data as AdminUserRow[]) ?? []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (roleFilter !== 'all' && r.role !== roleFilter) return false;
      if (!q) return true;
      return [r.display_name, r.full_name, r.email, r.username, r.mobile_login, r.levels]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [rows, search, roleFilter]);

  const adminCount = rows.filter((r) => r.role === 'admin').length;
  const studentCount = rows.length - adminCount;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4">
          <div className="text-xs text-muted">Total Registered Users</div>
          <div className="text-2xl font-bold mt-1">{loading ? '…' : rows.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Students</div>
          <div className="text-2xl font-bold mt-1 text-teal-600 dark:text-teal-400">{loading ? '…' : studentCount}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Administrators</div>
          <div className="text-2xl font-bold mt-1 text-indigo-600 dark:text-indigo-400">{loading ? '…' : adminCount}</div>
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" /> Registered Accounts
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, username..."
                className="rounded-lg border pl-8 pr-3 py-1.5 text-xs bg-transparent w-56"
                style={{ borderColor: 'var(--border)' }}
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | 'student' | 'admin')}
              className="rounded-lg border px-2.5 py-1.5 text-xs bg-transparent"
              style={{ borderColor: 'var(--border)' }}
              aria-label="Filter by role"
            >
              <option value="all">All Roles</option>
              <option value="student">Students</option>
              <option value="admin">Admins</option>
            </select>
            <button onClick={fetchUsers} className="btn-ghost py-1.5 px-3 text-xs" disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        {error === 'RPC_MISSING' ? (
          <div className="rounded-lg border p-4 text-xs space-y-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}>
            <div className="font-bold text-amber-700 dark:text-amber-300">One-time Supabase SQL setup needed</div>
            <p className="text-muted">
              To securely list registered accounts inside Admin CMS (strictly restricted to admins), run the SQL file{' '}
              <code className="font-mono">supabase/migrations/009_admin_list_users.sql</code> once in your Supabase SQL Editor, then click <b>Refresh</b>.
            </p>
            <a
              href="https://supabase.com/dashboard/project/dxcpkrzziheksltobika/sql/new"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary py-1.5 px-3 text-xs inline-flex"
            >
              Open Supabase SQL Editor
            </a>
          </div>
        ) : error ? (
          <div className="callout-err-theme text-xs font-medium">{error}</div>
        ) : loading ? (
          <p className="text-xs text-muted py-6 text-center">Loading registered accounts…</p>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-muted py-6 text-center">No matching accounts found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b text-muted uppercase tracking-wider text-[11px]" style={{ borderColor: 'var(--border)' }}>
                  <th className="py-2.5 pr-3">Name</th>
                  <th className="py-2.5 pr-3">Email</th>
                  <th className="py-2.5 pr-3">Username</th>
                  <th className="py-2.5 pr-3">Mobile</th>
                  <th className="py-2.5 pr-3">Target</th>
                  <th className="py-2.5 pr-3">Role</th>
                  <th className="py-2.5 pr-3">Joined</th>
                  <th className="py-2.5">Last Sign-In</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filtered.map((u) => (
                  <tr key={u.user_id} className="hover:bg-indigo-500/5 transition-colors">
                    <td className="py-2.5 pr-3 font-semibold">{u.full_name || u.display_name || 'Student'}</td>
                    <td className="py-2.5 pr-3 text-muted">{u.email || '—'}</td>
                    <td className="py-2.5 pr-3">{u.username || '—'}</td>
                    <td className="py-2.5 pr-3">{u.mobile_login || '—'}</td>
                    <td className="py-2.5 pr-3 uppercase">{u.levels || 'all'}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        u.role === 'admin'
                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                          : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                      }`}>
                        {u.role === 'admin' && <ShieldCheck className="w-3 h-3" />}
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{fmtDate(u.created_at)}</td>
                    <td className="py-2.5 whitespace-nowrap text-muted">{fmtDate(u.last_sign_in_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
