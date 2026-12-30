import type { Cell } from './compose';
import type { Measure } from './measure';
import { compact, Settings } from './settings';

export function metrics(s: Settings, up: number, down: number, depth: number) {
  if (compact(s)) {
    const band = Math.max(up + down + 0.6, s.size * s.leading, s.markers ? s.size * 1.12 : 0);
    const advance = s.translation * s.line;
    const baseline =
      up + 0.3 + (band - up - down - 0.6) * ({ Top: 0, Middle: 0.5, Bottom: 1 }[s.align] ?? 0.5);
    return {
      baseline,
      advance,
      translationY: band + s.gap + s.translation * 0.85,
      height: band + s.gap + advance * depth,
    };
  }
  const band = Math.max(up + down + 2, s.size * s.leading, s.markers ? s.size * 1.1 + 1 : 0);
  const extra = band - up - down - 2;
  const baseline = 1 + up + extra * ({ Top: 0, Middle: 0.5, Bottom: 1 }[s.align] ?? 0.5);
  const advance = s.translation * Math.max(s.line, 1.22);
  return {
    baseline,
    advance,
    translationY: band + s.gap + s.translation * 0.95,
    height: band + s.gap + advance * depth + 1,
  };
}
// The physical ink can extend beyond a nominal line box, particularly on accented Albanian.
export function fittedMetrics(
  s: Settings,
  cells: Cell[],
  up: number,
  down: number,
  measure: Measure,
) {
  const depth = Math.max(...cells.map((c) => c.lines.length));
  const initial = metrics(s, up, down, depth);

  let ascent = s.translation * 0.8;
  let descent = s.translation * 0.22;
  cells.forEach((c) =>
    c.lines.forEach((line) => {
      const ink = measure(line);
      ascent = Math.max(ascent, ink.up);
      descent = Math.max(descent, ink.down);
    }),
  );
  const advance = Math.max(initial.advance, ascent + descent + 0.25);
  if (!compact(s)) {
    const translationY = Math.max(initial.translationY, initial.baseline + down + s.gap + ascent);
    return {
      ...initial,
      advance,
      translationY,
      height: Math.max(initial.height, translationY + advance * (depth - 1) + descent + 0.3),
    };
  }
  const translationY = initial.translationY - s.translation * 0.85 + ascent;
  return {
    baseline: initial.baseline,
    translationY,
    advance,
    height: translationY + advance * (depth - 1) + descent + 0.3,
  };
}

export function gapPenalty(
  s: Settings,
  slack: number,
  width: number,
  spaces: number,
  final: boolean,
) {
  const gap = s.minGap + (slack * width) / spaces;
  const excess = Math.max(0, gap - s.maxGap);
  return final ? slack * slack * 9 : 0.19 * (gap - s.preferredGap) ** 2 + excess * excess * 0.75;
}

const verseSize = (s: Settings) => Math.min(s.translation, s.size * 0.42);
export function markerWidth(base: number, verse: number, s: Settings, measure: Measure) {
  if (!compact(s) || s.markerStyle !== 'Medallion') return base;
  return Math.max(base, (measure(String(verse)).width * verseSize(s)) / s.translation + 1);
}

// Keep the original marker column and the first Albanian line's ink bounds.
// Only the Latin caption scales down for wider numbers such as (286).
export function verseCaption(verse: number, marker: number, s: Settings, measure: Measure) {
  const text = `(${verse})`;
  const ink = measure(text);
  const scale = Math.min(
    verseSize(s) / s.translation,
    (marker - 1) / ink.width,
    (s.translation * 0.8) / ink.up,
    (s.translation * 0.22) / ink.down,
  );
  return { text, size: s.translation * scale };
}
