# Chapter Mapping Fix Report

- **Grammar (`grammar.json`):** `475` missing `chapterId`s resolved → **`0` missing** (`1,230 / 1,230` mapped).
- **Literature (`literature.json`):** `155` missing `chapterId`s resolved → **`0` missing** (`905 / 905` mapped).
- **Total Previously Inaccessible Questions Recovered:** **`630`** (zero duplicate question IDs created).
- **Prepositions Teaching-Level Fix (`grammar-09`):** All **`115`** questions now explicitly include `6-8`, `9-10`, and `11-12` (previously only `6` were tagged `11-12`).
- **Lesson `practiceFilter.topic` Strings Aligned:** All `18` Grammar lessons and `13` core Literature period lessons now match exact canonical `q.topic` and `q.chapterId` values.
- **Sticky Toolbar Fix (`StudyLessonPage.tsx`):** Removed `overflow-hidden` from `<article>` wrapping the `sticky` toolbar, added `rounded-t-xl`, `flex-col sm:flex-row` header wrapping, and `scroll-mt-36` so **Practise Related MCQs** is never clipped on any viewport or zoom.
