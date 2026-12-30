# PDF Verification Report (V4.1)

**Implementation:** `src/services/pdfService.ts` using `jspdf` (`^4.2.1`) and `jspdf-autotable` (`^5.0.9`).

## Direct `.pdf` Downloads Implemented
- **Download Centre (`/downloads`):** 12 one-click direct `.pdf` exports (Syllabus All/6–8/9–10/11–12, Grammar Ch.1, Literature Ch.1, Vocabulary 500, Linguistics, GS, Revision Sheet, Verified PYQs, Sample 150-Q Mock).
- **Syllabus Explorer (`/syllabus`):** Direct `.pdf` download of the active level-filtered syllabus table.
- **Vocabulary Master (`/vocabulary`):** Direct `.pdf` download of the active filtered word list.
- **Study Lessons (`/study/:module/:lesson`):** Direct `.pdf` download of the active chapter.
- **Mock Test Results (`/mocks/:mockId`):** Direct `.pdf` download of the score summary + question-by-question review table.
- **Handwritten Notebook (`/notebook`):** Multi-page landscape A4 `.pdf` compiled directly from all canvas pages.

## Honest Font Limitation
- `jsPDF`'s built-in Helvetica font covers Latin-1 cleanly (producing tiny, crisp, instant `.pdf` downloads with zero external font download bloat).
- Devanagari (Hindi) blocks inside direct `jsPDF` exports display a clear note directing the user to the separate **Print** button (`window.print()`) which renders full system Devanagari fonts accurately.
- Automated test (`tests/unit/v4_features.test.ts`) verifies `%PDF-` magic header, non-empty output, and multi-page generation.
