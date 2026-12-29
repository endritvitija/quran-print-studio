import type { Row } from './compose';
import { printedPage, surahCaption, sectionName } from './labels';
import type { Measure } from './measure';
import { geometry, pt, Settings } from './settings';

// The inner rule runs from (108,123) to (932,1389). Cut twelve units
// inside it so the type has clearance even at the minimum margin.
export const innerWidth = 800;
export const innerHeight = 1242;
export function borderScale(s: Settings, width: number, height: number): number {
  const margin = Math.min(s.inner + s.gutter, s.outer, s.top, s.bottom);
  return Math.min(0.55, pt(margin - 1) / 88, width / innerWidth, height / innerHeight);
}

export interface BorderLabel {
  text: string;
  x: number;
  y: number;
  size: number;
}

export function borderLabels(rows: Row[], s: Settings, n: number, measure: Measure): BorderLabel[] {
  const { width, height } = geometry(s, n);
  const frameHeight = height + pt(s.head + s.foot);
  const scale = borderScale(s, width, frameHeight);
  const labels: BorderLabel[] = [];
  const horizontal = width / innerWidth;
  // SVG label centres are at x = 306, 734 and 520, relative to the cut at 120.
  const add = (text: string, x: number, y: number, room: number, font: number) => {
    const size = Math.min(font * scale, (8.5 * room * horizontal) / measure(text).width);
    labels.push({ text, x: x * horizontal, y: y + size * 0.34, size });
  };
  const top = -50 * scale;
  if (s.running) add(surahCaption(s, rows[0].cells[0].word.c), 186, top, 194, 32);
  if (s.juz) add(sectionName(s, rows), 614, top, 194, 32);
  if (s.headerPage) add(printedPage(s, n), 400, frameHeight + 49 * scale, 70, 31);
  return labels;
}
