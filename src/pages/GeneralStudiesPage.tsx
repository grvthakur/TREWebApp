import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calculator, ClipboardList, Compass, FileQuestion, Leaf, PlayCircle, Scale, Sparkles, Timer, Landmark, Globe2, FlaskConical, IndianRupee } from 'lucide-react';
import { contentService } from '../services/contentService';
import type { Question } from '../types';

const GS_SUBJECT_META: Array<{
  topic: string;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
  studyRoute: string;
}> = [
  { topic: 'History/INM', label: 'History & INM', desc: 'IVC, Vedic, Buddhism/Jainism, Maurya, Gupta, Medieval, 1857, Gandhian Era & Bihar freedom struggle', icon: Landmark, accent: 'text-amber-600', studyRoute: '/study/general-studies/general-studies-01' },
  { topic: 'General Science', label: 'General Science', desc: 'NCERT Classes 6–10 Physics, Chemistry & Biology core concepts and everyday applications', icon: FlaskConical, accent: 'text-emerald-600', studyRoute: '/study/general-studies/general-studies-03' },
  { topic: 'Geography', label: 'Geography', desc: 'Physical, Indian, World & Bihar Geography — rivers, soils, climate, resources & map basics', icon: Globe2, accent: 'text-sky-600', studyRoute: '/study/general-studies/general-studies-04' },
  { topic: 'Polity', label: 'Indian Polity', desc: 'Preamble, FR/FD/DPSP, Parliament, Judiciary, Constitutional Bodies, PRIs & Amendments', icon: Scale, accent: 'text-indigo-600', studyRoute: '/study/general-studies/general-studies-04' },
  { topic: 'Bihar Special', label: 'Bihar Special', desc: 'Divisions, rivers, GI tags, UNESCO sites, culture, Census 2011 & flagship state schemes', icon: Compass, accent: 'text-orange-600', studyRoute: '/study/bihar-ca/bihar-ca-01' },
  { topic: 'Indian Economy', label: 'Indian Economy', desc: 'GDP, RBI, Monetary/Fiscal policy, GST, Budget, inflation, poverty & welfare schemes', icon: IndianRupee, accent: 'text-teal-600', studyRoute: '/study/general-studies/general-studies-04' },
  { topic: 'Environment and Ecology', label: 'Environment & Ecology', desc: 'Ecosystems, biodiversity, pollution, climate treaties, protected areas & conservation laws', icon: Leaf, accent: 'text-green-600', studyRoute: '/study/general-studies/general-studies-03' },
  { topic: 'Static GK', label: 'Static GK', desc: 'Organizations, awards, classic books, national symbols, important days & Indian firsts', icon: Sparkles, accent: 'text-violet-600', studyRoute: '/study/general-studies/general-studies-01' },
  { topic: 'Current Affairs 2026', label: 'Current Affairs', desc: 'National, Bihar & international developments verified from primary government sources', icon: ClipboardList, accent: 'text-rose-600', studyRoute: '/current-affairs' },
];

export const GeneralStudiesPage: React.FC = () => {
  const [allGs, setAllGs] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    contentService
      .getQuestionSection('general-studies')
      .then((qs) => setAllGs(qs))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const { nonMathQs, mathCount, countsByTopic } = useMemo(() => {
    const map = new Map<string, number>();
    let math = 0;
    const nonMath: Question[] = [];
    for (const q of allGs) {
      const isMath = (q as Question & { mathCategory?: boolean }).mathCategory === true;
      if (isMath) {
        math += 1;
      } else {
        nonMath.push(q);
        const key = q.topic || q.subtopic || 'General';
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return { nonMathQs: nonMath, mathCount: math, countsByTopic: map };
  }, [allGs]);

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-indigo-600" /> General Studies Hub (Part-II)
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Subject-wise NCERT/SCERT study &amp; practice for BPSC TRE Part-II &middot; Mathematics &amp; Reasoning cleanly separated.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/topic-practice?level=all&section=general-studies&size=40&mode=test&autostart=1&returnTo=%2Fgeneral-studies"
            className="btn-primary py-1.5 px-3 text-xs"
          >
            <Timer className="w-3.5 h-3.5" /> 40-Q GS Sectional Test
          </Link>
          <Link to="/pyq?part=Part-II" className="btn-ghost py-1.5 px-3 text-xs">
            <FileQuestion className="w-3.5 h-3.5" /> Official GS PYQs (159)
          </Link>
          <Link to="/mathematics" className="btn-teal py-1.5 px-3 text-xs">
            <Calculator className="w-3.5 h-3.5" /> Math &amp; Reasoning ({loading ? '...' : mathCount})
          </Link>
        </div>
      </div>

      {/* Live Inventory Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="card p-3.5">
          <div className="text-muted">Non-Math GS MCQs</div>
          <div className="text-2xl font-bold mt-1">{loading ? '...' : nonMathQs.length}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-muted">Math &amp; Reasoning MCQs</div>
          <div className="text-2xl font-bold mt-1 text-teal-700 dark:text-teal-400">{loading ? '...' : mathCount}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-muted">GS Subjects Covered</div>
          <div className="text-2xl font-bold mt-1">{GS_SUBJECT_META.length}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-muted">Official Part-II PYQs</div>
          <div className="text-2xl font-bold mt-1 text-indigo-600 dark:text-indigo-400">159</div>
        </div>
      </div>

      {/* Subject-wise Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {GS_SUBJECT_META.map((s) => {
          const Icon = s.icon;
          const cnt = countsByTopic.get(s.topic) ?? 0;
          return (
            <div key={s.topic} className="card card-interactive p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Icon className={`w-4 h-4 shrink-0 ${s.accent}`} />
                    <span>{s.label}</span>
                  </div>
                  <span className="badge-theme text-[11px] font-bold px-2 py-0.5 rounded-full">
                    {loading ? '...' : `${cnt} Qs`}
                  </span>
                </div>
                <p className="text-xs text-muted leading-relaxed">{s.desc}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to={`/topic-practice?level=all&section=general-studies&topic=${encodeURIComponent(s.topic)}&autostart=1&mode=practice&returnTo=%2Fgeneral-studies`}
                  className="btn-primary py-1 px-2.5 text-xs flex-1 justify-center"
                >
                  <PlayCircle className="w-3.5 h-3.5" /> Practice
                </Link>
                <Link to={s.studyRoute} className="btn-ghost py-1 px-2.5 text-xs flex-1 justify-center">
                  <BookOpen className="w-3.5 h-3.5" /> Notes
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
