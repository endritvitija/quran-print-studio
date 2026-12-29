import { borderLabels, BorderLabel } from './borderLayout';
import type { Row } from './compose';
import { surahCaption, sectionName } from './labels';
import { canvasMeasure, Measure } from './measure';
import { compact, geometry, pt, quranBorder, Settings } from './settings';

import chapters from '@/data/chapters/ar.json';

const names = Object.values(chapters);
const span = (a: number, b: number) => (a === b ? String(a) : `${a}–${b}`);
export const headerMeter = (s: Settings) =>
  canvasMeasure({ ...s, arabic: 'Naskh', size: 11, translation: 8.5, weight: 600 });
interface Run {
  text: string;
  arabic: boolean;
  width: number;
}
export interface Header {
  runs: (Run & { x: number; y: number; size: number })[];
  border: BorderLabel[];
  extra: number;
}
function pack(
  ranges: Map<number, number[]>,
  s: Settings,
  available: number,
  run: (text: string, arabic?: boolean) => Run,
) {
  const lines: { runs: Run[]; width: number }[] = [];
  ranges.forEach(([from, to], c) => {
    const latin = [s.surahNumber ? c : '', s.ayahRange ? span(from, to) : '']
      .filter(Boolean)
      .join('  ·  ');
    const group: Run[] = [];
    if (latin) group.push(run(latin));
    if (s.arabicTitle) group.push(run(names[c - 1].transliteratedName, true));
    if (!group.length) return;
    const size = group.reduce((sum, r) => sum + r.width, 0) + (group.length - 1) * 8;
    if (size > available) throw Error('Widen the page or hide some running header fields.');
    let line = lines[lines.length - 1];
    if (!line || line.width + 18 + size > available) {
      line = { runs: [], width: 0 };
      lines.push(line);
    }
    if (line.width) line.width += 18;
    line.width += size;
    line.runs.push(...group);
  });
  return lines;
}
function rangesFor(rows: Row[]) {
  const ranges = new Map<number, number[]>();
  rows.forEach(({ cells }) => {
    const { c, v } = cells[0].word;
    ranges.set(c, [ranges.get(c)?.[0] ?? v, cells[cells.length - 1].word.v]);
  });
  return ranges;
}
// Binding changes the margins, while the two labels stay on their physical sides.
function sideLabels(
  rows: Row[],
  s: Settings,
  width: number,
  y: number,
  measure: Measure,
): Header['runs'] {
  const runs: Header['runs'] = [];
  const add = (text: string, right: boolean) => {
    const natural = measure(text).width;
    const size = Math.min(10, (8.5 * width * 0.44) / natural);
    const w = (natural * size) / 8.5;
    runs.push({ text, arabic: false, width: w, size, x: right ? width - w / 2 : w / 2, y });
  };
  if (s.running) add(surahCaption(s, rows[0].cells[0].word.c), false);
  if (s.juz) add(sectionName(s, rows), true);
  return runs;
}

export function runningHeader(rows: Row[], s: Settings, n: number, measure: Measure): Header {
  const { width } = geometry(s, n);
  const y = pt(s.head) * 0.44 + 3;
  const framed = compact(s) && s.frame === quranBorder;
  const runs = framed ? [] : sideLabels(rows, s, width, y, measure);
  const border = framed ? borderLabels(rows, s, n, measure) : [];
  if (!compact(s) || !(s.surahNumber || s.arabicTitle || s.ayahRange)) {
    return { runs, border, extra: 0 };
  }
  const inset = Math.max(0, ...runs.map((r) => r.width)) + 8;
  const run = (text: string, arabic = false) => ({
    text,
    arabic,
    width: measure(text, arabic).width,
  });
  const lines = pack(rangesFor(rows), s, width - inset * 2, run);
  lines.forEach((line, k) => {
    let x = (width - line.width) / 2;
    line.runs.forEach((r, i) => {
      if (i) x += r.arabic && !line.runs[i - 1].arabic ? 8 : 18;
      runs.push({ ...r, x: x + r.width / 2, y: y + k * 16, size: r.arabic ? 11 : 8.5 });
      x += r.width;
    });
  });
  return { runs, border, extra: Math.max(0, lines.length - 1) * 16 };
}
