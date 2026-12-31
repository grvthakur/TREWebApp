import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calculator, CheckCircle2, PlayCircle } from 'lucide-react';
import { contentService } from '../services/contentService';
import type { Question } from '../types';

const KEY_FORMULAS = [
  { topic: 'Percentage', formula: 'Change % = ((New − Old) / Old) × 100 | Successive: a + b + (ab/100)' },
  { topic: 'Profit & Loss', formula: 'Profit % = (Profit / CP) × 100 | SP = CP × (100 + P%) / 100' },
  { topic: 'Simple & Compound Interest', formula: 'SI = (P × R × T) / 100 | CI Amount = P(1 + R/100)^T' },
  { topic: 'Time & Work', formula: 'Combined 1-day work = 1/A + 1/B | Total time = (A × B) / (A + B)' },
  { topic: 'Speed, Time & Distance', formula: 'D = S × T | km/h → m/s: × 5/18 | Avg speed (equal dist) = 2xy/(x+y)' },
  { topic: 'Average & Ratio', formula: 'Average = Sum of observations / Count | Fourth prop = (b × c) / a' },
  { topic: 'Mensuration Basics', formula: 'Rect Area = l×b | Circle Area = πr², C = 2πr | Cylinder Vol = πr²h' },
];

function isMathQuestion(q: Question): boolean {
  const s = `${q.subtopic || ''} ${q.topic || ''} ${q.sectionLabel || ''}`.toLowerCase();
  return /math|quant|reason|number|percent|profit|loss|discount|interest|ratio|proportion|average|partner|time|work|pipe|cistern|speed|train|boat|stream|age|algebra|geometry|mensuration|fraction|decimal|simplif|hcf|lcm|equation|series|coding|data interpretation/.test(s);
}

export const MathematicsPage: React.FC = () => {
  const [mathQs, setMathQs] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    contentService
      .getQuestionSection('general-studies')
      .then((all) => {
        setMathQs(all.filter(isMathQuestion));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load Mathematics questions.'))
      .finally(() => setLoading(false));
  }, []);

  const byTopic = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of mathQs) {
      // Group strictly by canonical q.topic so links ALWAYS match TopicPracticePage's topic filter!
      const key = (q.topic || q.subtopic || 'Elementary Math').trim();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count);
  }, [mathQs]);

  const withSteps = mathQs.filter((q) => Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0).length;

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calculator className="w-6 h-6 text-indigo-600" /> Mathematics &amp; Quantitative Aptitude
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Part-II General Studies Foundation &middot; Uses the canonical verified question bank (zero duplicate datasets).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/study/mathematics" className="btn-primary py-1.5 px-3 text-xs">
            <BookOpen className="w-3.5 h-3.5" /> Full Maths Study Notes (10 Ch.)
          </Link>
          <Link to="/study/general-studies" className="btn-ghost py-1.5 px-3 text-xs">
            <BookOpen className="w-3.5 h-3.5" /> GS Notes
          </Link>
          <Link
            to="/topic-practice?level=all&section=general-studies&mathOnly=1&autostart=1&mode=practice&returnTo=%2Fmathematics"
            className="btn-teal py-1.5 px-3 text-xs"
          >
            <PlayCircle className="w-3.5 h-3.5" /> Practice Now
          </Link>
        </div>
      </div>

      {/* Live Inventory Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4">
          <div className="text-xs text-muted font-medium">Verified Math &amp; Reasoning MCQs</div>
          <div className="text-2xl font-bold mt-1">{loading ? '...' : mathQs.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted font-medium">With Step-by-Step Solutions</div>
          <div className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{loading ? '...' : withSteps}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted font-medium">Distinct Topics Covered</div>
          <div className="text-2xl font-bold mt-1">{loading ? '...' : byTopic.length}</div>
        </div>
      </div>

      {error && <div className="acad-box acad-err text-xs font-semibold">{error}</div>}

      {/* Detailed Study Chapters */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold">Detailed Learn–Master–Revise Chapters</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            ['math-01', 'Ch. 1: Number System, HCF & LCM'],
            ['math-02', 'Ch. 2: Percentage, Profit, Loss & Discount'],
            ['math-03', 'Ch. 3: Simple & Compound Interest'],
            ['math-04', 'Ch. 4: Ratio, Proportion, Partnership & Ages'],
            ['math-05', 'Ch. 5: Algebra, Identities & Equations'],
            ['math-06', 'Ch. 6: Average, Mixtures & Data Interp.'],
            ['math-07', 'Ch. 7: Time, Work, Pipes & Cisterns'],
            ['math-08', 'Ch. 8: Speed, Time, Distance, Trains & Boats'],
            ['math-09', 'Ch. 9: Geometry, Mensuration & Probability'],
            ['math-10', 'Ch. 10: Reasoning Essentials'],
          ].map(([id, title]) => (
            <Link
              key={id}
              to={`/study/mathematics/${id}`}
              className="card card-interactive p-3 font-semibold flex items-center justify-between gap-2"
            >
              <span>{title}</span>
              <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* Core Formula Sheet */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold">Essential Quick-Revision Formula Sheet</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {KEY_FORMULAS.map((f) => (
            <div key={f.topic} className="acad-box acad-rule my-0">
              <div className="font-bold uppercase text-[10px] tracking-wider opacity-80 mb-0.5">{f.topic}</div>
              <div className="font-mono font-semibold">{f.formula}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Topic-Wise Direct Practice Cards */}
      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold">Practice by Topic (Instant Feedback Mode)</h2>
        {loading ? (
          <div className="text-xs text-muted py-4">Loading verified Mathematics topics...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {byTopic.map((item) => (
              <div key={item.topic} className="card card-interactive p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{item.topic}</span>
                  </div>
                  <div className="text-[11px] text-muted">{item.count} verified MCQs</div>
                </div>
                <Link
                  to={`/topic-practice?level=all&section=general-studies&topic=${encodeURIComponent(item.topic)}&autostart=1&mode=practice&returnTo=${encodeURIComponent('/mathematics')}`}
                  className="btn-primary py-1 px-2.5 text-xs shrink-0"
                >
                  Practice
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
