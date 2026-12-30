# Study Notes Digital Textbook Experience Report

## Implemented Upgrades (`src/pages/StudyLessonPage.tsx`)
- **Semantic Academic Callout Cards (`classifyAcademicCallout`):** Automatically elevates matching textbook paragraphs (`Definition:`, `Rule:`, `Correct:`, `Incorrect:`, `Exam Trap:`, `Exception:`, `Quick Revision:`) into color-coded academic cards with accessible text labels and Light/Dark/Sepia contrast — preserving every word of the original academic content with zero invented rules or facts.
- **Hindi Explanation Boxes:** Styled in cyan/teal semantic tokens with proper Devanagari typography (`Noto Sans Devanagari`, `Nirmala UI`, `Mangal`).
- **Normalized Freehand Ink Overlay:** Pen, Highlighter, Eraser, Undo/Redo, visibility toggle, clear, and per-UUID persistence using normalized `0..1` coordinates so strokes stay aligned across screen resizes and reloads.
- **Direct Bilingual PDF Export:** Uses `pdfService.ts` browser-shaped HTML → `html2canvas` → paginated A4 `jsPDF` download so Devanagari conjuncts and matras render accurately with no print dialog required.
