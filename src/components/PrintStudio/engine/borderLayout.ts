import { captionLines, printedPage } from './labels';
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

export function borderLabels(
  captions: string[],
  section: string,
  s: Settings,
  n: number,
  measure: Measure,
): BorderLabel[] {
  const { width, frameHeight } = geometry(s, n);
  const scale = borderScale(s, width, frameHeight);
  const labels: BorderLabel[] = [];
  const horizontal = width / innerWidth;
  // SVG label centres are at x = 306, 734 and 520, relative to the cut at 120.
  const add = (text: string, x: number, y: number, room: number, font: number) => {
    const size = Math.min(font * scale, (8.5 * room * horizontal) / measure(text).width);
    labels.push({ text, x: x * horizontal, y: y + size * 0.34, size });
  };
  const top = -50 * scale;
  // Fit the list inside the fixed cartouche without moving the artwork.
  const lines = captionLines(captions, (194 * horizontal * 8.5) / (24 * scale), measure);
  const step = 54 / Math.max(1, lines.length);
  lines.forEach((text, i) => {
    const center = top + (i - (lines.length - 1) / 2) * step * scale;
    add(text, 186, center, 194, Math.min(32, step * 0.85));
  });
  if (section) add(section, 614, top, 194, 32);
  if (s.headerPage) add(printedPage(s, n), 400, frameHeight + 49 * scale, 70, 31);
  return labels;
}
