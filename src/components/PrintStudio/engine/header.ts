import { borderLabels, BorderLabel } from './borderLayout';
import type { Row } from './compose';
import { arabicSurahName, captionLines, surahCaption, sectionName } from './labels';
import { canvasMeasure, Measure } from './measure';
import { compact, geometry, pt, quranBorder, Settings } from './settings';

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
    if (s.arabicTitle) group.push(run(arabicSurahName(c), true));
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
  captions: string[],
  section: string,
  width: number,
  y: number,
  measure: Measure,
  maxSize: number,
  reverse: boolean,
): Header['runs'] {
  const label = (text: string, available: number, right: boolean, line = 0) => {
    const natural = measure(text).width;
    const size = Math.min(maxSize, (8.5 * available) / natural);
    const w = (natural * size) / 8.5;
    return {
      text,
      arabic: false,
      width: w,
      size,
      x: right !== reverse ? width - w / 2 : w / 2,
      y: y + line * 16,
    };
  };
  const right = section ? label(section, width * 0.44, true) : undefined;
  const available = right ? width - right.width - Math.min(12, width * 0.12) : width;
  const runs = captionLines(captions, available, measure).map((text, line) =>
    label(text, available, false, line),
  );
  if (right) runs.push(right);
  return runs;
}

// eslint-disable-next-line react-func/max-lines-per-function -- Keep dependent checks and event handlers in one scope.
export function runningHeader(rows: Row[], s: Settings, n: number, measure: Measure): Header {
  const { width } = geometry(s, n);
  const y = pt(s.head) * 0.44 + 3;
  const ranges = rangesFor(rows);
  const captions = s.running ? Array.from(ranges.keys(), (c) => surahCaption(s, c)) : [];
  const section = s.juz ? sectionName(s, rows) : '';
  const framed = compact(s) && s.frame === quranBorder;
  const runs = framed
    ? []
    : sideLabels(captions, section, width, y, measure, s.headerSize, s.headerReverse);
  const border = framed ? borderLabels(captions, section, s, n, measure) : [];
  const extra = Math.max(0, ...runs.map((r) => r.y - y));
  if (!compact(s) || !(s.surahNumber || s.arabicTitle || s.ayahRange)) {
    return { runs, border, extra };
  }
  // Give optional details their own line if a wide caption occupies the center.
  const inset = Math.max(0, ...runs.map((r) => r.width)) + 8;
  const below = inset > width / 3;
  const offset = below ? extra + 16 : 0;
  const run = (text: string, arabic = false) => ({
    text,
    arabic,
    width: measure(text, arabic).width,
  });
  const lines = pack(ranges, s, below ? width : width - inset * 2, run);
  lines.forEach((line, k) => {
    let x = (width - line.width) / 2;
    line.runs.forEach((r, i) => {
      if (i) x += r.arabic && !line.runs[i - 1].arabic ? 8 : 18;
      runs.push({ ...r, x: x + r.width / 2, y: y + offset + k * 16, size: r.arabic ? 11 : 8.5 });
      x += r.width;
    });
  });
  return { runs, border, extra: Math.max(extra, offset + (lines.length - 1) * 16) };
}
