import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatISTClock, type ClockFormat } from '../utils/timers';

interface Props {
  compact?: boolean;
  format?: ClockFormat;
  visible?: boolean;
}

/** Isolated live IST clock — ticks every second without rerendering parent layout or pages. */
export const LiveClock: React.FC<Props> = ({ compact = false, format = '12h', visible = true }) => {
  const [snap, setSnap] = useState(() => formatISTClock(new Date(), format));

  useEffect(() => {
    if (!visible) return;
    setSnap(formatISTClock(new Date(), format));
    const t = window.setInterval(() => {
      setSnap(formatISTClock(new Date(), format));
    }, 1000);
    return () => window.clearInterval(t);
  }, [format, visible]);

  if (!visible) return null;

  if (compact) {
    return (
      <div
        className="hidden xl:flex items-center gap-2 rounded-lg px-2.5 py-1 border text-[11px] font-mono tabular-nums shrink-0"
        style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        title={snap.dateLine}
        aria-label={`Live Indian Standard Time: ${snap.dateLine}, ${snap.timeLine}`}
      >
        <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
        <span className="font-semibold">{snap.timeLine}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 text-xs">
      <Clock className="w-4 h-4 text-teal-600 shrink-0" />
      <div>
        <div className="font-semibold">{snap.dateLine}</div>
        <div className="font-mono tabular-nums text-muted">{snap.timeLine}</div>
      </div>
    </div>
  );
};
