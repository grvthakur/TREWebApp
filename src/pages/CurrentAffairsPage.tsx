import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, CheckCircle2, ExternalLink, Target } from 'lucide-react';

interface MonthEntry {
  id: string;
  label: string;
  year: number;
  status: 'verified-highlights' | 'upcoming';
  summary: string;
  highlights: { category: string; text: string; source: string; url?: string }[];
}

const MONTHS: MonthEntry[] = [
  {
    id: '2026-12',
    label: 'December 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: 'BPSC TRE 4.0 calendar release, Foreign Secretary appointment & 7th National Water Awards.',
    highlights: [
      { category: 'BPSC / Bihar', text: 'BPSC TRE 4.0 calendar released (29 Dec 2026): Advt. 15/2026, 33,320 posts, exam window 24–27 April 2027 (tentative), expected result by 30 July 2027.', source: 'BPSC Official Calendar', url: 'https://bpsc.bihar.gov.in/wp-content/uploads/2025/06/Calendar-AEDO-TRE_4.pdf' },
      { category: 'Appointment', text: 'Senior diplomat Pavan Kapoor appointed Foreign Secretary of India, succeeding Vikram Misri.', source: 'ACC / MEA' },
      { category: 'Awards', text: '7th National Water Awards announced by Ministry of Jal Shakti.', source: 'Ministry of Jal Shakti' },
    ],
  },
  {
    id: '2026-11',
    label: 'November 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: 'India women clinch 4th Asian Champions Trophy Hockey title; Booker Prize 2026 verified.',
    highlights: [
      { category: 'Literature Award', text: 'Booker Prize 2026: M. John Harrison (UK, age 81 — oldest-ever winner) won for "The End of Everything" (Serpent\'s Tail).', source: 'thebookerprizes.com', url: 'https://thebookerprizes.com' },
      { category: 'Sports', text: 'Women\'s Asian Champions Trophy Hockey 2026: India defeated China 3–1 in Bhopal to win their 4th title.', source: 'Hockey India / FIH' },
    ],
  },
  {
    id: '2026-10',
    label: 'October 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: '2026 Nobel Prize in Literature announced; Bihar Jeevika marks 20th anniversary.',
    highlights: [
      { category: 'Literature Award', text: '2026 Nobel Prize in Literature awarded to Canadian poet, essayist & translator Anne Carson.', source: 'nobelprize.org', url: 'https://www.nobelprize.org' },
      { category: 'Bihar', text: 'Jeevika (Bihar Rural Livelihoods Promotion Society, est. Oct 2006) marked 20 years of rural women empowerment.', source: 'BRLPS Bihar' },
    ],
  },
  {
    id: '2026-07',
    label: 'July 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: 'Key national policing & minority commission appointments.',
    highlights: [
      { category: 'Appointment', text: 'IPS officer Anurag Kumar assumed charge as Commissioner of Police, Delhi.', source: 'MHA' },
      { category: 'Appointment', text: 'Harjit Singh Grewal took office as Chairman, National Commission for Minorities.', source: 'NCM / PIB' },
    ],
  },
  {
    id: '2026-03',
    label: 'March 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: 'ICC Men\'s T20 World Cup 2026 triumph, 60th Jnanpith Award & 35th Saraswati Samman.',
    highlights: [
      { category: 'Sports', text: 'ICC Men\'s T20 World Cup 2026 (8 Mar 2026, Ahmedabad): India beat New Zealand by 96 runs — back-to-back titles & first home win.', source: 'ICC' },
      { category: 'Literature Award', text: '60th Jnanpith Award (for 2025): Tamil poet & lyricist R. Vairamuthu.', source: 'Bharatiya Jnanpith' },
      { category: 'Literature Award', text: '35th Saraswati Samman: Bengali author Ramkumar Mukhopadhyay for "Hara Parbati Katha".', source: 'K. K. Birla Foundation' },
      { category: 'Sports', text: 'Hockey India Annual Awards: Hardik Singh & Navneet Kaur named Players of the Year.', source: 'Hockey India' },
    ],
  },
  {
    id: '2026-02',
    label: 'February 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: 'Union Budget 2026–27, Bihar Budget 2026–27, GDP/CPI base-year shifts & AI Impact Summit.',
    highlights: [
      { category: 'Bihar Budget', text: 'Bihar Budget 2026–27 (3 Feb 2026, FM Bijendra Prasad Yadav): GSDP ₹13.1 lakh cr (15% growth), Expenditure (excl. debt repayment) ₹3,24,925 cr + ₹22,665 cr debt repayment, Fiscal Deficit ₹39,112 cr (3.0% of GSDP), Revenue Surplus ₹1,143 cr (0.1% of GSDP).', source: 'prsindia.org', url: 'https://prsindia.org/budgets/states/bihar-2026-27' },
      { category: 'Union Budget', text: 'Union Budget 2026–27 (1 Feb 2026): Fiscal deficit target 4.3% of GDP; Startup India FoF 2.0 (₹10,000 cr); PM RAHAT cashless trauma care (₹1.5 lakh).', source: 'Union Budget / PIB' },
      { category: 'Economy', text: 'National Accounts (GDP) base year revised to 2022–23; new CPI base year set to 2024.', source: 'MoSPI / PIB' },
      { category: 'International', text: 'AI Impact Summit at Bharat Mandapam adopted New Delhi Declaration (91 countries/bodies).', source: 'PIB / MEA' },
    ],
  },
  {
    id: '2026-01',
    label: 'January 2026',
    year: 2026,
    status: 'verified-highlights',
    summary: 'Padma Awards 2026 & BBC Indian Sportswoman honours cycle.',
    highlights: [
      { category: 'Awards', text: 'Padma Awards 2026: Vijay Amritraj (Padma Bhushan); Rohit Sharma & Harmanpreet Kaur (Padma Shri).', source: 'MHA Padma Awards' },
    ],
  },
  {
    id: '2025-12',
    label: 'December 2025',
    year: 2025,
    status: 'verified-highlights',
    summary: 'Year-end 2025 baseline covering national policies and Bihar scheme continuity.',
    highlights: [
      { category: 'Bihar', text: 'Ongoing rollout of Mukhyamantri Mahila Rojgar Yojana, Jeevika Didi Ki Silai Ghar Yojana, and Prakhand Parivahan Yojana.', source: 'Bihar Govt / BRLPS' },
    ],
  },
  // Ready future slots (zero fabricated events!)
  ...['January 2027', 'February 2027', 'March 2027', 'April 2027'].map((lbl, idx) => ({
    id: `2027-0${idx + 1}`,
    label: lbl,
    year: 2027,
    status: 'upcoming' as const,
    summary: 'Reserved monthly slot prior to the 24–27 April 2027 BPSC TRE 4.0 window. Zero future events are invented.',
    highlights: [],
  })),
];

export const CurrentAffairsPage: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>('2026-12');
  const jumpToMonth = (id: string) => {
    setSelectedId(id);
    const el = document.getElementById(`ca-month-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarDays className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            Monthly Current Affairs Centre
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Continuous vertical reading feed — primary-source verified highlights (Dec 2025 – Dec 2026) &amp; reserved slots through April 2027.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/study/bihar-ca/bihar-ca-03" className="btn-ghost py-1.5 px-3 text-xs">
            <BookOpen className="w-3.5 h-3.5" /> Read 2026 Digest Notes
          </Link>
          <Link to="/topic-practice?section=general-studies&topic=Current%20Affairs%202026" className="btn-primary py-1.5 px-3 text-xs">
            <Target className="w-3.5 h-3.5" /> Practise 50 CA-2026 MCQs
          </Link>
        </div>
      </div>

      {/* Sticky Month Jump Bar */}
      <nav
        aria-label="Jump to month"
        className="sticky top-14 z-20 card px-3 py-2 flex items-center gap-1.5 overflow-x-auto backdrop-blur"
        style={{ backgroundColor: 'var(--header-bg)' }}
      >
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted shrink-0 mr-1">Months:</span>
        {MONTHS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => jumpToMonth(m.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition whitespace-nowrap shrink-0 ${
              selectedId === m.id ? 'shadow-sm' : 'hover:opacity-80'
            }`}
            style={
              selectedId === m.id
                ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)', borderColor: 'var(--accent)' }
                : { backgroundColor: 'var(--surface)', color: 'var(--muted)', borderColor: 'var(--border)' }
            }
          >
            {m.label}
            {m.status === 'upcoming' && ' · Soon'}
          </button>
        ))}
      </nav>

      {/* Continuous Vertical Monthly Feed */}
      <div className="space-y-5">
        {MONTHS.map((m) => (
          <section key={m.id} id={`ca-month-${m.id}`} className="scroll-mt-32 card p-5 space-y-4 rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h2 className="text-lg font-bold">{m.label}</h2>
                <p className="text-xs text-muted mt-0.5">{m.summary}</p>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${
                  m.status === 'verified-highlights'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {m.status === 'verified-highlights' && <CheckCircle2 className="w-3.5 h-3.5" />}
                {m.status === 'verified-highlights' ? 'Verified Primary-Source Highlights' : 'Upcoming Slot'}
              </span>
            </div>

            {m.highlights.length === 0 ? (
              <p className="text-sm text-muted py-2">
                Events for {m.label} will be added strictly after official publication and verification.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {m.highlights.map((h, i) => (
                  <div key={i} className="py-3 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded badge-theme">{h.category}</span>
                      {h.url ? (
                        <a href={h.url} target="_blank" rel="noopener noreferrer" className="text-[11px] inline-flex items-center gap-1 hover:underline" style={{ color: 'var(--accent)' }}>
                          {h.source} <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-muted">Source: {h.source}</span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed">{h.text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      <p className="text-[11px] text-muted">
        Note: Verified highlights above are independently checked against primary sources (NobelPrize.org, TheBookerPrizes.com, PRS India, BPSC official calendar). Full 100-MCQ-per-month expansions continue incrementally without fabricating facts.
      </p>
    </div>
  );
};
