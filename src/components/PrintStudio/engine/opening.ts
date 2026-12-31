import { compose, Row } from './compose';
import type { Measure } from './measure';
import type { Settings } from './settings';
import type { Word } from './source';

// Each break is the number of words through that row. Widths describe the centered
// outline relative to the widest row, independent of the paper and type size.
const fatiha = {
  ends: [4, 8, 13, 18, 23, 27, 29],
  widths: [0.68, 0.77, 1, 0.93, 0.9, 0.69, 0.42],
};
const baqara = {
  ends: [7, 13, 20, 28, 34, 36],
  widths: [0.85, 0.94, 1, 0.94, 0.69, 0.4],
};

export default function roundedOpening(
  words: Word[],
  s: Settings,
  width: number,
  measure: Measure,
): Row[] | undefined {
  const { ends, widths } = words[0].c === 1 ? fatiha : baqara;
  if (words.length !== ends.at(-1)) return undefined;

  const centered = { ...s, justify: 'Center', wrap: s.lockWrap ? s.wrap : width };
  const rows = ends.flatMap((end, i) =>
    compose(words.slice(ends[i - 1] ?? 0, end), centered, width, measure),
  );
  // Narrow sheets can require a different number of words per line.
  if (rows.length !== ends.length) return undefined;

  const widest = Math.min(width, 1.1 * Math.max(...rows.map((r) => r.used)));
  const adaptive = s.pagination.enabled && s.pagination.adaptiveHorizontalSpacing && !s.lockSpace;
  const maxGap = adaptive ? Math.max(s.maxGap, s.size * 1.65) : s.maxGap;
  return rows.map((row, i) => {
    const spaces = row.cells.length - 1;
    const spare = Math.max(0, widest * widths[i] - row.used);
    const extra = Math.min(maxGap - s.minGap, spare / spaces);
    const cells = row.cells.map((cell, j) => ({
      ...cell,
      x: cell.x + (spaces / 2 - j) * extra,
    }));
    return { ...row, cells, used: row.used + spaces * extra };
  });
}
