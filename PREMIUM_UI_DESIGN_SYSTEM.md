# Premium UI Design System (`src/styles/index.css`)

Controlled multi-color semantic academic palette across **Light**, **Dark**, and **Sepia** modes:

| Semantic Role | Color Family | CSS Token Prefix |
|---|---|---|
| Primary Actions & Navigation | Indigo | `--glow-primary`, `.btn-primary` |
| Definitions & Core Concepts | Blue | `--def-*`, `.acad-def` |
| Important Grammar Rules | Violet | `--rule-*`, `.acad-rule` |
| Correct Examples & Completed | Emerald | `--correct-*`, `.acad-ok` |
| Common Errors & Incorrect | Rose | `--wrong-*`, `.acad-err` |
| Examination Traps | Orange | `--trap-*`, `.acad-trap` |
| Exceptions & Notes | Amber | `--warn-*`, `.acad-warn` |
| Hindi Explanations | Cyan | `--hindi-*`, `.hindi-box` |
| Quick Revision & Memory Tricks | Teal | `--rev-*`, `.acad-rev`, `.btn-teal` |

## Micro-Interactions & Accessibility
- Subtle hover elevation and soft border glow on `.card-interactive`.
- Smooth press feedback (`active:scale-[0.98]`) and accent focus rings (`--glow-teal`).
- Clean `fadeSlideUp` entrance animations (`.animate-enter`).
- Full `@media (prefers-reduced-motion: reduce)` respect disabling transitions/animations automatically.
