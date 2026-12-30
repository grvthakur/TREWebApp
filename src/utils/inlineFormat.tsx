import React from 'react';

/**
 * Safe, zero-HTML-injection inline formatter for digital textbook prose.
 * Supports **strong emphasis** and *italic emphasis* (e.g., literary work titles or changed words).
 * Never globally highlights capitalized words or prints raw Markdown asterisks.
 */
export function renderFormattedInline(raw: string): React.ReactNode {
  if (!raw) return null;
  const nodes: React.ReactNode[] = [];
  // Match **bold** first, then *italic* (avoiding literal unmatched single asterisks)
  const tokenRe = /(\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(raw.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-slate-900 dark:text-white">
          {tok.slice(2, -2)}
        </strong>,
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {tok.slice(1, -1)}
        </em>,
      );
    }
    lastIndex = match.index + tok.length;
  }

  if (lastIndex < raw.length) {
    nodes.push(raw.slice(lastIndex));
  }
  return nodes.length === 1 ? nodes[0] : nodes;
}

/** Strips ** and * emphasis markers cleanly for plain-text exports or search indexing. */
export function stripInlineMarkers(raw: string): string {
  return String(raw ?? '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1');
}

/** Converts **bold** and *italic* safely to HTML after escaping user/JSON text. */
export function formattedInlineToHtml(raw: string): string {
  const escaped = String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
}
