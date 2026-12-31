import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock, FileQuestion,
  Sparkles, Target, Timer, TrendingUp,
} from 'lucide-react';
import { db } from '../storage/db';
import { contentService } from '../services/contentService';
import { getDailyQuote } from '../data/quotes';
import { LiveClock } from '../components/LiveClock';
import { ExamCountdown } from '../components/ExamCountdown';
import type { AttemptRecord, MockAttempt, StudyDay, UserProfile } from '../types';

interface Props {
  profile: UserProfile;
}

export const DashboardPage: React.FC<Props> = ({ profile }) => {
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [mocks, setMocks] = useState<MockAttempt[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [vocabMastered, setVocabMastered] = useState(0);
  const [studyHours, setStudyHours] = useState(0);
  const [todayPlan, setTodayPlan] = useState<StudyDay | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [hasActiveMock, setHasActiveMock] = useState<string | null>(null);
  const [totals, setTotals] = useState({ mcqs: 0, pyqs: 0, vocab: 0, mocks: 0, lessons: 0 });

  const startMs = new Date(profile.startDate).getTime();
  const prepDay = Math.max(1, Math.min(90, Math.floor((Date.now() - startMs) / 86400000) + 1));

  useEffect(() => {
    Promise.all([
      db.attempts.toArray(),
      db.mockAttempts.toArray(),
      db.completed.toArray(),
      db.vocabProgress.toArray(),
      db.studySessions.toArray(),
      db.activeMock.toArray(),
      contentService.getStudyPlan().catch(() => null),
      contentService.getQuestionIndex().catch(() => null),
      contentService.getPYQs().catch(() => null),
      contentService.getVocabulary().catch(() => null),
      contentService.getMockIndex().catch(() => null),
      contentService.getLessonManifest().catch(() => null),
    ]).then(([att, mk, comp, vp, sess, active, plan, qi, pq, vc, mi, lm]) => {
      setAttempts(att);
      setMocks(mk);
      setCompletedCount(comp.filter((c) => c.kind === 'lesson').length);
      setCompletedIds(new Set(comp.map((c) => c.id)));
      setVocabMastered(vp.filter((v) => v.state === 'mastered' || v.state === 'familiar').length);
      setStudyHours(Number((sess.reduce((s, x) => s + x.durationMinutes, 0) / 60).toFixed(1)));
      setHasActiveMock(active[0]?.mockId ?? null);
      if (plan) setTodayPlan(plan.days.find((d) => d.day === prepDay) ?? plan.days[0]);
      setTotals({
        mcqs: qi?.total ?? 0,
        pyqs:
          pq?.datasetNotes?.availableCount ??
          pq?.items?.filter((i) => !i.isPlaceholder && Boolean(i.stem?.trim())).length ??
          pq?.total ??
          0,
        vocab: vc?.total ?? 0,
        mocks: mi?.total ?? 0,
        lessons: Array.isArray(lm) ? lm.reduce((s, m) => s + (m.count || 0), 0) : 72,
      });
    });
  }, [prepDay]);

  const uniqueAttempted = new Set(attempts.map((a) => a.questionId)).size;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;
  const accuracy = attempts.length > 0 ? Math.round((correctAttempts / attempts.length) * 100) : 0;
  const pyqDone = new Set(attempts.filter((a) => a.source === 'pyq').map((a) => a.questionId)).size;
  const avgMock = mocks.length > 0
    ? Number((mocks.reduce((s, m) => s + m.score.meritScore, 0) / mocks.length).toFixed(1))
    : 0;
  const dailyQuote = getDailyQuote();
  const lessonPct = totals.lessons > 0 ? Math.min(100, Math.round((completedCount / totals.lessons) * 100)) : 0;
  const ringCircumference = 2 * Math.PI * 34;
  const ringOffset = ringCircumference * (1 - lessonPct / 100);
  const istDateStr = (() => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
      }).format(new Date());
    } catch {
      return '';
    }
  })();

  return (
    <div className="space-y-6">
      {/* 1. Premium Indigo Welcome Hero */}
      <div className="hero-indigo rounded-2xl text-white p-6 border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] uppercase tracking-wider text-indigo-100 font-semibold">
              BPSC TRE 4.0 (Advt. 15/2026) &middot; Tentative &middot; {profile.levels === 'all' ? 'Classes 6–12' : `Classes ${profile.levels}`}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-2.5 tracking-tight">Welcome back, {profile.name}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-indigo-100/90 mt-2">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                Exam Window: <b className="text-white">24–27 April 2027</b>
              </span>
              <span className="text-indigo-200/60 hidden sm:inline" aria-hidden="true">&middot;</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                Preparation Target: <b className="text-white">24 April 2027</b>
              </span>
              <span className="text-indigo-200/60 hidden sm:inline" aria-hidden="true">&middot;</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                Daily Study Target: <b className="text-white">{profile.dailyHours}&nbsp;h/day</b>
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5 mt-4">
              <Link to="/study/grammar" className="inline-flex items-center gap-2 rounded-xl bg-white text-indigo-950 px-4 py-2 text-sm font-bold hover:bg-indigo-50 transition">
                <BookOpen className="w-4 h-4" /> Continue Learning
              </Link>
              <Link to="/topic-practice" className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 text-white px-4 py-2 text-sm font-semibold hover:bg-white/20 transition">
                <Target className="w-4 h-4" /> Resume Practice
              </Link>
              {hasActiveMock && (
                <Link to={`/mocks/${hasActiveMock}`} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 text-white px-4 py-2 text-sm font-bold hover:bg-indigo-400 transition">
                  <Timer className="w-4 h-4" /> Resume Mock
                </Link>
              )}
            </div>
          </div>

          {/* Real Circular Progress Ring (Actual completed lessons / total lessons — zero fake scores!) */}
          <div className="flex items-center gap-4 shrink-0 self-start lg:self-center">
            <div className="text-center">
              <svg width="84" height="84" viewBox="0 0 84 84" aria-label={`Lesson progress ${lessonPct}%`}>
                <circle cx="42" cy="42" r="34" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="7" />
                <circle
                  cx="42" cy="42" r="34" fill="none" stroke="#A5B4FC" strokeWidth="7"
                  strokeDasharray={ringCircumference} strokeDashoffset={ringOffset}
                  strokeLinecap="round" transform="rotate(-90 42 42)"
                  className="transition-all duration-500"
                />
                <text x="42" y="47" textAnchor="middle" fill="#FFFFFF" fontSize="15" fontWeight="800">
                  {lessonPct}%
                </text>
              </svg>
              <div className="text-[11px] text-indigo-100/90 font-semibold mt-0.5">
                {totals.lessons > 0 ? `${completedCount}/${totals.lessons} Lessons` : 'Curriculum Progress'}
              </div>
              <div className="text-[11px] text-indigo-200/75 uppercase tracking-wider">Lesson Completion</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. LAYOUT B — Dedicated Daily Inspiration Section (3D Maa Saraswati + Bilingual Quote) */}
      <section className="inspiration-card px-5 py-4 sm:px-7 sm:py-5 grid grid-cols-1 md:grid-cols-[152px_1fr] items-center gap-4 sm:gap-7" aria-label="Daily Inspiration">
        <div className="inspiration-art w-24 h-24 sm:w-36 sm:h-36 mx-auto md:mx-0">
          <img
            src="./branding/saraswati-emblem.png"
            alt="Maa Saraswati 3D emblem with Veena, Lotus and Book"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="text-center md:text-left min-w-0">
          <div className="flex flex-wrap items-center justify-center md:justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--gold)' }}>
              Daily Inspiration
            </span>
            {istDateStr && <span className="text-[11px] text-muted">{istDateStr}</span>}
          </div>
          <div className="quote-serif text-4xl leading-none select-none opacity-55 -mb-1" style={{ color: 'var(--gold)' }}>&ldquo;</div>
          <p className="text-lg sm:text-[21px] font-bold tracking-tight leading-snug" style={{ color: 'var(--text)' }}>
            {dailyQuote.en}
          </p>
          {dailyQuote.hi && (
            <p className="text-[15px] font-semibold hindi mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {dailyQuote.hi}
            </p>
          )}
          <div
            className="mt-3 pt-2.5 border-t text-xs font-bold tracking-[0.14em] hindi"
            style={{ color: 'var(--gold)', borderColor: 'color-mix(in srgb, var(--gold) 24%, var(--border))' }}
          >
            ज्ञान &nbsp;&bull;&nbsp; साधना &nbsp;&bull;&nbsp; सफलता
          </div>
        </div>
      </section>

      {/* 3. Live IST Clock + Exam Countdown + Unique Coverage Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="card card-interactive p-4 flex flex-col justify-center gap-2.5 rounded-2xl">
          <LiveClock />
          <Link to="/focus" className="btn-ghost py-1.5 text-xs w-full justify-center">
            <Timer className="w-3.5 h-3.5" /> Open Focus Timer (Pomodoro)
          </Link>
        </div>
        <ExamCountdown level={profile.levels} />
        <div className="card card-interactive p-4 flex flex-col justify-between gap-3 rounded-2xl">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>Actual Question Coverage</div>
            <div className="text-2xl font-extrabold mt-1.5 tabular-nums">
              {uniqueAttempted.toLocaleString()} <span className="text-sm font-medium text-muted">/ {totals.mcqs.toLocaleString()}</span>
            </div>
            <p className="text-xs text-muted mt-1">
              Unique MCQs solved (repeated attempts are tracked separately so coverage is never inflated).
            </p>
          </div>
          <div className="pt-2 border-t text-[11px] text-muted" style={{ borderColor: 'var(--border-subtle)' }}>
            <b>Total Attempts:</b> {attempts.length.toLocaleString()} &middot; <b>Accuracy:</b> {accuracy}%
          </div>
        </div>
      </div>

      {/* Live KPI Cards (Zero fabricated stats — starts at 0 for new learners!) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Target Window', value: '24–27 Apr', icon: CalendarDays, sub: '2027 · Advt. 15/2026 (Tentative)' },
          { label: 'Study Hours Logged', value: `${studyHours} h`, icon: Clock, sub: `${profile.dailyHours} h/day adaptive target` },
          { label: 'Unique Qs Solved', value: `${uniqueAttempted}`, icon: Target, sub: `${attempts.length} total attempts · ${accuracy}% acc.` },
          { label: 'PYQs Completed', value: `${pyqDone} / ${totals.pyqs}`, icon: FileQuestion, sub: 'Verified official PYQs' },
          { label: 'Vocab Familiar/Mastered', value: `${vocabMastered}`, icon: Sparkles, sub: `Of ${totals.vocab} entries` },
          { label: 'Mocks Completed', value: `${mocks.length} / ${totals.mocks}`, icon: Timer, sub: mocks.length ? `Avg ${avgMock}/120` : 'No attempts yet' },
          { label: 'Lessons Completed', value: `${completedCount}`, icon: CheckCircle2, sub: totals.lessons > 0 ? `Of ${totals.lessons} curriculum lessons` : 'Curriculum Progress' },
          { label: 'Question Bank Ready', value: `${totals.mcqs.toLocaleString()}`, icon: TrendingUp, sub: 'Unique A–E MCQs' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card p-4">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{k.label}</span>
                <Icon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              </div>
              <div className="text-2xl font-bold mt-1.5">{k.value}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Today's Plan + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold">Today&apos;s Study Plan — Day {todayPlan?.day ?? prepDay}</h2>
              <p className="text-xs text-slate-500">{todayPlan?.phase ?? 'Loading plan...'} ({todayPlan?.plannedHours ?? 8} net hours)</p>
            </div>
            <Link to="/planner" className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1">
              Adaptive Study Planner <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {todayPlan?.tasks.map((t) => {
              const done = completedIds.has(t.id);
              return (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className={`w-4 h-4 shrink-0 ${done ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <div className="min-w-0">
                      <div className={`text-sm font-medium truncate ${done ? 'line-through text-slate-400' : ''}`}>{t.title}</div>
                      <div className="text-[11px] text-slate-500">{t.category} &middot; {t.hours} h</div>
                    </div>
                  </div>
                  <Link to={t.route} className="btn-ghost py-1 px-2.5 text-xs shrink-0">Open</Link>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="text-base font-bold">Quick Start Actions</h2>
          <Link to="/topic-practice" className="block rounded-lg border border-slate-200 dark:border-slate-700 p-3 hover:border-teal-600 transition">
            <div className="text-sm font-semibold">Topic-Wise Practice ({totals.mcqs.toLocaleString()} MCQs)</div>
            <div className="text-xs text-slate-500">Drill by teaching level, subject, topic &amp; chapter</div>
          </Link>
          <Link to="/practice" className="block rounded-lg border border-slate-200 dark:border-slate-700 p-3 hover:border-teal-600 transition">
            <div className="text-sm font-semibold">Practice Zone &amp; Daily Quizzes</div>
            <div className="text-xs text-slate-500">Custom sessions, mistake revision &amp; 90 daily quizzes</div>
          </Link>
          <Link to="/mocks" className="block rounded-lg border border-slate-200 dark:border-slate-700 p-3 hover:border-teal-600 transition">
            <div className="text-sm font-semibold">Take a Full-Length Mock Test</div>
            <div className="text-xs text-slate-500">30 realistic 150-Q exams with Option E</div>
          </Link>
          <Link to="/vocabulary" className="block rounded-lg border border-slate-200 dark:border-slate-700 p-3 hover:border-teal-600 transition">
            <div className="text-sm font-semibold">Vocabulary Flashcards</div>
            <div className="text-xs text-slate-500">Spaced repetition + Hindi meanings</div>
          </Link>
          <Link to="/pyq" className="block rounded-lg border border-slate-200 dark:border-slate-700 p-3 hover:border-teal-600 transition">
            <div className="text-sm font-semibold">Explore {totals.pyqs.toLocaleString()} Official PYQs</div>
            <div className="text-xs text-slate-500">Verified TRE 1.0, 2.0 &amp; 3.0 papers</div>
          </Link>
          <Link to="/pyq-trends" className="block rounded-lg border border-slate-200 dark:border-slate-700 p-3 hover:border-teal-600 transition">
            <div className="text-sm font-semibold">PYQ Research &amp; Exam Trends</div>
            <div className="text-xs text-slate-500">Topic/chapter trends &amp; missing-paper register</div>
          </Link>
        </div>
      </div>
    </div>
  );
};
