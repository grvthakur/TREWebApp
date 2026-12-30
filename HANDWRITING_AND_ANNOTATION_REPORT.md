# Handwriting & Annotation Report (V4.1)

## Handwritten Notebook (`src/pages/NotebookPage.tsx`)
- **Canvas:** HTML5 Pointer Events (`touch-none`), supports mouse, finger, and stylus (`pressure` captured).
- **Tools:** Pen, Pencil, Highlighter, Eraser; 8 ink colors; adjustable stroke width (1–12).
- **Paper Styles:** Ruled, Blank, Grid, Dotted.
- **Page Management:** Multi-page notebooks, Add Page, Duplicate Page, Delete Page (with confirmation), Reorder Pages (`←` / `→`), Clear Page, Undo/Redo stack.
- **Organization:** Multiple notebooks + Subject tag selector (`Grammar`, `Literature`, `Vocabulary`, `NCERT/SCERT`, `General Studies`, `Mistake Log`).
- **Exports:** PNG export (active page), Direct multi-page A4 Landscape PDF download (`downloadNotebookPdf`), and Browser Print.
- **Isolation & Sync:** Stored as editable stroke JSON in `tre_handwritten_notebooks_<user-uuid>`, pushed/pulled via `syncEngine.ts` to `public.student_notebooks` and `public.notebook_pages` with strict `isSyncStillValid(gen, user.id)` guards.

## Study Lesson Annotations (`src/pages/StudyLessonPage.tsx`)
- Toggleable **Highlight** mode: click any lesson block/paragraph to toggle a yellow highlight saved privately per user UUID (`tre_lesson_ann_<uid>_<lessonId>`).
- Personal chapter **Note** box + **Clear Lesson Highlights** action.
- Synced to `public.lesson_annotations` by `syncEngine.ts`.
