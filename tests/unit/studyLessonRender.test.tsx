import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StudyLessonPage } from '../../src/pages/StudyLessonPage';
import { buildLessonHtmlChunks } from '../../src/services/pdfService';
import type { LessonModuleData } from '../../src/types';

import grammar from '../../public/data/lessons/grammar.json';
import literature from '../../public/data/lessons/literature.json';
import timeline from '../../public/data/lessons/timeline.json';
import terms from '../../public/data/lessons/terms.json';
import linguistics from '../../public/data/lessons/linguistics.json';
import pedagogy from '../../public/data/lessons/pedagogy.json';
import comprehension from '../../public/data/lessons/comprehension.json';
import comprehensionAdv from '../../public/data/lessons/comprehension-adv.json';
import revision from '../../public/data/lessons/revision.json';
import ncertScert from '../../public/data/lessons/ncert-scert.json';
import generalStudies from '../../public/data/lessons/general-studies.json';
import mathematics from '../../public/data/lessons/mathematics.json';
import biharCa from '../../public/data/lessons/bihar-ca.json';
import qualifying from '../../public/data/lessons/qualifying-language.json';
import examInfo from '../../public/data/lessons/exam-info.json';
import syllabusDetail from '../../public/data/lessons/syllabus-detail.json';

const MODULE_MAP: Record<string, LessonModuleData> = {
  grammar, literature, timeline, terms, linguistics, pedagogy,
  comprehension, 'comprehension-adv': comprehensionAdv, revision,
  'ncert-scert': ncertScert, 'general-studies': generalStudies,
  mathematics, 'bihar-ca': biharCa, 'qualifying-language': qualifying,
  'exam-info': examInfo, 'syllabus-detail': syllabusDetail,
} as unknown as Record<string, LessonModuleData>;

vi.mock('../../src/services/contentService', () => ({
  contentService: {
    getLessonModule: vi.fn(async (slug: string) => {
      const m = MODULE_MAP[slug];
      if (!m) throw new Error(`Unknown module: ${slug}`);
      return m;
    }),
    getQuestions: vi.fn(async () => []),
  },
}));

vi.mock('../../src/storage/db', () => ({
  getActiveDbUserId: () => 'test-user',
  db: {
    completed: {
      where: vi.fn(() => ({ equals: () => ({ toArray: async () => [] }) })),
      put: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    notes: {
      get: vi.fn(async () => undefined),
      put: vi.fn(async () => undefined),
    },
    bookmarks: {
      get: vi.fn(async () => undefined),
      put: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
  },
}));

function renderLessonRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/study/:moduleSlug/:lessonId?" element={<StudyLessonPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('P0 Real React Rendering Verification — StudyLessonPage (All 260 Lessons)', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    window.scrollTo = vi.fn();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
  });

  it('reproduces Literature Ch. 1 -> Next -> Ch. 2 (literature-02) -> Previous without crashing', async () => {
    renderLessonRoute('/study/literature/literature-01');
    await screen.findByRole('heading', { level: 1, name: /Old English Period/i });

    // Click Next to navigate to literature-02 (the exact white-screen repro!)
    const nextLink = screen.getByRole('link', { name: /^Next$/i });
    fireEvent.click(nextLink);
    await screen.findByRole('heading', { level: 1, name: /Middle English Period/i });

    // Check Quick Revision toggle works cleanly on literature-02
    fireEvent.click(screen.getByRole('button', { name: /Quick Revision/i }));
    await screen.findByRole('region', { name: /Quick Revision/i });

    // Return to Read mode & navigate Previous -> literature-01
    fireEvent.click(screen.getByRole('button', { name: /^Read$/i }));
    const prevLink = screen.getByRole('link', { name: /Previous/i });
    fireEvent.click(prevLink);
    await screen.findByRole('heading', { level: 1, name: /Old English Period/i });
  });

  it('supports mobile swipe left to advance from literature-01 to literature-02', async () => {
    renderLessonRoute('/study/literature/literature-01');
    const h1 = await screen.findByRole('heading', { level: 1, name: /Old English Period/i });
    const article = h1.closest('article')!;
    fireEvent.touchStart(article, { touches: [{ clientX: 300, clientY: 200 }] });
    fireEvent.touchEnd(article, { changedTouches: [{ clientX: 120, clientY: 205 }] });
    await screen.findByRole('heading', { level: 1, name: /Middle English Period/i });
  });

  it('renders zero empty/duplicate callout cards in Literature Ch. 1–13', async () => {
    const litLessons = MODULE_MAP.literature.lessons.slice(0, 13);
    for (const lesson of litLessons) {
      cleanup();
      renderLessonRoute(`/study/literature/${lesson.id}`);
      await screen.findByRole('heading', { level: 1 });
      const callouts = Array.from(document.querySelectorAll('.acad-box'));
      const emptyCallouts = callouts.filter((el) => {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        return text.length < 18 || /^(Exam Trap|Verified Official BPSC PYQ Evidence|Quick Revision)$/i.test(text);
      });
      expect(emptyCallouts, `Empty callout in ${lesson.id}`).toEqual([]);
    }
  });

  it('renders ALL 260 lessons across 16 modules in React AND exports clean PDF HTML chunks', async () => {
    let rendered = 0;
    for (const [slug, mod] of Object.entries(MODULE_MAP)) {
      for (const lesson of mod.lessons) {
        // Verify PDF HTML chunks build cleanly with zero 'undefined' leaks
        const chunks = buildLessonHtmlChunks(lesson);
        expect(chunks.length, `No PDF chunks for ${lesson.id}`).toBeGreaterThan(0);
        for (const html of chunks) {
          expect(html, `undefined token in PDF HTML for ${lesson.id}`).not.toContain('>undefined<');
        }

        // Verify actual React mount without any ErrorBoundary swallowing exceptions
        cleanup();
        renderLessonRoute(`/study/${slug}/${lesson.id}`);
        await waitFor(() => {
          expect(screen.getByRole('heading', { level: 1 }).textContent?.trim().length).toBeGreaterThan(0);
        });
        rendered += 1;
      }
    }
    expect(rendered).toBe(271);
  }, 120000);
});
