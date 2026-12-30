import type { ThemeMode } from '../types';

export function resolveEffectiveTheme(mode: ThemeMode): 'light' | 'dark' | 'sepia' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }
  return mode;
}

export function applyTheme(mode: ThemeMode): 'light' | 'dark' | 'sepia' {
  const effective = resolveEffectiveTheme(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'sepia');
    root.classList.add(effective);
    root.setAttribute('data-theme', effective);
  }
  try {
    localStorage.setItem('tre_theme', mode);
  } catch {
    // ignore storage errors
  }
  return effective;
}

export function getSavedTheme(): ThemeMode {
  try {
    const v = localStorage.getItem('tre_theme');
    if (v === 'light' || v === 'dark' || v === 'sepia' || v === 'system') return v;
  } catch {
    // ignore
  }
  return 'light';
}
