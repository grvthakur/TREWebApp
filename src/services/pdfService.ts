import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formattedInlineToHtml, stripInlineMarkers } from '../utils/inlineFormat';
import type {
  Lesson,
  MockScoreBreakdown,
  OptionKey,
  Question,
  SyllabusItem,
  VocabItem,
} from '../types';

const NAVY: [number, number, number] = [15, 35, 66];
const TEAL: [number, number, number] = [15, 118, 110];
const LIGHT_BG: [number, number, number] = [241, 245, 249];
const MUTED: [number, number, number] = [100, 116, 139];
const DEVANAGARI_RE = /[\u0900-\u097F]/;

export function hasDevanagari(text: string | undefined | null): boolean {
  return Boolean(text && DEVANAGARI_RE.test(text));
}

export function questionNeedsDevanagariShaping(q: Question): boolean {
  return (
    hasDevanagari(q.stem) ||
    hasDevanagari(q.explanation) ||
    hasDevanagari(q.sourceRef) ||
    Boolean(q.solutionSteps?.some((step) => hasDevanagari(step))) ||
    Object.values(q.options ?? {}).some((opt) => hasDevanagari(opt))
  );
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (items.length === 0) return [];
  const size = Math.max(1, chunkSize);
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function escapeHtml(s: string | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'TRE_Export';
}

function safeLatinText(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u00b7/g, '|')
    .replace(/\u2026/g, '...')
    .trim();
}

/**
 * Renders structured bilingual (English + Hindi Devanagari) HTML using the browser's
 * real HarfBuzz/DirectWrite shaping engine across chunked DOM batches so long lessons
 * and 100–150+ question papers never exceed html2canvas max-canvas-height limits.
 */
async function renderHtmlChunksToPdfDownload(
  title: string,
  subtitle: string,
  bodyChunks: string[],
  fileName: string,
): Promise<void> {
  const chunks = bodyChunks.length > 0 ? bodyChunks : [''];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usableH = pageH - 12; // footer space
  const imgW = pageW;
  let pageIdx = 0;

  for (let chunkIdx = 0; chunkIdx < chunks.length; chunkIdx++) {
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.width = '794px'; // A4 width at 96 dpi
    host.style.background = '#ffffff';
    host.style.color = '#0f172a';
    host.style.fontFamily = '"Inter", "Segoe UI", "Noto Sans Devanagari", "Nirmala UI", "Mangal", sans-serif';
    host.style.lineHeight = '1.55';
    host.style.padding = '0';
    host.style.boxSizing = 'border-box';

    const headerHtml =
      chunkIdx === 0
        ? `
    <div style="background:#0f2342;color:#ffffff;padding:18px 28px;border-bottom:4px solid #0f766e;">
      <div style="font-size:17px;font-weight:700;letter-spacing:0.2px;">TRE English Academy</div>
      <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${escapeHtml(subtitle)}</div>
    </div>
    <div style="padding:20px 28px 24px 28px;">
      <h1 style="font-size:17px;font-weight:700;color:#0f2342;margin:0 0 12px 0;">${escapeHtml(title)}</h1>
      ${chunks[chunkIdx]}
    </div>`
        : `
    <div style="background:#f8fafc;color:#0f2342;padding:10px 28px;border-bottom:2px solid #0f766e;font-size:10.5px;font-weight:700;">
      TRE English Academy — ${escapeHtml(title)} (Part ${chunkIdx + 1} of ${chunks.length})
    </div>
    <div style="padding:16px 28px 24px 28px;">
      ${chunks[chunkIdx]}
    </div>`;

    host.innerHTML = headerHtml;
    document.body.appendChild(host);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const canvas = await html2canvas(host, {
        scale: 1.5,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });

      const canvasW = Math.max(1, canvas.width);
      const canvasH = Math.max(1, canvas.height);
      const slicePxH = Math.max(1, Math.floor((usableH / pageW) * canvasW));

      let offsetY = 0;
      while (offsetY < canvasH) {
        if (pageIdx > 0) doc.addPage();
        const thisSliceH = Math.min(slicePxH, canvasH - offsetY);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvasW;
        sliceCanvas.height = thisSliceH;
        const sctx = sliceCanvas.getContext('2d');
        if (sctx) {
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          sctx.drawImage(canvas, 0, offsetY, canvasW, thisSliceH, 0, 0, canvasW, thisSliceH);
        }
        const imgData = sliceCanvas.toDataURL('image/jpeg', 0.84);
        const imgH = (thisSliceH / canvasW) * imgW;
        doc.addImage(imgData, 'JPEG', 0, 0, imgW, imgH, undefined, 'FAST');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(`TRE English Academy | ${safeLatinText(title).slice(0, 60)}`, 10, pageH - 4.5);
        doc.text(`Page ${pageIdx + 1}`, pageW - 10, pageH - 4.5, { align: 'right' });

        offsetY += thisSliceH;
        pageIdx += 1;
      }
    } finally {
      document.body.removeChild(host);
    }
  }

  doc.save(`${safeFileName(fileName)}.pdf`);
}

async function renderHtmlToPdfDownload(title: string, subtitle: string, bodyHtml: string, fileName: string): Promise<void> {
  await renderHtmlChunksToPdfDownload(title, subtitle, [bodyHtml], fileName);
}

function addHeader(doc: jsPDF, title: string, subtitle: string): number {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, w, 26, 'F');
  doc.setFillColor(...TEAL);
  doc.rect(0, 26, w, 2.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('TRE English Academy', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, 14, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text(title, 14, 38, { maxWidth: w - 28 });
  return 46;
}

function addFooters(doc: jsPDF, footerLabel: string): void {
  const total = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.line(14, h - 13, w - 14, h - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(footerLabel, 14, h - 8);
    doc.text(`Page ${i} of ${total}`, w - 14, h - 8, { align: 'right' });
  }
}

export function buildSyllabusPdf(items: SyllabusItem[], levelLabel: string): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const y = addHeader(
    doc,
    `BPSC TRE-4 English Syllabus - ${levelLabel}`,
    'Official Reference Framework | Classes 6-8, 9-10 & 11-12 | Verified Dec 2026',
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(
    'Note: Where official TRE-4 detailed sub-topic sheets are not yet published, TRE 1.0-3.0 official patterns are marked Provisional.',
    14,
    y,
    { maxWidth: 182 },
  );
  autoTable(doc, {
    startY: y + 8,
    head: [['Subject', 'Topic', 'Levels', 'Priority', 'Status']],
    body: items.map((it) => [
      safeLatinText(it.subject),
      safeLatinText(it.topic),
      it.levels.join(', '),
      safeLatinText(it.priority),
      safeLatinText(it.status),
    ]),
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: LIGHT_BG },
    margin: { left: 14, right: 14, bottom: 18 },
  });
  addFooters(doc, 'TRE English Academy | Official Syllabus Export');
  return doc;
}

export function downloadSyllabusPdf(items: SyllabusItem[], levelLabel: string): void {
  const doc = buildSyllabusPdf(items, levelLabel);
  doc.save(`${safeFileName(`BPSC_TRE4_Syllabus_${levelLabel}`)}.pdf`);
}

export function buildLessonPdf(moduleTitle: string, lesson: Lesson): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  let y = addHeader(
    doc,
    safeLatinText(lesson.title),
    `${safeLatinText(moduleTitle)} | Est. reading time: ~${lesson.readingMinutes} min`,
  );
  const maxW = doc.internal.pageSize.getWidth() - 28;
  const pageH = doc.internal.pageSize.getHeight();
  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 20) { doc.addPage(); y = 18; }
  };
  for (const b of lesson.blocks) {
    if (b.type === 'h2') {
      ensureSpace(12); y += 3;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...NAVY);
      const lines = doc.splitTextToSize(safeLatinText(b.text), maxW);
      doc.text(lines, 14, y); y += lines.length * 5.5 + 1;
      doc.setDrawColor(...TEAL); doc.line(14, y - 1, 14 + maxW, y - 1); y += 3;
    } else if (b.type === 'h3') {
      ensureSpace(10); y += 2;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...TEAL);
      const lines = doc.splitTextToSize(safeLatinText(b.text), maxW);
      doc.text(lines, 14, y); y += lines.length * 5 + 1;
    } else if (b.type === 'list') {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(30, 41, 59);
      for (const item of b.items) {
        const lines = doc.splitTextToSize(`• ${safeLatinText(item)}`, maxW - 4);
        ensureSpace(lines.length * 4.6 + 2); doc.text(lines, 17, y); y += lines.length * 4.6 + 1;
      }
      y += 1.5;
    } else if (b.type === 'table') {
      ensureSpace(22);
      autoTable(doc, {
        startY: y,
        head: [b.headers.map((h) => safeLatinText(h))],
        body: b.rows.map((r) => r.map((c) => safeLatinText(c))),
        headStyles: { fillColor: NAVY, textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8.2, cellPadding: 2.2 },
        alternateRowStyles: { fillColor: LIGHT_BG },
        margin: { left: 14, right: 14, bottom: 18 },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 5;
    } else if (b.type === 'rule') {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...NAVY);
      doc.text(safeLatinText(`${b.number ? b.number + '  ' : ''}${b.title}`), 14, y);
      y += 5;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.3); doc.setTextColor(30, 41, 59);
      const coreLines = doc.splitTextToSize(`Core rule: ${stripInlineMarkers(safeLatinText(b.coreRule))}`, maxW);
      ensureSpace(coreLines.length * 4.5 + 2); doc.text(coreLines, 16, y); y += coreLines.length * 4.5 + 1.5;
      if (b.examples) {
        for (const ex of b.examples) {
          const lbl = ex.label || (ex.tone === 'correct' ? 'Correct' : ex.tone === 'incorrect' ? 'Incorrect' : 'Example');
          const exLines = doc.splitTextToSize(`${lbl}: ${stripInlineMarkers(safeLatinText(ex.text))}`, maxW - 4);
          ensureSpace(exLines.length * 4.4 + 1.5); doc.text(exLines, 18, y); y += exLines.length * 4.4 + 1;
        }
      }
      if (b.why) {
        const wLines = doc.splitTextToSize(`Why it works: ${stripInlineMarkers(safeLatinText(b.why))}`, maxW - 2);
        ensureSpace(wLines.length * 4.4 + 2); doc.text(wLines, 16, y); y += wLines.length * 4.4 + 1.5;
      }
      y += 2;
    } else if (b.type === 'formula') {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...NAVY);
      doc.text(safeLatinText(b.title), 14, y); y += 5;
      const eq = `${b.lhs || ''} ${b.denominator ? `(${b.numerator} / ${b.denominator})` : b.numerator} ${b.suffix || ''}`.trim();
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(30, 41, 59);
      doc.text(safeLatinText(eq), 18, y); y += 5;
      if (b.steps) {
        for (const st of b.steps) {
          const sl = doc.splitTextToSize(`${safeLatinText(st.label)}: ${safeLatinText(st.expr)}`, maxW - 4);
          ensureSpace(sl.length * 4.5 + 1.5); doc.text(sl, 18, y); y += sl.length * 4.5 + 1;
        }
      }
      if (b.finalAnswer) {
        doc.setFont('helvetica', 'bold'); doc.setTextColor(...TEAL);
        doc.text(safeLatinText(`Final Answer: ${b.finalAnswer}`), 18, y); y += 5;
      }
      y += 2;
    } else if (b.type === 'hindi' || b.type === 'p') {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(stripInlineMarkers(safeLatinText(b.text)), maxW);
      ensureSpace(lines.length * 4.6 + 3); doc.text(lines, 14, y); y += lines.length * 4.6 + 2.5;
    }
  }
  if (lesson.externalReferences && lesson.externalReferences.length > 0) {
    ensureSpace(16);
    y += 4;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...NAVY);
    doc.text('Verified External References', 14, y); y += 2;
    doc.setDrawColor(...TEAL); doc.line(14, y, 14 + maxW, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor(30, 41, 59);
    for (const ref of lesson.externalReferences) {
      const line = `${safeLatinText(ref.title)} — ${safeLatinText(ref.publisher)} (${safeLatinText(ref.resourceType)}, ${ref.freeAccess ? 'Free' : 'Paid'}, Verified: ${ref.lastVerified}) | ${ref.url}`;
      const lines = doc.splitTextToSize(`• ${line}`, maxW - 3);
      ensureSpace(lines.length * 4.4 + 2);
      doc.text(lines, 16, y);
      y += lines.length * 4.4 + 1.5;
    }
  }
  addFooters(doc, `TRE English Academy | ${safeLatinText(moduleTitle)}`);
  return doc;
}

function renderLessonBlockHtml(b: Lesson['blocks'][number]): string {
  if (b.type === 'h2') return `<h2 style="font-size:14px;color:#0f2342;border-bottom:2px solid #0f766e;padding-bottom:3px;margin:14px 0 6px 0;">${escapeHtml(b.text)}</h2>`;
  if (b.type === 'h3') return `<h3 style="font-size:12.5px;color:#0f766e;border-left:3px solid #0f766e;padding-left:8px;margin:10px 0 4px 0;">${escapeHtml(b.text)}</h3>`;
  if (b.type === 'rule') {
    const exHtml = (b.examples || []).map((ex) => {
      const bg = ex.tone === 'correct' ? '#ecfdf5' : ex.tone === 'incorrect' ? '#fef2f2' : '#f1f5f9';
      const bd = ex.tone === 'correct' ? '#059669' : ex.tone === 'incorrect' ? '#dc2626' : '#4f46e5';
      const lbl = ex.label || (ex.tone === 'correct' ? 'Correct' : ex.tone === 'incorrect' ? 'Incorrect' : 'Example');
      return `<div style="background:${bg};border-left:3px solid ${bd};padding:4px 8px;margin:3px 0;font-size:10.5px;"><strong>${escapeHtml(lbl)}:</strong> ${formattedInlineToHtml(ex.text)}</div>`;
    }).join('');
    const whyHtml = b.why ? `<div style="font-size:10.5px;margin:4px 0;color:#334155;"><strong>Why it works:</strong> ${formattedInlineToHtml(b.why)}</div>` : '';
    const hiHtml = b.hindi ? `<div style="background:#ecfeff;border-left:3px solid #0891b2;padding:5px 8px;margin:4px 0;font-size:10.5px;color:#155e75;"><strong>हिंदी में समझें:</strong> ${formattedInlineToHtml(b.hindi)}</div>` : '';
    return `<div style="border-top:1px solid #e2e8f0;padding:8px 0;margin:4px 0;page-break-inside:avoid;">
      <div style="font-size:12px;font-weight:700;color:#0f2342;margin-bottom:4px;">${b.number ? `<span style="background:#e0e7ff;color:#3730a3;padding:1px 5px;border-radius:4px;margin-right:6px;">${escapeHtml(b.number)}</span>` : ''}${escapeHtml(b.title)}</div>
      <div style="font-size:10.8px;margin-bottom:4px;"><strong>Core rule:</strong> ${formattedInlineToHtml(b.coreRule)}</div>
      ${exHtml}${whyHtml}${hiHtml}
    </div>`;
  }
  if (b.type === 'formula') {
    const frac = b.denominator
      ? `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 4px;line-height:1.15;"><span style="border-bottom:1.5px solid #3730a3;padding:0 6px 2px 6px;">${escapeHtml(b.numerator)}</span><span style="padding:2px 6px 0 6px;">${escapeHtml(b.denominator)}</span></span>`
      : escapeHtml(b.numerator);
    const stepsHtml = (b.steps || []).map((st) => `<div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;padding:4px 8px;margin:3px 0;font-size:10px;"><strong style="color:#3730a3;">${escapeHtml(st.label)}:</strong> ${escapeHtml(st.expr)}</div>`).join('');
    const ansHtml = b.finalAnswer ? `<div style="background:#ecfdf5;border-left:3px solid #059669;color:#065f46;padding:4px 8px;margin:4px 0;font-size:10.5px;font-weight:700;">Final Answer — ${escapeHtml(b.finalAnswer)}</div>` : '';
    const hiHtml = b.hindi ? `<div style="background:#ecfeff;border-left:3px solid #0891b2;color:#155e75;padding:4px 8px;margin:4px 0;font-size:10px;">${formattedInlineToHtml(b.hindi)}</div>` : '';
    return `<div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin:8px 0;page-break-inside:avoid;">
      <div style="font-size:12px;font-weight:700;color:#0f2342;margin-bottom:6px;">${escapeHtml(b.title)}</div>
      <div style="background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:8px;text-align:center;font-size:12px;font-weight:600;margin-bottom:6px;">${escapeHtml(b.lhs || '')} ${frac} ${escapeHtml(b.suffix || '')}</div>
      ${stepsHtml}${ansHtml}${hiHtml}
    </div>`;
  }
  if (b.type === 'hindi') return `<div style="background:#f0fdfa;border:1px solid #0f766e;border-left:4px solid #0f766e;border-radius:6px;padding:8px 12px;margin:8px 0;font-size:11.5px;color:#115e59;">${formattedInlineToHtml(b.text)}</div>`;
  if (b.type === 'list') return `<ul style="margin:6px 0;padding-left:20px;font-size:11px;">${b.items.map((it) => `<li style="margin:2px 0;">${formattedInlineToHtml(it)}</li>`).join('')}</ul>`;
  if (b.type === 'table') {
    return `<table style="width:100%;border-collapse:collapse;margin:8px 0;font-size:10.5px;">
          <thead><tr style="background:#0f2342;color:#fff;">${b.headers.map((h) => `<th style="text-align:left;padding:6px 8px;border:1px solid #cbd5e1;">${escapeHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>${b.rows.map((r, ri) => `<tr style="background:${ri % 2 ? '#f1f5f9' : '#fff'};">${r.map((c) => `<td style="padding:5px 8px;border:1px solid #cbd5e1;vertical-align:top;">${formattedInlineToHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>`;
  }
  return `<p style="font-size:11px;margin:5px 0;">${formattedInlineToHtml(b.text)}</p>`;
}

/** Splits long Learn–Master–Revise lessons at major h2 section boundaries or block caps to avoid html2canvas height overflow. */
export function buildLessonHtmlChunks(lesson: Lesson, maxBlocksPerChunk = 18): string[] {
  const groups: string[][] = [];
  let current: string[] = [];

  for (const b of lesson.blocks) {
    if (b.type === 'h2' && current.length >= Math.max(6, Math.floor(maxBlocksPerChunk / 2))) {
      groups.push(current);
      current = [];
    }
    current.push(renderLessonBlockHtml(b));
    if (current.length >= maxBlocksPerChunk) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length > 0) groups.push(current);
  if (lesson.externalReferences && lesson.externalReferences.length > 0) {
    const refsHtml = `
      <h2 style="font-size:13.5px;color:#0f2342;border-bottom:2px solid #0f766e;padding-bottom:3px;margin:16px 0 8px 0;">Verified External References</h2>
      <ul style="margin:6px 0;padding-left:20px;font-size:10.5px;">
        ${lesson.externalReferences.map((r) => `<li style="margin:4px 0;"><strong>${escapeHtml(r.title)}</strong> — ${escapeHtml(r.publisher)} (${escapeHtml(r.resourceType)}, ${escapeHtml(r.language)}, ${r.freeAccess ? 'Free Access' : 'Subscription'}, Verified: ${escapeHtml(r.lastVerified)})<br/><span style="color:#4f46e5;">${escapeHtml(r.url)}</span></li>`).join('')}
      </ul>`;
    if (groups.length > 0 && groups[groups.length - 1].length < maxBlocksPerChunk - 2) {
      groups[groups.length - 1].push(refsHtml);
    } else {
      groups.push([refsHtml]);
    }
  }
  return groups.map((g) => g.join(''));
}

export async function downloadLessonRevisionPdf(
  moduleTitle: string,
  lessonTitle: string,
  items: Array<{ title: string; body: string }>,
): Promise<void> {
  const html = items.map((it) => `
    <div style="border-left:3px solid #0f766e;background:#f0fdfa;padding:8px 12px;margin:6px 0;border-radius:0 6px 6px 0;page-break-inside:avoid;">
      <div style="font-size:11px;font-weight:700;color:#115e59;margin-bottom:2px;">${escapeHtml(it.title)}</div>
      <div style="font-size:10.5px;color:#0f172a;">${formattedInlineToHtml(it.body)}</div>
    </div>`).join('');
  await renderHtmlToPdfDownload(
    `${lessonTitle} — Quick Revision Sheet`,
    `${moduleTitle} | Revision-Only Export | ${items.length} key points`,
    html || '<p>No revision items available.</p>',
    `${moduleTitle}_${lessonTitle}_Revision`,
  );
}

export async function downloadLessonPdf(moduleTitle: string, lesson: Lesson): Promise<void> {
  const needsShaping = hasDevanagari(lesson.title) || lesson.blocks.some((b) =>
    (b.type === 'hindi') ||
    ('text' in b && hasDevanagari(b.text)) ||
    (b.type === 'list' && b.items.some(hasDevanagari)) ||
    (b.type === 'table' && (b.headers.some(hasDevanagari) || b.rows.some((r) => r.some(hasDevanagari))))
  );
  if (needsShaping && typeof document !== 'undefined') {
    const chunks = buildLessonHtmlChunks(lesson);
    await renderHtmlChunksToPdfDownload(
      lesson.title,
      `${moduleTitle} | Est. reading time: ~${lesson.readingMinutes} min | Bilingual PDF`,
      chunks,
      `${moduleTitle}_${lesson.title}`,
    );
    return;
  }
  const doc = buildLessonPdf(moduleTitle, lesson);
  doc.save(`${safeFileName(`${moduleTitle}_${lesson.title}`)}.pdf`);
}

export function buildVocabularyPdf(items: VocabItem[], filterLabel: string): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const y = addHeader(doc, `Vocabulary Master Handbook (${items.length} words)`, `Filter: ${filterLabel}`);
  autoTable(doc, {
    startY: y,
    head: [['Word', 'Meaning', 'Synonyms / Antonyms', 'Example']],
    body: items.slice(0, 500).map((v) => [
      safeLatinText(v.word),
      safeLatinText(v.meaning),
      safeLatinText([v.synonyms ? `Syn: ${v.synonyms}` : '', v.antonyms ? `Ant: ${v.antonyms}` : ''].filter(Boolean).join(' | ')),
      safeLatinText(v.example),
    ]),
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: LIGHT_BG },
    margin: { left: 14, right: 14, bottom: 18 },
  });
  addFooters(doc, 'TRE English Academy | Vocabulary Export');
  return doc;
}

export async function downloadVocabularyPdf(items: VocabItem[], filterLabel: string): Promise<void> {
  const subset = items.slice(0, 120);
  const needsShaping = subset.some((v) => hasDevanagari(v.hindi) || hasDevanagari(v.meaning));
  if (needsShaping && typeof document !== 'undefined') {
    const rows = subset.map((v, idx) => `
      <tr style="background:${idx % 2 ? '#f8fafc' : '#ffffff'};">
        <td style="padding:5px 7px;border:1px solid #cbd5e1;font-weight:700;color:#0f2342;">${escapeHtml(v.word)}</td>
        <td style="padding:5px 7px;border:1px solid #cbd5e1;">${escapeHtml(v.meaning)}</td>
        <td style="padding:5px 7px;border:1px solid #cbd5e1;color:#0f766e;">${escapeHtml(v.hindi)}</td>
        <td style="padding:5px 7px;border:1px solid #cbd5e1;font-size:9.5px;">${escapeHtml([v.synonyms ? `Syn: ${v.synonyms}` : '', v.antonyms ? `Ant: ${v.antonyms}` : ''].filter(Boolean).join(' | '))}</td>
      </tr>
    `).join('');
    await renderHtmlToPdfDownload(
      `Vocabulary Master (${subset.length} of ${items.length} words)`,
      `Filter: ${filterLabel} | Bilingual English-Hindi Edition`,
      `<table style="width:100%;border-collapse:collapse;font-size:10px;">
        <thead><tr style="background:#0f2342;color:#ffffff;">
          <th style="text-align:left;padding:6px 7px;border:1px solid #cbd5e1;width:18%;">Word</th>
          <th style="text-align:left;padding:6px 7px;border:1px solid #cbd5e1;width:32%;">English Meaning</th>
          <th style="text-align:left;padding:6px 7px;border:1px solid #cbd5e1;width:24%;">Hindi Meaning</th>
          <th style="text-align:left;padding:6px 7px;border:1px solid #cbd5e1;width:26%;">Synonyms / Antonyms</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`,
      `TRE4_Vocabulary_${filterLabel}`,
    );
    return;
  }
  const doc = buildVocabularyPdf(items, filterLabel);
  doc.save(`${safeFileName(`TRE4_Vocabulary_${filterLabel}`)}.pdf`);
}

function formatQuestionAnswerDetails(q: Question): string {
  const parts: string[] = [];
  if (q.explanation) parts.push(safeLatinText(q.explanation));
  if (q.solutionSteps && q.solutionSteps.length > 0) {
    parts.push(
      `Step-by-Step Solution: ${q.solutionSteps
        .map((step, i) => `${i + 1}. ${safeLatinText(step)}`)
        .join(' ')}`,
    );
  }
  if (q.sourceRef) parts.push(`Source: ${safeLatinText(q.sourceRef)}`);
  return parts.join(' | ');
}

export function buildQuestionsPdf(title: string, questions: Question[], includeAnswers = true): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  let y = addHeader(
    doc,
    safeLatinText(title),
    `${questions.length} Questions | ${includeAnswers ? 'Question Paper + Answer Key & Explanations' : 'Question Paper Only'}`,
  );
  const maxW = doc.internal.pageSize.getWidth() - 28;
  const pageH = doc.internal.pageSize.getHeight();
  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 20) { doc.addPage(); y = 18; }
  };
  questions.forEach((q, idx) => {
    const refTag = q.sourceRef ? ` [${safeLatinText(q.sourceRef)}]` : '';
    const stem = `Q${q.mockNo ?? idx + 1}. ${safeLatinText(q.stem)}${refTag}`;
    const stemLines = doc.splitTextToSize(stem, maxW);
    ensureSpace(stemLines.length * 4.5 + 22);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...NAVY);
    doc.text(stemLines, 14, y); y += stemLines.length * 4.5 + 1;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(30, 41, 59);
    for (const k of ['A', 'B', 'C', 'D', 'E'] as OptionKey[]) {
      const optTxt = q.options[k] || (k === 'E' ? 'Not Attempted' : '');
      if (!optTxt) continue;
      const optLines = doc.splitTextToSize(`(${k}) ${safeLatinText(optTxt)}`, maxW - 6);
      ensureSpace(optLines.length * 4.1 + 1); doc.text(optLines, 18, y); y += optLines.length * 4.1 + 0.5;
    }
    y += 3;
  });
  if (includeAnswers && questions.length > 0) {
    doc.addPage();
    y = addHeader(doc, `${safeLatinText(title)} - Answer Key & Explanations`, 'Verify every response carefully');
    autoTable(doc, {
      startY: y,
      head: [['Q#', 'Ans', 'Explanation, Steps & Reference']],
      body: questions.map((q, idx) => [String(q.mockNo ?? idx + 1), q.answer, formatQuestionAnswerDetails(q)]),
      headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, cellPadding: 2 },
      alternateRowStyles: { fillColor: LIGHT_BG },
      margin: { left: 14, right: 14, bottom: 18 },
    });
  }
  addFooters(doc, 'TRE English Academy | Practice & PYQ Export');
  return doc;
}

export function buildQuestionsHtmlChunks(
  questions: Question[],
  includeAnswers = true,
  batchSize = 25,
): string[] {
  return chunkArray(questions, batchSize).map((batch, batchIdx) => {
    const startIdx = batchIdx * batchSize;
    return batch
      .map((q, localIdx) => {
        const qNum = q.mockNo ?? startIdx + localIdx + 1;
        const stepsHtml =
          includeAnswers && q.solutionSteps && q.solutionSteps.length > 0
            ? `<ol style="margin:4px 0 0 0;padding-left:18px;color:#334155;font-size:9.8px;">${q.solutionSteps
                .map((s) => `<li style="margin:1.5px 0;">${escapeHtml(s)}</li>`)
                .join('')}</ol>`
            : '';
        const sourceBadge = q.sourceRef
          ? `<span style="display:inline-block;background:#e0e7ff;color:#3730a3;font-size:9px;font-weight:600;padding:1px 6px;border-radius:4px;margin-left:6px;">${escapeHtml(q.sourceRef)}</span>`
          : '';
        return `
      <div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;font-size:10.5px;">
        <div style="font-weight:700;color:#0f2342;">Q${qNum}. ${escapeHtml(q.stem)}${sourceBadge}</div>
        <div style="padding-left:14px;margin-top:3px;">
          ${(['A', 'B', 'C', 'D', 'E'] as OptionKey[])
            .map((k) => {
              const txt = q.options[k] || (k === 'E' ? 'Not Attempted' : '');
              return txt ? `<div><b>(${k})</b> ${escapeHtml(txt)}</div>` : '';
            })
            .join('')}
        </div>
        ${
          includeAnswers
            ? `<div style="margin-top:4px;color:#0f766e;font-size:10px;">
                <div><b>Ans: (${escapeHtml(q.answer)})</b> ${escapeHtml(q.explanation)}</div>
                ${stepsHtml}
              </div>`
            : ''
        }
      </div>`;
      })
      .join('');
  });
}

export async function downloadQuestionsPdf(title: string, questions: Question[], includeAnswers = true): Promise<void> {
  const needsShaping = hasDevanagari(title) || questions.some(questionNeedsDevanagariShaping);
  if (needsShaping && typeof document !== 'undefined') {
    const chunks = buildQuestionsHtmlChunks(questions, includeAnswers, 25);
    await renderHtmlChunksToPdfDownload(
      `${title} (${questions.length} Qs)`,
      'Bilingual English-Hindi Question Paper & Answer Key',
      chunks,
      title,
    );
    return;
  }
  const doc = buildQuestionsPdf(title, questions, includeAnswers);
  doc.save(`${safeFileName(title)}.pdf`);
}

export function buildMockResultPdf(
  mockTitle: string,
  level: string,
  score: MockScoreBreakdown,
  questions: Question[],
  responses: Record<number, OptionKey>,
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const y = addHeader(doc, `Mock Result Report - ${safeLatinText(mockTitle)}`, `Level: Classes ${level} | Generated ${new Date().toLocaleString()}`);
  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value']],
    body: [
      ['Merit Score (Part II + III)', `${score.meritScore} / ${score.meritMax}`],
      ['Qualifying Language (Part I)', `${score.qualifyingCorrect} / ${score.qualifyingTotal} (${score.qualifyingPassed ? 'PASS' : 'FAIL'})`],
      ['Accuracy', `${score.accuracyPercent}%`],
      ['Merit Correct / Wrong', `${score.meritCorrect} / ${score.meritIncorrect}`],
      ['Option (E) / Blank (-1/3)', `${score.meritOptionE} / ${score.meritBlank}`],
      ['Total Negative Marks Deducted', `-${score.negativeDeducted}`],
    ],
    headStyles: { fillColor: NAVY, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, cellPadding: 2.5 },
    alternateRowStyles: { fillColor: LIGHT_BG },
    margin: { left: 14, right: 14 },
  });
  const startY2 = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 8;
  autoTable(doc, {
    startY: startY2,
    head: [['Q#', 'Your Ans', 'Correct', 'Status', 'Explanation']],
    body: questions.map((q, i) => {
      const n = q.mockNo ?? i + 1;
      const chosen = responses[n];
      const status = !chosen ? 'Blank' : chosen === 'E' ? 'Opt E' : chosen === q.answer ? 'Correct' : 'Wrong';
      return [String(n), chosen || '-', q.answer, status, formatQuestionAnswerDetails(q)];
    }),
    headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, cellPadding: 1.8 },
    alternateRowStyles: { fillColor: LIGHT_BG },
    margin: { left: 14, right: 14, bottom: 18 },
  });
  addFooters(doc, 'TRE English Academy | Mock Test Result Report');
  return doc;
}

export function buildMockResultHtmlChunks(
  score: MockScoreBreakdown,
  questions: Question[],
  responses: Record<number, OptionKey>,
  batchSize = 25,
): string[] {
  const summaryHtml = `
    <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:14px;">
      <thead><tr style="background:#0f2342;color:#ffffff;">
        <th style="text-align:left;padding:6px 8px;border:1px solid #cbd5e1;">Metric</th>
        <th style="text-align:left;padding:6px 8px;border:1px solid #cbd5e1;">Value</th>
      </tr></thead>
      <tbody>
        <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Merit Score (Part II + III)</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${score.meritScore} / ${score.meritMax}</td></tr>
        <tr style="background:#f8fafc;"><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Qualifying Language (Part I)</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${score.qualifyingCorrect} / ${score.qualifyingTotal} (${score.qualifyingPassed ? 'PASS' : 'FAIL'})</td></tr>
        <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Accuracy</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${score.accuracyPercent}%</td></tr>
        <tr style="background:#f8fafc;"><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Merit Correct / Wrong</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${score.meritCorrect} / ${score.meritIncorrect}</td></tr>
        <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Option (E) / Blank (-1/3)</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${score.meritOptionE} / ${score.meritBlank}</td></tr>
        <tr style="background:#f8fafc;"><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Total Negative Marks Deducted</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">-${score.negativeDeducted}</td></tr>
      </tbody>
    </table>
  `;

  const batches = chunkArray(questions, batchSize);
  if (batches.length === 0) return [summaryHtml];

  return batches.map((batch, batchIdx) => {
    const startIdx = batchIdx * batchSize;
    const rowsHtml = batch
      .map((q, localIdx) => {
        const n = q.mockNo ?? startIdx + localIdx + 1;
        const chosen = responses[n];
        const status = !chosen ? 'Blank' : chosen === 'E' ? 'Opt E' : chosen === q.answer ? 'Correct' : 'Wrong';
        const statusColor = status === 'Correct' ? '#065f46' : status === 'Wrong' ? '#991b1b' : '#475569';
        const stepsHtml =
          q.solutionSteps && q.solutionSteps.length > 0
            ? `<ol style="margin:3px 0 0 0;padding-left:16px;">${q.solutionSteps
                .map((s) => `<li>${escapeHtml(s)}</li>`)
                .join('')}</ol>`
            : '';
        const sourceTag = q.sourceRef ? `<div style="font-size:9px;color:#3730a3;margin-top:2px;">Ref: ${escapeHtml(q.sourceRef)}</div>` : '';
        return `
          <tr style="background:${localIdx % 2 ? '#f8fafc' : '#ffffff'};">
            <td style="padding:5px 6px;border:1px solid #cbd5e1;font-weight:700;vertical-align:top;">${n}</td>
            <td style="padding:5px 6px;border:1px solid #cbd5e1;vertical-align:top;">${escapeHtml(chosen || '-')}</td>
            <td style="padding:5px 6px;border:1px solid #cbd5e1;font-weight:700;vertical-align:top;">${escapeHtml(q.answer)}</td>
            <td style="padding:5px 6px;border:1px solid #cbd5e1;font-weight:700;color:${statusColor};vertical-align:top;">${status}</td>
            <td style="padding:5px 6px;border:1px solid #cbd5e1;vertical-align:top;">
              <div style="font-weight:600;color:#0f2342;margin-bottom:2px;">${escapeHtml(q.stem)}</div>
              <div>${escapeHtml(q.explanation)}</div>
              ${stepsHtml}
              ${sourceTag}
            </td>
          </tr>
        `;
      })
      .join('');

    const tableHtml = `
      <table style="width:100%;border-collapse:collapse;font-size:9.8px;">
        <thead><tr style="background:#0f766e;color:#ffffff;">
          <th style="text-align:left;padding:5px 6px;border:1px solid #cbd5e1;width:6%;">Q#</th>
          <th style="text-align:left;padding:5px 6px;border:1px solid #cbd5e1;width:7%;">Yours</th>
          <th style="text-align:left;padding:5px 6px;border:1px solid #cbd5e1;width:7%;">Key</th>
          <th style="text-align:left;padding:5px 6px;border:1px solid #cbd5e1;width:10%;">Status</th>
          <th style="text-align:left;padding:5px 6px;border:1px solid #cbd5e1;width:70%;">Question, Explanation &amp; Steps</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
    return batchIdx === 0 ? `${summaryHtml}${tableHtml}` : tableHtml;
  });
}

export async function downloadMockResultPdf(
  mockTitle: string,
  level: string,
  score: MockScoreBreakdown,
  questions: Question[],
  responses: Record<number, OptionKey>,
): Promise<void> {
  const needsShaping = hasDevanagari(mockTitle) || questions.some(questionNeedsDevanagariShaping);
  if (needsShaping && typeof document !== 'undefined') {
    const chunks = buildMockResultHtmlChunks(score, questions, responses, 25);
    await renderHtmlChunksToPdfDownload(
      `Mock Result Report — ${mockTitle}`,
      `Level: Classes ${level} | Bilingual Result Report | Generated ${new Date().toLocaleString()}`,
      chunks,
      `Result_${mockTitle}`,
    );
    return;
  }
  const doc = buildMockResultPdf(mockTitle, level, score, questions, responses);
  doc.save(`${safeFileName(`Result_${mockTitle}`)}.pdf`);
}

export function downloadNotebookPdf(bookTitle: string, pageDataUrls: string[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  pageDataUrls.forEach((url, idx) => {
    if (idx > 0) doc.addPage();
    doc.addImage(url, 'PNG', 8, 8, w - 16, h - 22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`${safeLatinText(bookTitle)} - Page ${idx + 1} of ${pageDataUrls.length}`, w / 2, h - 6, { align: 'center' });
  });
  doc.save(`${safeFileName(`Notebook_${bookTitle}`)}.pdf`);
}
