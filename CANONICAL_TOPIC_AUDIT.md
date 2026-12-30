# TRE English Academy — Canonical Topic Classification & Deficiency Audit

**Generated:** 2026-12-30  
**Workspace:** `D:\Learnings\TRE_English_Academy`

## 1. Exact Per-File Question Bank Reconciliation (`5,049` Total)

| Question Bank File | Exact Unique MCQs |
|---|---:|
| `comprehension.json` | 100 |
| `general-studies.json` | 850 |
| `grammar.json` | 755 |
| `literary-terms.json` | 226 |
| `literature.json` | 904 |
| `pg-advanced.json` | 518 |
| `qualifying.json` | 200 |
| `textbooks-1112.json` | 234 |
| `textbooks-68.json` | 240 |
| `textbooks-910.json` | 222 |
| `textbooks-shared.json` | 200 |
| `vocabulary.json` | 600 |
| **EXACT TOTAL SUM** | **5,049** |

Zero discrepancy exists between individual files and `scripts/audit_content.mjs` (`5,049 / 5,049` verified, `0` duplicate stems, `0` empty explanations).

## 2. Why `Parts of Speech & Nouns` Showed `3` vs. Earlier `193`
Earlier module-level counts grouped multiple related subtopics under the `grammar-01` umbrella (`Nouns (Number & Plurals)`: 45 + `Collective Nouns`: 35 + `Nouns (Gender)`: 25 + `Word Formation`: 65 + `Parts of Speech & Nouns`: 3 + `Pronouns`: 20 = **193**). Counting raw `topic` strings alone split those into separate buckets. All existing question IDs and historical attempts are preserved untouched.

## 3. Canonical Grammar Family Counts (Real Gaps vs. Adequate Coverage)
| Canonical Family | Combined Unique Qs | Status (`target 50–100`) |
|---|---:|---|
| Nouns, Number, Gender, Collective & Word Formation | 173 | Adequate |
| Tenses, Aspects & Conditionals | 117 | Adequate |
| Prepositions & Fixed Usage | 110 | Adequate |
| Verbs, Irregular Verbs & Modals | 89 | Adequate |
| Subject-Verb Agreement (Concord) | 55 | Adequate |
| Articles & Determiners | 50+ | Adequate |
| Error Detection & Correction | 46 | Near Target (`+4`) |
| Adjectives & Degrees of Comparison | 40 | Under Target (`+10`) |
| Active & Passive Voice | 20 | **Real Gap (`+30`)** |
| Pronouns & Antecedent Agreement | 19 | **Real Gap (`+31`)** |
| Direct & Indirect Speech (Narration) | 15 | **Real Gap (`+35`)** |
| Non-Finite Verbs (Infinitive/Gerund/Participle) | 7 | **Real Gap (`+43`)** |
| Conjunctions & Correlative Pairs | 6 | **Real Gap (`+44`)** |
| Phrases & Clauses | 4 | **Real Gap (`+46`)** |
| Sentence Transformation | 3 | **Real Gap (`+47`)** |
| Punctuation & Mechanics | 3 | **Real Gap (`+47`)** |
| Adverbs & Inversion Rules | 2 | **Real Gap (`+48`)** |

## 4. Reading Comprehension Rule Exception
Reading Comprehension is **not** evaluated at 50 questions per individual passage. Each distinct passage carries **5–10 high-quality questions** (factual, inferential, contextual vocabulary, tone, purpose, central idea). Current `comprehension.json` has `100` verified Qs across distinct passages; expansion will add **new distinct passages**, not pad existing ones.

## 5. NCERT / Bihar SCERT Chapter-Wise Status
- Currently all 4 `textbooks-*.json` files hold `896` verified MCQs grouped at textbook level (`1` unique `chapterId` placeholder per file).
- **Required hierarchy going forward:** `Board → School Class → Textbook → Chapter → Study Notes → Chapter-Wise MCQs` (`≥50` unique MCQs per applicable chapter). Marked honestly as **Partially Complete** in `CONTENT_PROGRESS.md`.

## 6. Official PYQ Availability & Missing Register (`520` Verified)
- `TRE-1 (26/2023) Common Paper-1 (Series A)`: **25 Qs** (Partial Official Extract)
- `TRE-1 (26/2023) Classes 6–8`: **Not Recruited** in TRE-1
- `TRE-1 (26/2023) Classes 9–10 Paper-3 (Series A)`: **120 Qs** (Official Recovered Paper)
- `TRE-1 (26/2023) Classes 11–12 Paper-4 (Series A)`: **120 Qs** (Official Recovered Paper)
- `TRE-2 (27/2023) Classes 6–8 & 9–10`: **Final Answer Keys Only** (question text PDF extraction still pending)
- `TRE-2 (27/2023) Classes 11–12 (Series A)`: **128 Qs** (Official Recovered Paper)
- `TRE-3 (22/2024) Classes 6–8 & 9–10`: **Official Answer Keys Only** (question text PDF extraction still pending)
- `TRE-3 (22/2024) Classes 11–12 (Set E)`: **127 Qs** (Official Recovered Paper)
