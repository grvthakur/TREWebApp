import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Edit3, LogOut, Save, ShieldCheck, Trash2, X } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { getActiveDbUserId } from '../storage/db';
import type { TeachingLevel, ThemeMode, UserProfile } from '../types';

const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'root', 'system', 'support', 'bpsc',
  'tre', 'moderator', 'staff', 'official', 'security', 'help',
]);

export function validateAvatarFile(file: { type: string; size: number }): string | null {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) return 'Please select a JPEG, PNG, or WebP image.';
  if (file.size > 2 * 1024 * 1024) return 'Image must be under 2 MB.';
  return null;
}

export function validateUsername(raw: string): string | null {
  const u = raw.trim().toLowerCase();
  if (!u) return null; // optional until user sets it
  if (!/^[a-z0-9_.]{3,30}$/.test(u)) {
    return 'Username must be 3–30 characters using only letters, numbers, underscores (_) or periods (.).';
  }
  if (RESERVED_USERNAMES.has(u)) {
    return 'This username is reserved and cannot be used.';
  }
  return null;
}

interface ExtendedProfile {
  fullName: string;
  username: string;
  mobileLogin: string;
  dateOfBirth: string;
  gender: string;
  bio: string;
}

interface Props {
  profile: UserProfile;
  userEmail?: string | null;
  userRole: 'student' | 'admin' | 'guest';
  onUpdateProfile: (p: UserProfile) => void;
  onSignOut?: () => void;
}

function avatarKey(): string {
  return `tre_avatar_${getActiveDbUserId() || 'guest'}`;
}

export const ProfilePage: React.FC<Props> = ({ profile, userEmail, userRole, onUpdateProfile, onSignOut }) => {
  const [avatar, setAvatar] = useState<string | null>(() => localStorage.getItem(avatarKey()));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [ext, setExt] = useState<ExtendedProfile>({
    fullName: profile.name,
    username: '',
    mobileLogin: '',
    dateOfBirth: '',
    gender: '',
    bio: '',
  });
  const [draftName, setDraftName] = useState(profile.name);
  const [draftExt, setDraftExt] = useState<ExtendedProfile>(ext);
  const [newPwd, setNewPwd] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    const uid = getActiveDbUserId();
    if (!supabase || !uid) return;
    let active = true;

    supabase.from('profiles')
      .select('display_name, full_name, username, mobile_login, date_of_birth, gender, bio')
      .eq('user_id', uid)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        const loaded: ExtendedProfile = {
          fullName: data.full_name || data.display_name || profile.name,
          username: data.username || '',
          mobileLogin: data.mobile_login || '',
          dateOfBirth: data.date_of_birth || '',
          gender: data.gender || '',
          bio: data.bio || '',
        };
        setExt(loaded);
        setDraftExt(loaded);
      });

    const refreshSignedUrl = () => {
      if (!navigator.onLine) return;
      supabase!.storage.from('avatars').createSignedUrl(`${uid}/avatar.jpg`, 3600).then(({ data }) => {
        if (active && data?.signedUrl) setAvatar(data.signedUrl);
      }).catch(() => { /* keep local fallback */ });
    };
    refreshSignedUrl();
    const timer = window.setInterval(refreshSignedUrl, 50 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [profile.name]);

  const initials = (profile.name || 'ST')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const verr = validateAvatarFile(file);
    if (verr) { setErr(verr); return; }
    setErr('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const size = 256;
        c.width = size; c.height = size;
        const ctx = c.getContext('2d')!;
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        const compressed = c.toDataURL('image/jpeg', 0.82);
        localStorage.setItem(avatarKey(), compressed);
        setAvatar(compressed);

        c.toBlob(async (blob) => {
          const uid = getActiveDbUserId();
          if (supabase && uid && blob) {
            const path = `${uid}/avatar.jpg`;
            const { error: upErr } = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
            if (upErr) setMsg('Saved locally (cloud upload pending: ' + upErr.message + ').');
            else {
              await supabase.from('profiles').update({ avatar_url: path, updated_at: new Date().toISOString() }).eq('user_id', uid);
              setMsg('Profile photo saved privately to cloud storage (256×256 JPEG).');
            }
          } else {
            setMsg('Profile photo updated locally (256×256 JPEG).');
          }
        }, 'image/jpeg', 0.82);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const removeAvatar = async () => {
    localStorage.removeItem(avatarKey());
    setAvatar(null);
    const uid = getActiveDbUserId();
    if (supabase && uid) {
      await supabase.storage.from('avatars').remove([`${uid}/avatar.jpg`]);
      await supabase.from('profiles').update({ avatar_url: null, updated_at: new Date().toISOString() }).eq('user_id', uid);
    }
    setMsg('Profile photo removed.');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg('');
    const uErr = validateUsername(draftExt.username);
    if (uErr) { setErr(uErr); return; }
    if (draftName.trim().length < 2) { setErr('Display name must be at least 2 characters.'); return; }

    setSaving(true);
    try {
      onUpdateProfile({ ...profile, name: draftName.trim() });
      const uid = getActiveDbUserId();
      if (supabase && uid) {
        const { error: dbErr } = await supabase.from('profiles').upsert({
          user_id: uid,
          display_name: draftName.trim(),
          full_name: draftExt.fullName.trim() || draftName.trim(),
          username: draftExt.username.trim().toLowerCase() || null,
          mobile_login: draftExt.mobileLogin.trim() || null,
          date_of_birth: draftExt.dateOfBirth || null,
          gender: draftExt.gender || null,
          bio: draftExt.bio.trim() || null,
          updated_at: new Date().toISOString(),
        });
        if (dbErr) {
          if (dbErr.message.toLowerCase().includes('unique')) {
            throw new Error('That username or mobile number is already registered.');
          }
          throw dbErr;
        }
      }
      setExt(draftExt);
      setDirty(false);
      setEditing(false);
      setMsg('Profile updated successfully.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    if (dirty && !window.confirm('Discard unsaved profile changes?')) return;
    setDraftName(profile.name);
    setDraftExt(ext);
    setDirty(false);
    setEditing(false);
    setErr('');
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg('');
    if (!supabase) { setErr('Cloud password updates require Supabase.'); return; }
    if (newPwd.length < 6) { setErr('Password must be at least 6 characters.'); return; }
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    if (error) setErr(error.message);
    else { setMsg('Password updated successfully.'); setNewPwd(''); }
  };

  return (
    <div className="max-w-3xl space-y-5 animate-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Profile &amp; Account</h1>
          <p className="text-xs text-muted">Manage your personal details, unique username, photo, and security settings.</p>
        </div>
        {!editing && (
          <button onClick={() => { setDraftName(profile.name); setDraftExt(ext); setEditing(true); }} className="btn-primary text-xs">
            <Edit3 className="w-3.5 h-3.5" /> Edit Profile
          </button>
        )}
      </div>

      {err && <div className="acad-box acad-err text-xs font-semibold">{err}</div>}
      {msg && <div className="callout-ok-theme text-xs font-semibold flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}</div>}

      {/* Header Identity Card */}
      <div className="card card-interactive p-5 flex flex-wrap items-center gap-5">
        <div className="relative">
          {avatar ? (
            <img src={avatar} alt={profile.name} className="w-20 h-20 rounded-full object-cover border-2 border-indigo-600 shadow-sm" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-700 to-teal-700 text-white text-2xl font-bold flex items-center justify-center border-2 border-indigo-400">
              {initials}
            </div>
          )}
        </div>
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-bold truncate">{profile.name}</span>
            {ext.username && <span className="text-xs font-mono text-muted">@{ext.username}</span>}
            {userRole === 'admin' && (
              <span className="inline-flex items-center gap-1 badge-theme text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                <ShieldCheck className="w-3 h-3" /> Administrator
              </span>
            )}
          </div>
          <div className="text-xs text-muted">{userEmail || 'Local Account'} &middot; Role: <b className="capitalize">{userRole}</b></div>
          {ext.bio && !editing && <p className="text-xs text-secondary pt-0.5">{ext.bio}</p>}
          <div className="flex flex-wrap gap-2 pt-2">
            <label className="btn-primary py-1.5 px-3 text-xs cursor-pointer">
              <Camera className="w-3.5 h-3.5" /> {avatar ? 'Replace Photo' : 'Upload Photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={handleAvatarUpload} className="hidden" />
            </label>
            {avatar && (
              <button onClick={removeAvatar} className="btn-ghost py-1.5 px-3 text-xs text-rose-600">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Edit / View Profile Form */}
      {editing ? (
        <form onSubmit={handleSaveProfile} className="card p-5 space-y-4">
          <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-base font-bold">Edit Personal Information</h2>
            {dirty && <span className="text-[11px] font-semibold text-amber-600">Unsaved changes</span>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Display Name *</label>
              <input required value={draftName} onChange={(e) => { setDraftName(e.target.value); setDirty(true); }} className="w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input value={draftExt.fullName} onChange={(e) => { setDraftExt({ ...draftExt, fullName: e.target.value }); setDirty(true); }} className="w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Unique Username (optional)</label>
              <input value={draftExt.username} onChange={(e) => { setDraftExt({ ...draftExt, username: e.target.value }); setDirty(true); }} placeholder="e.g., anamika_priya" className="w-full rounded-lg border px-3 py-2 text-sm font-mono" />
              <p className="text-[10px] text-muted mt-1">3–30 chars: letters, numbers, `_` or `.`</p>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Mobile Login Identifier (optional)</label>
              <input value={draftExt.mobileLogin} onChange={(e) => { setDraftExt({ ...draftExt, mobileLogin: e.target.value }); setDirty(true); }} placeholder="+9198XXXXXXXX" className="w-full rounded-lg border px-3 py-2 text-sm" />
              <p className="text-[10px] text-muted mt-1">Alternative identifier only (not used for password recovery).</p>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date of Birth (optional)</label>
              <input type="date" value={draftExt.dateOfBirth} onChange={(e) => { setDraftExt({ ...draftExt, dateOfBirth: e.target.value }); setDirty(true); }} className="w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Gender (optional)</label>
              <select value={draftExt.gender} onChange={(e) => { setDraftExt({ ...draftExt, gender: e.target.value }); setDirty(true); }} className="w-full rounded-lg border px-3 py-2 text-sm">
                <option value="">Prefer not to say</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Short Biography (optional)</label>
            <textarea rows={2} value={draftExt.bio} onChange={(e) => { setDraftExt({ ...draftExt, bio: e.target.value }); setDirty(true); }} placeholder="Aspiring BPSC TRE English Teacher..." className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={cancelEdit} className="btn-ghost text-xs"><X className="w-3.5 h-3.5" /> Cancel</button>
            <button type="submit" disabled={saving} className="btn-teal text-xs"><Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>
      ) : (
        <div className="card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Teaching Level</label>
            <select value={profile.levels} onChange={(e) => onUpdateProfile({ ...profile, levels: e.target.value as TeachingLevel })} className="w-full rounded-lg border px-3 py-2 text-sm">
              <option value="all">All Three Levels (6–12)</option>
              <option value="6-8">Classes 6–8 (Middle)</option>
              <option value="9-10">Classes 9–10 (Secondary)</option>
              <option value="11-12">Classes 11–12 (Higher Sec.)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Daily Study Target (Hours)</label>
            <input type="number" min={1} max={14} value={profile.dailyHours} onChange={(e) => onUpdateProfile({ ...profile, dailyHours: Number(e.target.value) })} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Theme Preference</label>
            <select value={profile.theme} onChange={(e) => onUpdateProfile({ ...profile, theme: e.target.value as ThemeMode })} className="w-full rounded-lg border px-3 py-2 text-sm">
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
              <option value="sepia">Sepia Reading Mode</option>
              <option value="system">System Default</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Preferred Language</label>
            <select value={profile.readingLang} onChange={(e) => onUpdateProfile({ ...profile, readingLang: e.target.value as 'en' | 'en-hi' })} className="w-full rounded-lg border px-3 py-2 text-sm">
              <option value="en-hi">English + Hindi Explanations</option>
              <option value="en">English Only</option>
            </select>
          </div>
        </div>
      )}

      {/* Account & Security */}
      <form onSubmit={changePassword} className="card p-5 space-y-3">
        <h2 className="text-base font-bold">Account &amp; Security</h2>
        <p className="text-xs text-muted">Password recovery always uses your verified registered email address ({userEmail || 'N/A'}).</p>
        <div className="flex flex-wrap gap-2">
          <input type="password" minLength={6} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="New password (min 6 chars)" className="flex-1 min-w-[200px] rounded-lg border px-3 py-2 text-sm" />
          <button type="submit" className="btn-teal text-xs px-4">Update Password</button>
        </div>
      </form>

      {onSignOut && (
        <button onClick={onSignOut} className="btn-ghost text-rose-600 text-xs">
          <LogOut className="w-4 h-4" /> Sign Out Securely
        </button>
      )}
    </div>
  );
};
