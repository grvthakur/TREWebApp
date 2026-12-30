import React from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3, Bookmark, BookOpen, CalendarDays, CheckCircle2, CheckSquare, FileQuestion,
  HelpCircle, Home, Layers, Library, PenTool, Settings, Sparkles, Sun, Timer, User,
} from 'lucide-react';

interface GuideSection {
  title: string;
  badge: string;
  icon: React.FC<{ className?: string }>;
  to: string;
  cta: string;
  summary: string;
  steps: string[];
  tip: string;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    title: '1. Dashboard & Exam Countdown',
    badge: 'Home',
    icon: Home,
    to: '/',
    cta: 'Open Dashboard',
    summary: 'Yeh aapka main home screen hai. Login karte hi yahin se poori padhai control hoti hai.',
    steps: [
      'Upar aapko Daily Inspiration (Maa Saraswati + Hindi/English quote) aur live Exam Countdown dikhega.',
      'Progress Ring me real-time dikhta hai ki aapki preparation kitne % poori hui hai.',
      'Ek click me "Continue Studying", "Start Mock Test", ya "Quick Practice" par ja sakte hain.',
    ],
    tip: 'Roz subah Dashboard se shuru karo — bina bhatke direct aaj ka target mil jayega.',
  },
  {
    title: '2. Study Notes (Grammar, Literature, GS & More)',
    badge: '260 Lessons',
    icon: BookOpen,
    to: '/study/grammar',
    cta: 'Open English Grammar',
    summary: 'Saare 16 subjects ke structured digital textbook notes — bilingual (English + simple Hindi) explanations ke saath.',
    steps: [
      'Upar **Read / Quick Revision** switch se full notes ya fast exam summary dekho.',
      '**Focus Reading** button dabao to sidebars hide ho jayenge aur distraction-free padhai hogi.',
      'Har chapter ke andar **Search**, **Bookmark**, **Highlight / Note**, **Download PDF**, aur **Practise Related MCQs** buttons hain.',
      'Mobile par **Left/Right swipe** karke next/previous chapter par ja sakte ho.',
    ],
    tip: 'Padhai complete hone ke baad niche **Mark Complete** zaroor dabao — progress automatically save ho jayega!',
  },
  {
    title: '3. NCERT & Bihar SCERT Textbook Library',
    badge: '186/186 Chapters',
    icon: Library,
    to: '/textbooks',
    cta: 'Open Textbook Library',
    summary: 'Classes 6–12 ki saari 18 NCERT aur Bihar SCERT English books ke chapter-wise notes ek jagah.',
    steps: [
      'Board (**NCERT** / **Bihar SCERT**) aur Class (**6–12**) select karke apni book filter karo.',
      'Har chapter par 3 simple buttons hain: **Read Notes** (summary + Hindi + vocab + exam traps), **Practise MCQs**, aur **Read Original Chapter** (official portal link).',
    ],
    tip: 'Bihar SCERT Class 12 **Rainbow Part II** ke saare 21 chapters me **50/50 verified MCQs** ready hain!',
  },
  {
    title: '4. Topic-Wise Practice & Question Book Mode',
    badge: '7,182 MCQs',
    icon: Layers,
    to: '/topic-practice',
    cta: 'Start Practice',
    summary: 'Kisi bhi subject, topic ya chapter ke questions instant answer aur explanation ke saath practice karo.',
    steps: [
      'Level (**All / 6–8 / 9–10 / 11–12**), Subject, Topic aur Mode choose karo.',
      '**Instant Answer Mode:** Option click karte hi sahi (Green) ya galat (Red) + full explanation turant dikhega.',
      '**Book Mode:** Saare questions ek continuous page par paper ki tarah solve karo.',
      '**Test Mode:** Answer end me "Finish Practice" ke baad dikhega — bilkul exam jaisa!',
    ],
    tip: 'Galat huye questions automatically **Mistake Notebook** me save ho jaate hain revision ke liye.',
  },
  {
    title: '5. 30 Full-Length Mock Tests (Full Paper & CBT Mode)',
    badge: '30 Mocks',
    icon: Timer,
    to: '/mocks',
    cta: 'Open Mock Tests',
    summary: 'Real BPSC TRE-4 exam pattern par 30 full-length mocks (Classes 6–8, 9–10, 11–12 ke 10–10 papers).',
    steps: [
      'Apni category ka mock choose karo — aap ek hi paper **multiple times** attempt kar sakte ho.',
      '2 modes milenge: **Full Paper Scrolling Mode** (poora paper ek saath) aur **CBT Mode** (exam hall jaisa timer + question palette).',
      'Submit karte hi **Scorecard, Accuracy, Subject-wise Analysis** aur **Attempt History Comparison** milega.',
    ],
    tip: 'Agar net cut ho ya page refresh ho jaye, aapka ongoing mock safely resume ho jata hai!',
  },
  {
    title: '6. Official Previous-Year Questions (PYQs) & Trends',
    badge: '520 PYQs',
    icon: FileQuestion,
    to: '/pyq',
    cta: 'Explore PYQs',
    summary: 'Verified official BPSC TRE 1.0, 2.0 aur 3.0 papers — year-wise aur exam-wise.',
    steps: [
      '**PYQ Explorer** me har official paper ko browse karo, official answer key dekho, ya **Start Timed Exam** dabao.',
      '**PYQ Exam Trends** me dekho ki kis topic se sabse zyada sawal aate hain — smart study ke liye best!',
    ],
    tip: 'Exam se pehle saare PYQs timed mode me zaroor solve kar lena.',
  },
  {
    title: '7. Vocabulary Cards, Comprehension & Current Affairs',
    badge: '955 Words',
    icon: Sparkles,
    to: '/vocabulary',
    cta: 'Open Vocabulary',
    summary: 'Daily revision ke liye ready-made flashcards, unseen passages aur monthly current affairs.',
    steps: [
      '**Vocabulary Cards:** Search bar, alphabet jump aur meanings (Hindi + English) ke saath continuous list.',
      '**Comprehension:** Easy se tough unseen passages aur practice questions.',
      '**Current Affairs:** Bihar aur National updates month-wise padho.',
    ],
    tip: 'Roz sirf 15 minute Vocabulary aur Current Affairs dekhoge to exam me easy marks pakke hain.',
  },
  {
    title: '8. Custom Test Builder, Planner & Analytics',
    badge: 'Smart Prep',
    icon: CalendarDays,
    to: '/planner',
    cta: 'Open Study Planner',
    summary: 'Apne hisaab se daily routine, custom quiz aur weakness report dekho.',
    steps: [
      '**Study Planner:** Apni daily hours set karo — app exam date ke hisaab se dynamic plan banata hai.',
      '**Custom Test Builder:** Sirf *Unattempted*, *Incorrect*, ya *Bookmarked* questions ka custom test banao (10/25/50/100 Qs).',
      '**Progress Analytics & Test History:** Saare mock/test scores ek clean chart aur list me dekho.',
    ],
    tip: 'Sunday ko sirf **Incorrect Only** custom test lagao — sabse fast improvement yahi se hota hai!',
  },
  {
    title: '9. Mistake Notebook, Bookmarks & Personal Notes',
    badge: 'Revision',
    icon: Bookmark,
    to: '/revision',
    cta: 'Open Revision Centre',
    summary: 'Jo cheez bhoolti hai ya galat hoti hai — sab ek jagah saved rehti hai.',
    steps: [
      '**Revision Centre / Mistake Notebook:** Aapke saare galat sawal aur weak topics (<65% accuracy) yahin dikhte hain.',
      '**My Notebook:** Apne khud ke handwritten/typed notes aur saved lesson highlights manage karo.',
      '**PDF Downloads:** Kisi bhi chapter ya practice set ko offline print/revise karne ke liye PDF download karo.',
    ],
    tip: 'Exam ke aakhiri 10 din bas **Quick Revision + Mistake Notebook** repeat karo.',
  },
  {
    title: '10. Profile, Cloud Sync, Themes & Settings',
    badge: 'Account',
    icon: Settings,
    to: '/settings',
    cta: 'Open Settings',
    summary: 'Aapka saara progress aapke login account se secure aur synced rehta hai.',
    steps: [
      'Upar right corner me **Light / Dark / Sepia** theme button se aankhon ke liye comfortable mode chuno.',
      '**Account & Sync:** Phone aur laptop dono par same account se login karo — progress automatically sync hoga.',
      '**Settings & Backup:** Chaho to apne local progress ka backup download kar sakte ho ya local progress reset kar sakte ho.',
    ],
    tip: 'Ctrl+K (laptop par) dabao aur koi bhi lesson, topic ya feature **1 second** me search karo!',
  },
];

const QUICK_FAQS = [
  {
    q: 'Kya bina internet ke padh sakte hain?',
    a: 'Ek baar page load hone ke baad downloaded notes aur local practice offline bhi smoothly kaam karte hain; sync ke liye internet chahiye.',
  },
  {
    q: 'Mera progress save nahi dikh raha — kya karoon?',
    a: 'Check karo ki aap sahi account se login ho, phir top-right menu → **Account & Sync → Sync Now** par click karo.',
  },
  {
    q: 'Classes 6–8, 9–10 aur 11–12 me se kaise filter karein?',
    a: 'Practice, Textbook Library aur Mock Tests har jagah **Level filter** diya gaya hai — apna target level select karte hi sirf relevant content dikhega.',
  },
  {
    q: 'Kya ek hi Mock Test dobara de sakte hain?',
    a: 'Haan! Har mock ko jitni baar chaho attempt kar sakte ho aur **Attempt History** me purane vs. naye score compare kar sakte ho.',
  },
];

export const TutorialPage: React.FC = () => (
  <div className="max-w-5xl mx-auto space-y-6 pb-12">
    {/* Hero */}
    <section
      className="rounded-2xl p-6 sm:p-8 text-white shadow-lg"
      style={{ background: 'linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #0f766e 100%)' }}
    >
      <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold mb-3">
        <HelpCircle className="w-3.5 h-3.5" /> Complete Beginner Guide · Simple Language
      </div>
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
        TRE English Academy Kaise Use Karein?
      </h1>
      <p className="text-sm sm:text-base text-indigo-100 mt-2 max-w-2xl leading-relaxed">
        Pehli baar aaye ho? Bilkul tension mat lo! Is page par poori website ko{' '}
        <strong>ekdum aasan bhasha</strong> me step-by-step samjhaya gaya hai — 2 minute padh lo aur
        apni BPSC TRE-4 English (Classes 6–8, 9–10, 11–12) ki taiyari smart tareeke se shuru karo.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
        {[
          ['7,182', 'Verified MCQs'],
          ['260', 'Study Lessons'],
          ['186/186', 'NCERT & SCERT Ch.'],
          ['30 + 520', 'Mocks + Official PYQs'],
        ].map(([num, lbl]) => (
          <div key={lbl} className="rounded-xl bg-white/12 border border-white/15 px-3.5 py-2.5">
            <div className="text-lg sm:text-xl font-extrabold">{num}</div>
            <div className="text-[11px] text-indigo-100">{lbl}</div>
          </div>
        ))}
      </div>
    </section>

    {/* 3-Step Quick Start */}
    <section className="card p-5 space-y-3">
      <h2 className="text-base font-bold flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pehle Din Kya Karein? (3 Simple Steps)
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
        <div className="rounded-xl border p-4 space-y-1" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">Step 1</div>
          <div className="font-bold">Apna Target Set Karo</div>
          <p className="text-xs text-muted">
            <Link to="/profile" className="underline">My Profile</Link> me apna level (6–8 / 9–10 / 11–12) aur daily study hours save karo.
          </p>
        </div>
        <div className="rounded-xl border p-4 space-y-1" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-bold uppercase text-teal-600 dark:text-teal-400">Step 2</div>
          <div className="font-bold">1 Chapter Padho + Practice</div>
          <p className="text-xs text-muted">
            Notes padhkar usi chapter ke neeche <strong>Practise Related MCQs</strong> dabao aur turant concepts lock karo.
          </p>
        </div>
        <div className="rounded-xl border p-4 space-y-1" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-bold uppercase text-amber-600 dark:text-amber-400">Step 3</div>
          <div className="font-bold">Weekly Mock + Revision</div>
          <p className="text-xs text-muted">
            Hafte me ek Mock Test do aur galat questions ko <strong>Mistake Notebook</strong> se revise karo.
          </p>
        </div>
      </div>
    </section>

    {/* Full Feature Cards */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {GUIDE_SECTIONS.map((sec) => {
        const Icon = sec.icon;
        return (
          <section key={sec.title} className="card p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                  <Icon className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold leading-snug">{sec.title}</h2>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    {sec.badge}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted leading-relaxed">{sec.summary}</p>

            <ul className="space-y-1.5 text-xs leading-relaxed list-disc pl-4">
              {sec.steps.map((s) => (
                <li key={s}>{s.replace(/\*\*/g, '')}</li>
              ))}
            </ul>

            <div
              className="rounded-lg px-3 py-2 text-[11px] leading-relaxed"
              style={{ backgroundColor: 'var(--elevated)', borderLeft: '3px solid #4f46e5' }}
            >
              <strong>Pro Tip:</strong> {sec.tip}
            </div>

            <div className="mt-auto pt-1">
              <Link to={sec.to} className="btn-primary py-1.5 px-3 text-xs">
                {sec.cta} &rarr;
              </Link>
            </div>
          </section>
        );
      })}
    </div>

    {/* Quick Tips Strip */}
    <section className="card p-5 space-y-3">
      <h2 className="text-base font-bold flex items-center gap-2">
        <Sun className="w-4 h-4 text-amber-500" /> Shortcuts &amp; Helpful Features
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="flex items-start gap-2">
          <CheckSquare className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
          <span><b>Ctrl + K:</b> Kisi bhi chapter, word ya page ko instantly search karo.</span>
        </div>
        <div className="flex items-start gap-2">
          <PenTool className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
          <span><b>Highlight &amp; Ink:</b> Study Notes ke andar important lines highlight ya annotate karo.</span>
        </div>
        <div className="flex items-start gap-2">
          <BarChart3 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <span><b>Themes:</b> Top bar se Light, Dark ya warm Sepia mode kabhi bhi switch karo.</span>
        </div>
      </div>
    </section>

    {/* FAQ */}
    <section className="card p-5 space-y-3">
      <h2 className="text-base font-bold flex items-center gap-2">
        <User className="w-4 h-4 text-indigo-600" /> Common Sawal (FAQ)
      </h2>
      <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {QUICK_FAQS.map((f) => (
          <div key={f.q} className="py-3 space-y-1">
            <div className="text-sm font-semibold">{f.q}</div>
            <p className="text-xs text-muted leading-relaxed">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  </div>
);
