import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { StudyLessonPage } from './StudyLessonPage';

export const ComprehensionPage: React.FC = () => {
  const [slug, setSlug] = useState<'comprehension' | 'comprehension-adv'>('comprehension');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Reading Comprehension</h1>
          <p className="text-xs text-muted">Core &amp; Advanced prose and poetry passages with guided questions and explanations.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSlug('comprehension')}
            className={slug === 'comprehension' ? 'btn-primary text-xs' : 'btn-ghost text-xs'}
          >
            Core Passages
          </button>
          <button
            onClick={() => setSlug('comprehension-adv')}
            className={slug === 'comprehension-adv' ? 'btn-primary text-xs' : 'btn-ghost text-xs'}
          >
            Advanced Passages
          </button>
          <Link to="/practice" className="btn-teal text-xs">Practice RC MCQs</Link>
        </div>
      </div>
      <StudyLessonPage defaultModuleSlug={slug} />
    </div>
  );
};
