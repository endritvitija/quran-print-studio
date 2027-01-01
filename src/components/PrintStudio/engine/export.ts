/* eslint-disable react-func/max-lines-per-function */
/* eslint-disable no-await-in-loop -- Process one batch at a time for cancellation and bounded memory. */
import { clean } from '../manual/model';

import { Mark } from './drawing';
import { Page, Progress } from './paginate';
import { checkDrawing } from './preflight';
import { geometry, Settings } from './settings';

async function chunk(settings: Settings, pages: Mark[][], signal: AbortSignal) {
  const response = await fetch('/api/print-studio/pdf', {
    method: 'POST',
    headers: new Headers([['Content-Type', 'application/json']]),
    body: JSON.stringify({ settings, pages }),
    signal,
  });
  if (!response.ok) throw Error((await response.text()).slice(0, 180));
  return response.arrayBuffer();
}
export default async function exportBook(
  pages: Page[],
  settings: Settings,
  signal: AbortSignal,
  progress: Progress,
  compact: boolean,
) {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const { w, h, bleed } = geometry(settings);
  let i = 0;
  while (i < pages.length) {
    signal.throwIfAborted();
    const style = pages[i].local ?? clean(settings);
    const key = JSON.stringify(style);
    const marks: Mark[][] = [];
    let count = 0;
    while (marks.length < 24 && count < 14000 && i + marks.length < pages.length) {
      const sheet = pages[i + marks.length];
      if (marks.length && JSON.stringify(sheet.local ?? clean(settings)) !== key) break;
      const page = checkDrawing(sheet, settings);
      marks.push(page);
      count += page.length;
    }
    progress(`Rendering ${i + 1}–${i + marks.length} of ${pages.length}`);
    const firstPage = i + 1;
    const result = await chunk(style, marks, signal).catch(async () => {
      signal.throwIfAborted();
      progress(`Retrying from page ${firstPage}…`);
      return chunk(style, marks, signal);
    });
    const source = await PDFDocument.load(result);
    if (source.getPageCount() !== marks.length) {
      throw Error('Unexpected Chromium page break. Export blocked.');
    }
    const copied = await doc.copyPages(source, source.getPageIndices());
    copied.forEach((page) => {
      const delta = page.getHeight() - h;
      if (delta < 0 || delta > 5 || page.getWidth() < w || page.getWidth() > w + 5) {
        throw Error('Unexpected Chromium paper dimensions.');
      }
      page.setMediaBox(0, delta, w, h);
      page.setCropBox(0, delta, w, h);
      page.setTrimBox(bleed, delta + bleed, w - 2 * bleed, h - 2 * bleed);
      page.setBleedBox(0, delta, w, h);
      doc.addPage(page);
    });
    i += marks.length;
  }
  signal.throwIfAborted();
  progress('Generating PDF…');
  const bytes = await doc.save({ useObjectStreams: compact });
  progress('Checking PDF dimensions and fonts…');
  const check = await PDFDocument.load(bytes);
  const { default: audit } = await import('./auditPdf');
  const fonts = audit(check, pages.length, w, h);
  signal.throwIfAborted();
  progress('Preparing download…');
  return { file: new Blob([bytes], { type: 'application/pdf' }), fonts, w, h, count: pages.length };
}
