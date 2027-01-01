import React from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3, Bookmark, BookOpen, Calculator, CalendarDays, CheckCircle2, CheckSquare,
  ClipboardList, FileQuestion, HelpCircle, Home, Layers, Library, PenTool, Settings,
  Sparkles, Sun, Timer, User,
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
    summary: 'Login karte hi yeh aapka main home screen hai. Yahin se poori taiyari 1 click me control hoti hai.',
    steps: [
      'Upar Daily Inspiration (Maa Saraswati + Hindi/English quote) aur live Exam Countdown (IST) dikhega.',
      'Progress Ring me real-time preparation % dikhta hai — fake data bilkul nahi.',
      'Quick buttons se direct Continue Learning, Mock Test, ya Practice par jao.',
    ],
    tip: 'Roz subah Dashboard se shuru karo — aaj ka exact target turant samne milega.',
  },
  {
    title: '2. Study Planner & Syllabus Explorer',
    badge: 'Dynamic Plan',
    icon: CalendarDays,
    to: '/planner',
    cta: 'Open Study Planner',
    summary: 'Exam date ke hisaab se automatic dynamic planner (D1 se exam day tak — 90 din ki limit khatam!).',
    steps: [
      'Apna daily study hours aur target level (6–8 / 9–10 / 11–12) save karo.',
      'Syllabus Explorer me poora Part-I, Part-II aur Part-III syllabus ek saath bina dropdown tension ke dekho.',
      'Completed tasks check karte jao — progress aapke account me saved rehta hai.',
    ],
    tip: 'Planner aur Countdown dono IST time ke hisaab se automatically update hote hain.',
  },
  {
    title: '3. English Study Notes (Grammar, Literature & More)',
    badge: '266 Lessons',
    icon: BookOpen,
    to: '/study/grammar',
    cta: 'Open English Grammar',
    summary: 'Structured digital textbook notes — English + easy Hindi explanations, tables, formulas aur exam traps ke saath.',
    steps: [
      'English Grammar, Literature, Literary Terms, Criticism & Linguistics, Comprehension aur Qualifying Language sab yahin hain.',
      'Upar Read / Quick Revision switch aur Focus Reading button se distraction-free padhai karo.',
      'Har chapter ke andar Highlight/Note, Bookmark, Download PDF, aur Practise Related MCQs buttons hain.',
      'Mobile par Left/Right swipe karke next/previous chapter par jump karo.',
    ],
    tip: 'Chapter padhne ke baad niche Mark Complete zaroor dabao!',
  },
  {
    title: '4. Unified Textbook Library (NCERT + Bihar SCERT + Refs)',
    badge: '18 Books · 188 Chapters',
    icon: Library,
    to: '/textbooks',
    cta: 'Open Textbook Library',
    summary: 'Ab 3 alag-alag menus ka confusion khatam! Saari textbooks aur references ek hi jagah hain.',
    steps: [
      'Upar tabs se choose karo: NCERT, Bihar SCERT, All Chapters (188 · 18 Books), ya Additional References.',
      'Target TRE Level (6–8 / 9–10 / 11–12) aur School Class (Class 6–12) alag-alag filter kar sakte ho.',
      'Har chapter par 3 direct buttons: Read Notes, Practise MCQs (exact live count!), aur Open textbook portal.',
      'Purane /references aur /study/ncert-scert links bhi automatically kaam karte hain.',
    ],
    tip: 'Bihar SCERT Class 12 Rainbow Part II ke saare 21 chapters me 50/50 verified MCQs ready hain!',
  },
  {
    title: '5. General Studies Hub (Part-II)',
    badge: '1,247 GS MCQs · 10 Lessons',
    icon: ClipboardList,
    to: '/general-studies',
    cta: 'Open GS Hub',
    summary: 'Saare 9 GS subjects alag-alag cards me — bina Math/Reasoning mix huye!',
    steps: [
      'Subjects: History & INM, General Science (Phy/Chem/Bio), Geography, Indian Polity, Bihar Special, Indian Economy, Environment & Ecology, Static GK, aur Current Affairs.',
      'Har card par apna dedicated Notes button aur direct Practice button hai.',
      'Upar se 1 click me 40-Q GS Sectional Test (exact Part-II pattern!) ya Official GS PYQs (159) khol sakte ho.',
    ],
    tip: 'Har GS subject ke dedicated concise revision notes tables aur Hindi summary ke saath ready hain.',
  },
  {
    title: '6. Mathematics & Quantitative Aptitude',
    badge: '657 MCQs · 26 Topics',
    icon: Calculator,
    to: '/mathematics',
    cta: 'Open Mathematics',
    summary: '100% pure Math & Reasoning practice — zero History/Polity/Science mix!',
    steps: [
      'Practice Now button strictly sirf Math & Reasoning questions kholta hai.',
      '26 alag topics: Number System, HCF & LCM, Percentage, Profit & Loss, Discount, SI/CI, Ratio, Average, Time & Work, Pipes, Trains, Boats, Ages, Algebra, Geometry, Mensuration, Statistics, Probability, Number Series, Coding-Decoding, Blood Relations, Direction Sense, Ranking & more.',
      'Har Math lesson (Ch. 1–5) apne exact topic se linked hai, aur questions me step-by-step solutions milte hain.',
    ],
    tip: 'Roz 20 min ek Math topic practice karo — easy sure-shot marks ban jayenge!',
  },
  {
    title: '7. Practice Centre (Topic, Daily, Weekly & Custom)',
    badge: '7,501 Unique MCQs',
    icon: Layers,
    to: '/practice',
    cta: 'Open Practice Centre',
    summary: 'Saari practice ek hi clean menu ke andar — Topic Practice, Daily Quizzes, Weekly Tests aur Custom Test Builder.',
    steps: [
      'Topic-Wise Practice: Book Mode (saare Qs ek page par) ya Single Q Mode choose karo.',
      'Instant Answer Mode me click karte hi Green/Red + explanation; Test Mode me result end me.',
      'Saare 90 Daily Quizzes (Day 1 se Day 90 tak!) aur 12 Weekly Sectional Tests directly unlocked hain.',
      'Custom Test Builder se apni marzi ke subjects, count (10/25/50/100) ya Incorrect/Unattempted test banao.',
    ],
    tip: 'Reading Comprehension questions ke saath poora passage side me PassageCard me dikhta hai!',
  },
  {
    title: '8. 30 Full-Length Mock Tests (CBT & Full Paper)',
    badge: '30 Mocks',
    icon: Timer,
    to: '/mocks',
    cta: 'Open Mock Tests',
    summary: 'Real BPSC TRE exam pattern par 30 full-length mock papers (6–8, 9–10, 11–12 ke 10–10 papers).',
    steps: [
      'CBT Mode (real exam hall palette + countdown timer) ya Full Paper Scrolling Mode chuno.',
      'Option (E) = Not Attempted safe hai; blank ya galat answer par negative marking rules clearly dikhte hain.',
      'Atomic submit system se network/crash me bhi answers safe rehte hain — retry kar sakte ho.',
      'Ek mock multiple times do aur Attempt History me score improvement compare karo.',
    ],
    tip: 'Partial papers jisme Part-I nahi hota, wahan 0/0 FAIL ki jagah accurate N/A dikhta hai.',
  },
  {
    title: '9. Official PYQs (520) & Exam Trends',
    badge: '520 Official PYQs',
    icon: FileQuestion,
    to: '/pyq',
    cta: 'Explore PYQs',
    summary: 'Verified BPSC TRE 1.0, 2.0 aur 3.0 official question papers — genuine Option E answer key ke saath!',
    steps: [
      'PYQ Explorer me paper-wise, cycle-wise aur topic-wise official sawal browse karo ya Timed Exam do.',
      'Historical PYQs me Option E ko genuine answer maana jata hai (no false negative marking!).',
      'PYQ Exam Trends me dekho ki kis topic se sabse zyada sawal aaye hain.',
    ],
    tip: 'Model questions ko kabhi bhi official PYQ ke naam se mix nahi kiya jata.',
  },
  {
    title: '10. Vocabulary, Comprehension, Bihar Special & CA',
    badge: '3,000 Words + CA',
    icon: Sparkles,
    to: '/vocabulary',
    cta: 'Open Vocabulary',
    summary: 'Daily scoring areas — ekdum fast scrolling aur clean bilingual format me.',
    steps: [
      'Vocabulary Cards: Hindi + English meanings, search aur A–Z jump.',
      'Comprehension: 8 full RC passages attached directly beside their questions.',
      'Bihar Special (/study/bihar-ca) aur Monthly Current Affairs (/current-affairs) alag-alag clean sidebar links par hain.',
    ],
    tip: 'Sone se pehle 10–15 min Vocab + Bihar Special revise karna best habit hai.',
  },
  {
    title: '11. Revision Centre (Mistakes, Bookmarks, Notes & Due)',
    badge: 'Uncapped',
    icon: Bookmark,
    to: '/revision',
    cta: 'Open Revision Centre',
    summary: 'Saari galtiyan, saved bookmarks, notes aur scheduled revision ab ek hi page ke 4 tabs me.',
    steps: [
      'Mistake Notebook me ab koi 50-item limit nahi hai — poori history continuously scroll karo!',
      'Retry All Mistakes dabate hi saare galat sawal direct practice me khul jayenge.',
      'Kisi ek sawal par Retry Q ya poore topic par Retry Topic dabao.',
      'Tabs: Mistake Notebook | Bookmarks | Notes | Scheduled Revision.',
    ],
    tip: 'Exam ke aakhiri 10 din bas Revision Centre + Quick Revision repeat karo.',
  },
  {
    title: '12. Profile, Themes, PDFs & Cloud Sync',
    badge: 'Account & Backup',
    icon: Settings,
    to: '/settings',
    cta: 'Open Settings',
    summary: 'Aapka saara progress aapke account UUID se securely isolated aur synced rehta hai.',
    steps: [
      'Top bar se Light / Dark / warm Sepia theme switch karo.',
      'Account & Sync se mobile aur laptop par progress sync karo — error hone par app honestly batata hai.',
      'PDF Downloads (/downloads) se notes aur practice sets offline print/revise karo.',
      'Focus Timer chahiye to direct Dashboard/Study toolbar ya /focus link se khol lo.',
    ],
    tip: 'Ctrl + K (laptop par) dabao aur kisi bhi lesson, word, PYQ ya page ko 1 second me search karo!',
  },
];

const QUICK_FAQS = [
  {
    q: 'Kya bina internet ke padh sakte hain?',
    a: 'Ek baar load hone ke baad downloaded notes aur local practice offline bhi smoothly kaam karte hain; cloud sync ke liye internet chahiye.',
  },
  {
    q: 'Mera progress save nahi dikh raha — kya karoon?',
    a: 'Check karo ki sahi account login hai, phir Account & Sync → Sync Now par click karo.',
  },
  {
    q: 'Classes 6–8, 9–10 aur 11–12 filter kaise karein?',
    a: 'Textbook Library, Practice Centre, PYQs aur Mock Tests har jagah Teaching Level filter hai. School Class (6–12) alag filter hota hai.',
  },
  {
    q: 'Kya ek hi Mock Test multiple times de sakte hain?',
    a: 'Haan! Har mock jitni baar chaho do aur Test History me purane vs. naye score compare karo.',
  },
  {
    q: 'Galat sawal dobara kaise practice karein?',
    a: 'Revision Centre → Mistake Notebook me jao aur Retry All Mistakes ya kisi ek question par Retry Q dabao.',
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
        <HelpCircle className="w-3.5 h-3.5" /> Complete A-to-Z Student Guide · Simple Hinglish
      </div>
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
        TRE English Academy Kaise Use Karein?
      </h1>
      <p className="text-sm sm:text-base text-indigo-100 mt-2 max-w-2xl leading-relaxed">
        Pehli baar aaye ho? Is page par <strong>poori website A to Z</strong> — English, Unified Textbook Library,
        GS Hub, Mathematics, Quizzes, Mocks, PYQs aur Revision Centre — ekdum aasan bhasha me samjhaya gaya hai.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
        {[
          ['7,501', 'Unique Verified MCQs'],
          ['266', 'Study Lessons'],
          ['18 / 188', 'Books / Chapters'],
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
            <Link to="/profile" className="underline">My Profile</Link> me apna TRE level (6–8 / 9–10 / 11–12) aur daily study hours save karo.
          </p>
        </div>
        <div className="rounded-xl border p-4 space-y-1" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-bold uppercase text-teal-600 dark:text-teal-400">Step 2</div>
          <div className="font-bold">Notes Padho + Direct Practice</div>
          <p className="text-xs text-muted">
            English, Textbook Library ya GS Hub me chapter padhkar usi ke <strong>Practise MCQs</strong> dabao.
          </p>
        </div>
        <div className="rounded-xl border p-4 space-y-1" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-bold uppercase text-amber-600 dark:text-amber-400">Step 3</div>
          <div className="font-bold">Mock + Mistake Revision</div>
          <p className="text-xs text-muted">
            Hafte me ek Mock / PYQ do aur galat sawal <strong>Revision Centre → Retry All Mistakes</strong> se pakka karo.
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
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    {sec.badge}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted leading-relaxed">{sec.summary}</p>

            <ul className="space-y-1.5 text-xs leading-relaxed list-disc pl-4">
              {sec.steps.map((s) => (
                <li key={s}>{s}</li>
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
          <span><b>Ctrl + K:</b> Kisi bhi chapter, word, PYQ ya page ko instantly search karo.</span>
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
