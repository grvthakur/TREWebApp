# Visual QA Report — TRE English Academy V2

## Dark Mode Root Cause Found & Fixed
- **Root Cause:** `index.html` had hardcoded `<body class="bg-slate-50 text-slate-900 antialiased">`, which has higher CSS cascade specificity than `@layer base { body { background-color: var(--bg); color: var(--text); } }`. In Dark Mode, cards turned dark (`--surface`), while the page background remained white and inherited dark text (`text-slate-900`) made questions/options unreadable.
- **Fix Applied:**
  1. Removed hardcoded Tailwind light background/text classes from `<body>` in `index.html`.
  2. Added synchronous anti-flash `<script>` in `<head>` to apply `light` / `dark` / `sepia` / `system` before first paint.
  3. Replaced component-level hardcoded colors in `PracticePage.tsx`, `MockExamPage.tsx`, `StudyLessonPage.tsx`, `AppLayout.tsx`, `SettingsPage.tsx`, `AuthPage.tsx`, and `AdminPage.tsx` with centralized semantic CSS variables (`src/styles/index.css`).

## Browser Verification Summary
- **Light Mode:** Clean, high contrast, zero horizontal overflow (`1264.8px` body inside `1280px` viewport).
- **Dark Mode:** Deep navy page background (`#0b1220`), dark slate cards (`#131f33`), crisp light text (`#f1f5f9`), readable amber/green/red feedback banners, readable inputs & search modal (`1351.2px` inside `1366px` viewport).
- **Sepia Reading Mode:** Warm cream background (`#f3ecdd`) with dark brown sidebar (`#2d241c`) and clear text contrast.
- **Admin CMS Polish Applied:** Added `Option E` input in Add Question form and explicit labels (`Duration (minutes)`, `Total Questions`) in Mock Builder.
