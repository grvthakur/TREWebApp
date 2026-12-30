# TRE English Academy — BPSC TRE-4 Complete Preparation Portal

Modern, responsive, offline-ready web application converting the complete **BPSC TRE-4 English** preparation package (**Classes 6–8, 9–10 & 11–12**) into an interactive digital learning platform.

## Key Features
- **Local-First & Guest Mode:** Runs immediately with zero login. All progress persists in IndexedDB (`Dexie`).
- **Real Migrated Content:** **4,794 unique A–E MCQs**, **354 verified official TRE 1–3 PYQs**, **30 full-length mock tests** (10 × 150 Qs per level), **90 daily quizzes**, **12 weekly tests**, **955 vocabulary entries** (with Hindi meanings & SM-2 flashcards), **15 structured lesson modules** (18 Grammar chapters, 13 Literature chapters, NCERT/SCERT, GS, Bihar/CA, Linguistics, etc.), and a **90-day / 720-hour study planner**.
- **Realistic CBT Mock Simulator:** Countdown timer, 5-state question palette, Mark for Review, refresh-safe recovery, auto-submit on timeout, Option (E) vs Blank `−1/3` scoring, and Q-by-Q review.
- **PWA & Offline Support:** Installable manifest + service worker cache.
- **Reading Comfort:** Light, Dark, and Sepia themes, adjustable font size, Devanagari Hindi rendering (`Noto Sans Devanagari` / `Nirmala UI`), bookmarks, personal notes, and mistake notebook.
- **Backup & Restore:** Versioned JSON export/import. Optional Supabase schema provided in `supabase/migrations/001_init.sql`.

## Local Commands
```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## GitHub Pages Deployment
Configured with `HashRouter`, relative Vite base (`./`), and `.github/workflows/deploy.yml`. Enable **Settings → Pages → Source: GitHub Actions** on your new repository (`TRE-English-Academy`) before pushing to `main`.
