// Lazy-loaded cached content service (compatible with GitHub Pages relative paths & offline PWA)
import type {
  LessonModuleData,
  MockData,
  MockMeta,
  PYQDataset,
  Question,
  QuestionSectionMeta,
  SearchEntry,
  StudyDay,
  SyllabusItem,
  VocabItem,
} from '../types';

const cache = new Map<string, Promise<unknown>>();

function fetchJSON<T>(relPath: string): Promise<T> {
  if (!cache.has(relPath)) {
    const p = fetch(`./data/${relPath}`).then((res) => {
      if (!res.ok) throw new Error(`Failed to load ./data/${relPath} (${res.status})`);
      return res.json() as Promise<T>;
    });
    cache.set(relPath, p);
  }
  return cache.get(relPath) as Promise<T>;
}

export const contentService = {
  clearCache: () => {
    cache.clear();
  },
  getQuestionIndex: () => fetchJSON<{ total: number; sections: QuestionSectionMeta[] }>('questions/index.json'),
  getQuestionSection: (slug: string) => fetchJSON<Question[]>(`questions/${slug}.json`),
  getQuestionsBySections: async (slugs: string[]): Promise<Question[]> => {
    const uniqueSlugs = Array.from(new Set(slugs.filter(Boolean)));
    const lists = await Promise.all(uniqueSlugs.map((slug) => contentService.getQuestionSection(slug)));
    return lists.flat();
  },
  getAllQuestions: async (): Promise<Question[]> => {
    const idx = await contentService.getQuestionIndex();
    const lists = await Promise.all(idx.sections.map((s) => contentService.getQuestionSection(s.slug)));
    return lists.flat();
  },
  getPYQs: () => fetchJSON<PYQDataset>('pyqs.json'),
  getMockIndex: () => fetchJSON<{ total: number; mocks: MockMeta[] }>('mocks/index.json'),
  getMock: (id: string) => fetchJSON<MockData>(`mocks/${id}.json`),
  getQuizzes: () =>
    fetchJSON<{
      dailyQuizzes: { id: string; day: number; title: string; questions: Question[] }[];
      weeklyTests: { id: string; week: number; title: string; questions: Question[] }[];
    }>('quizzes.json'),
  getVocabulary: () => fetchJSON<{ total: number; items: VocabItem[] }>('vocabulary.json'),
  getLessonManifest: () =>
    fetchJSON<{ slug: string; title: string; levels: string[]; count: number; sizeKB: number }[]>('lessons/index.json'),
  getLessonModule: (slug: string) => fetchJSON<LessonModuleData>(`lessons/${slug}.json`),
  getStudyPlan: () =>
    fetchJSON<{ totalDays: number; totalHours: number; hoursPerDay: number; days: StudyDay[] }>('study-plan.json'),
  getSyllabus: () => fetchJSON<SyllabusItem[]>('syllabus.json'),
  getExamInfo: () =>
    fetchJSON<{
      examName: string;
      lastVerified: string;
      officialPortal: string;
      examDate: string | null;
      examDateLabel: string;
      totalQuestions: number;
      durationMinutes: number;
      maxMarks: number;
      meritMarks: number;
      optionERule: string;
      negativeMark: number;
      sections: { part: string; name: string; questions: number; marks: number; type: string; status: string }[];
      levels: { code: string; name: string; textbooks: string }[];
    }>('exam-info.json'),
  getSearchIndex: () => fetchJSON<SearchEntry[]>('search-index.json'),
};
