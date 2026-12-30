# General Studies (Part-II) — Expansion Report

**Branch:** `release-1-fixes`  
**Total GS Bank:** `928` → **`1,133` unique MCQs (`+205` distinct conceptual MCQs)**  
**Platform Total:** `7,182` → **`7,387` unique MCQs**

## Subject-Wise Before / After Counts

| Subject / Domain | Before | After | Added | Notes |
| :--- | ---: | ---: | ---: | :--- |
| Mathematics & Reasoning | 618 (2 broad buckets) | 618 (21 distinct topics) | 0 (`190` reclassified) | `0` Median/Series/Simplify leaks in Ratio & Proportion; `78` difficulty labels normalized |
| General Science (Phy/Chem/Bio) | 60 | **105** | **+45** | 15 Physics + 15 Chemistry + 15 Biology (NCERT 6–10) |
| History & INM | 50 | **90** | **+40** | Ancient, Medieval, 1857, Reform, INC, Gandhian Era, INA & Bihar freedom struggle |
| Geography | 50 | **70** | **+20** | Physical, Indian, World & Bihar Geography |
| Indian Polity | 50 | **70** | **+20** | Preamble, FR/FD/DPSP, Parliament, Judiciary, PRIs, Amendments, Emergency |
| Bihar Special | 50 | **70** | **+20** | Divisions, GI Tags, UNESCO, Monuments, Personalities, Schemes, Census 2011 |
| Indian Economy | 0 | **20** | **+20** | NEW canonical topic: GDP, RBI, Monetary/Fiscal, GST, Budget, Schemes |
| Environment & Ecology | 0 | **20** | **+20** | NEW canonical topic: Ecosystems, Biodiversity, Pollution, Climate, Protected Areas |
| Static GK | 0 | **20** | **+20** | NEW canonical topic: Orgs, Awards, Books, Symbols, Days, Indian Firsts |
| Current Affairs 2026 | 50 | 50 | 0 | Primary-source verification queued (zero events fabricated) |
| **Total GS** | **928** | **1,133** | **+205** | **Zero duplicate IDs or template clones added** |

## Application Integration Completed
- Created **`GeneralStudiesPage`** (`/general-studies`) displaying all **9 GS subjects** with live dynamic MCQ counts, direct subject-wise practice links, Notes links, **`40-Q GS Sectional Test`**, **`Official GS PYQs (159)`**, and clean separation from **`Math & Reasoning (618)`**.
- Wired all 4 `general-studies.json` lessons (`general-studies-01..04`) to real individual topics (`History/INM`, `Number Series`, `General Science`, `Polity`).
- Updated sidebar navigation so **General Studies** opens the new GS Hub directly (preserving `/study/general-studies`).
