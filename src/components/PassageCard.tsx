import React from 'react';
import { BookOpen } from 'lucide-react';
import { renderFormattedInline } from '../utils/inlineFormat';

interface PassageCardProps {
  title?: string;
  passage?: string;
  compact?: boolean;
}

/**
 * Renders the authorized reading-comprehension passage directly alongside its question
 * across Book Mode, Single Q Practice, Full Paper Exam Mode, CBT Mode, and Review.
 * Zero answer hints or solution reveals are ever rendered here.
 */
export const PassageCard: React.FC<PassageCardProps> = ({ title, passage, compact = false }) => {
  if (!passage || !passage.trim()) return null;
  const paragraphs = passage.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <div
      className={`rounded-xl border text-left ${compact ? 'p-3 mb-2.5 text-xs' : 'p-4 mb-3 text-sm'}`}
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--elevated)',
        borderLeft: '4px solid #0f766e',
      }}
      role="region"
      aria-label={title ? `Passage: ${title}` : 'Reading Passage'}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 mb-2">
        <BookOpen className="w-3.5 h-3.5 shrink-0" />
        <span>{title ? `Reading Passage — ${title}` : 'Reading Passage'}</span>
      </div>
      <div className="space-y-2 leading-relaxed max-h-60 overflow-y-auto pr-1">
        {paragraphs.map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {renderFormattedInline(para)}
          </p>
        ))}
      </div>
    </div>
  );
};
