# Functional QA Report — TRE English Academy V2

## Automated Verification (Actual Executed Results)
- **TypeScript Strict Check (`npm run typecheck`):** `0 errors`
- **Unit Test Suite (`npm test` — Vitest):** **4 test files passed (4/4) | 11 tests passed (11/11)**
  - `tests/unit/scoring.test.ts` (3 passed): Option E (0 penalty) vs Blank (`−1/3`) vs Wrong (`−1/3`), qualifying pass/fail (`9/30`), safe A–D shuffling preserving Option E.
  - `tests/unit/spacedRepetition.test.ts` (2 passed): SM-2 `Again` / `Hard` / `Good` / `Easy` interval scheduling.
  - `tests/unit/backup.test.ts` (2 passed): Schema v1 backup validation and malformed payload rejection.
  - `tests/unit/theme_and_admin.test.ts` (4 passed): Light/Dark/Sepia resolution, root class & `data-theme` attribute updates, Admin question validation (missing stem, duplicate options, invalid answer key).
- **Production Build (`npm run build`):** Built cleanly in Vite 6 (`dist/index.html` 1.67 kB, `index.css` 35.00 kB, code-split JS chunks).

## Real-Browser Functional QA (`http://localhost:4173/`)
- **Onboarding Modal:** PASS — entered `"QA Student"`, selected `"All Three Levels (6–12)"`, redirected to Dashboard.
- **Dashboard (Light & Dark):** PASS — global dark navy background, crisp KPI cards, Today's Study Plan, Quick Start Actions, zero overflow.
- **Practice Zone (Dark & Sepia):** PASS — question text, badge, all 5 options (`A–E`), Correct/Incorrect styling, and feedback box clearly readable.
- **Mock Tests (30) → Mock Test 1:** PASS — Q1, options `A–E`, countdown timer (`02:29:54`), 150-question palette readable.
- **Admin CMS (`#/admin`):** PASS — all 7 tabs render cleanly in Dark Mode. Added Option E input & visible numeric labels in Mock Builder post-QA.
- **Account & Sync (`#/auth`):** PASS — Local-Only Guest Mode banner & form controls verified.
- **Console Errors / Failed Network Requests:** `0` console errors | `0` failed requests.

## Pending External Verification
- Live Supabase cloud auth, cross-device sync, and multi-account RLS testing require creating a Supabase project and adding `.env.local` credentials (`SUPABASE_SETUP_GUIDE.md`).
