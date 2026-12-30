import React, { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import type { QuoteItem } from '../data/quotes';

interface Props {
  name: string;
  quote: QuoteItem;
  onContinue: () => void;
}

export const WelcomeOverlay: React.FC<Props> = ({ name, quote, onContinue }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ms = prefersReduced ? 1100 : 2200;
    const t = setTimeout(() => {
      setVisible(false);
      onContinue();
    }, ms);
    return () => clearTimeout(t);
  }, [onContinue]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 transition-opacity duration-300"
      style={{ background: 'linear-gradient(145deg, #0f2342 0%, #1b3b6f 58%, #0f766e 100%)', color: '#ffffff' }}
    >
      <div className="max-w-lg w-full text-center space-y-5 animate-[fadeIn_0.5s_ease-out]">
        <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center mx-auto shadow-lg">
          <GraduationCap className="w-9 h-9 text-teal-200" />
        </div>
        <div className="space-y-1.5">
          <div className="text-xs uppercase tracking-widest text-teal-200 font-semibold">TRE English Academy</div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome back, {name}!</h1>
        </div>
        <blockquote className="rounded-xl bg-white/10 border border-white/20 px-5 py-4 space-y-1.5">
          <p className="text-base font-medium text-white leading-relaxed">&ldquo;{quote.en}&rdquo;</p>
          {quote.hi && <p className="text-sm text-teal-100 hindi">{quote.hi}</p>}
        </blockquote>
        <button
          onClick={() => { setVisible(false); onContinue(); }}
          className="inline-flex items-center justify-center rounded-lg bg-white text-navy-900 px-6 py-2 text-sm font-bold hover:bg-teal-50 transition"
        >
          Continue to Dashboard
        </button>
      </div>
    </div>
  );
};
