# Centralized Timer & Live Clock System Report

- **Pure Utilities (`src/utils/timers.ts`):** `formatISTClock` (12h/24h `Asia/Kolkata`), `getWeekdayFromIsoDate`, `getRemainingSeconds` (absolute deadline, never negative), `getTimerWarningLevel` (`normal`, `30m`, `15m`, `5m`, `1m`, `expired`), `formatHMS`, and `computeExamCountdown`.
- **Isolated Live Clock (`src/components/LiveClock.tsx`):** Self-contained 1-second interval component rendered in the desktop header (`compact`) and Dashboard — prevents rerendering the entire app every second.
- **Pomodoro Focus Timer (`src/pages/FocusTimerPage.tsx`, route `/focus`):** Presets (`25/5`, `50/10`, `90/15`), circular SVG progress ring, deadline-accurate countdown, Start/Pause/Resume/Reset/Skip, automatic logging of completed focus sessions to `db.studySessions`, and today's tracked study time summary.
- **Mock Exam Deadline Persistence (`src/pages/MockExamPage.tsx`):** Uses absolute `deadlineAt` timestamps persisted in per-UUID IndexedDB and synced to `public.mock_attempts`, ensuring refreshes, restarts, and tab throttling never reset the clock.
