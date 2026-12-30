import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { AcademicReference } from '../data/textbookReferences';

interface Props {
  reference: AcademicReference;
}

const CAT_BADGE: Record<AcademicReference['category'], string> = {
  ncert: 'acad-def',
  scert: 'acad-rev',
  literature: 'acad-rule',
  official: 'acad-ok',
};

export const TextbookReferenceCard: React.FC<Props> = ({ reference }) => (
  <div className="card card-interactive p-4 space-y-2.5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${CAT_BADGE[reference.category]}`}>
            {reference.category === 'official' ? 'Official Source' : reference.category}
          </span>
          <span className="text-[11px] font-semibold text-muted">{reference.classLabel} &middot; {reference.editionStatus}</span>
        </div>
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>{reference.title}</span>
        </h3>
      </div>
    </div>

    <div className="text-xs text-secondary space-y-1">
      <div><b>Authority:</b> {reference.authority}{reference.author ? ` · Author: ${reference.author}` : ''}</div>
      <div><b>Key Chapters / Works:</b> {reference.keyChapters}</div>
      <div className="text-muted"><b>How to Access:</b> {reference.readingGuide}</div>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
      <span className="text-[10px] text-muted">{reference.permissionNote} (Verified {reference.verifiedDate})</span>
      <div className="flex flex-wrap gap-2">
        <Link to={reference.lessonRoute} className="btn-ghost py-1 px-2.5 text-xs">Academy Notes</Link>
        {reference.portalUrl && (
          <a
            href={reference.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary py-1 px-2.5 text-xs"
          >
            {reference.portalLabel} <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  </div>
);
