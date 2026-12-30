# General Studies (Part-II) — Content Audit

**Branch:** `release-1-fixes`  
**Audit Scope:** `public/data/questions/general-studies.json`, `public/data/lessons/general-studies.json`, `public/data/lessons/mathematics.json`, `public/data/lessons/bihar-ca.json`, `public/data/pyqs.json` (Part-II only).  
**Total GS Questions Inspected:** `928` unique IDs  
**Total Official Part-II GS PYQs Inspected:** `159` items

## 1. Baseline Inventory (Before Overhaul)

| Subject / Domain | Existing Unique MCQs | Official Part-II PYQs | Study Lessons |
| :--- | ---: | ---: | ---: |
| Mathematics & Reasoning | 618 | 32 | 5 (`mathematics.json`) |
| General Science | 60 | 33 | 1 (partial) |
| History & INM | 50 | 24 | 0 dedicated |
| Geography | 50 | 25 | 1 (combined) |
| Indian Polity | 50 | 2 (Polity/World) | 1 (combined) |
| Bihar Special | 50 | 41 (incl. CA) | 1 (`bihar-ca-01`) |
| Current Affairs 2026 | 50 | — (inside 41 above) | 1 (`bihar-ca-03`) |
| Indian Economy | 0 dedicated | 0 | 0 dedicated |
| Environment & Ecology | 0 dedicated | 0 | 0 dedicated |
| Static GK | 0 dedicated | 0 | 0 dedicated |
| **Total** | **928** | **159** | **12 (4 GS + 5 Math + 3 Bihar/CA)** |

## 2. Confirmed Defects Found & Status

1. **Math & Reasoning Misclassifications — FIXED (`190` Qs reclassified):**
   - `49` **Number Series** items were wrongly placed in `Ratio and Proportion` (due to generic `:` colon regex).
   - `1` **Median (`Elementary Statistics`)** item was wrongly placed in `Ratio and Proportion`.
   - `1` **Simplification** item was wrongly placed in `Ratio and Proportion`.
   - `14` **Direction Sense** items were wrongly placed in `Speed, Time and Distance`.
   - `124` **Ranking & Order** items were lumped inside generic `Basic Reasoning`.
   - Verified post-fix: `0` median, `0` series, `0` simplify leaks inside `Ratio and Proportion` (`90` Qs).
2. **Difficulty Casing Inconsistency — FIXED (`78` Qs):**
   - `'moderate'` (`78`) normalized to `'Moderate'` (`928/928` consistent Title Case).
3. **Numerical Template Cloning (Documented — `~589/618` Math & Reasoning Qs):**
   - Top repeated skeletons: `Ranking row` (`124x`), `Divide Rs ratio` (`87x`), `ax + b = c` (`51x`), `Number series` (`49x`), `Simple Interest` (`46x`), `Profit SP` (`45x`), `% of X` (`42x`), `D = S × T` (`38x`), `CI − SI` (`30x`), `x²` (`23x`), `Successive discount` (`20x`), `Average speed` (`20x`), `Direction sense` (`14x`).
   - Preserved existing IDs so historical attempts remain intact; new expansion batches must contain genuinely distinct conceptual & word problems rather than numerical substitutions.
4. **Repeated Non-Math Factual Hints (Audited):**
   - `Geography`: `dakshin ganga` (`2` items)
   - `Polity`: `article 32` (`6` references), `article 21` (`4`), `article 17` (`2`)
   - `Bihar Special`: `sorrow of bihar` (`2`), `bihar diwas` (`2`)
5. **Answer Key Distribution (Before Expansion):**
   - `A: 275` (`29.6%`), `B: 213` (`23.0%`), `C: 229` (`24.7%`), `D: 211` (`22.7%`). Slight A-bias; keep new batches balanced across `A/B/C/D`.
6. **Severe Study-Material & Question Gaps:**
   - Dedicated chapters & substantial conceptual MCQs missing for **History & INM** (especially Ancient, Medieval, Revolt of 1857, Gandhian Era, Bihar freedom struggle), **Physics / Chemistry / Biology**, **Physical/Indian/World/Bihar Geography**, **Polity**, **Indian Economy**, **Environment & Ecology**, and **Static GK**.
   - `1–4` Qs only in `Mensuration` (`4`), `HCF & LCM` (`2`), `Number System` (`2`), `Average` (`1`), `Trains` (`1`), `Geometry` (`1`), `Time and Work` (`1`), `Fractions and Decimals` (`1`), `Elementary Statistics` (`1`).
