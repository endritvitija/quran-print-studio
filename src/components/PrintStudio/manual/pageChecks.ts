import { canvasMeasure } from '../engine/measure';
import { first, hasBismillah, intro, Page } from '../engine/paginate';
import { checkDrawing } from '../engine/preflight';
import { compact, geometry, Settings } from '../engine/settings';
import { names } from '../engine/source';
import { validate } from '../engine/validate';

import { spaceOf } from './compose';
import { content, end, start, styleFor } from './model';

function spread(values: number[]) {
  return values.length > 1 ? Math.max(...values) - Math.min(...values) : 0;
}

// Count a recurring spacing problem once, and identify boundary problems by Ayah.
// The score also tracks partial improvements within each unresolved category.
// eslint-disable-next-line react-func/max-lines-per-function -- Measure all row-level defects in one pass.
export function pageChecks(page: Page, settings: Settings) {
  const base = styleFor(page, settings);
  const s = { ...base, ...page.spacing };
  const { width, height } = geometry(s, page.n);
  const rows = page.rows.length;
  const utilization = page.used / height;
  const issues = new Map<string, string>();
  let score = 0;
  const report = (key: string, description: string, cost: number) => {
    issues.set(key, description);
    score += cost;
  };
  const result = () => ({ rows, utilization, issues, score });
  if (!rows) return result();
  const meter = canvasMeasure(base);
  try {
    validate([page], content(page), base, meter, true, page.n);
    checkDrawing(page, base);
  } catch (error) {
    report('unsafe', (error as Error).message, 10000);
  }
  if (page.dedicated) return result();

  const head = start(page);
  const tail = end(page)!;
  const split = (w: typeof head) =>
    report(`split-${w.c}-${w.v}`, `Ayah ${w.c}:${w.v} continues across pages.`, 45);
  if (head.p > 1) split(head);
  if (!tail.end) split(tail);
  if (utilization < 0.9 && tail.index !== 77428) {
    report('under', 'Less than 90% of the text area is used.', 4 + (0.9 - utilization) * 125);
  }
  if (utilization > 0.98) report('dense', 'Content fills over 98% of the text area.', 2);
  const spaces: number[] = [];
  const gaps: number[] = [];
  let wraps = 0;
  // eslint-disable-next-line react-func/max-lines-per-function -- Spacing and wrapping use the same measured row.
  page.rows.forEach((row, k) => {
    const w = first(row);
    const last = row.cells.at(-1)!.word;
    if (k && !intro(s, w)) spaces.push(spaceOf(page, k, s));
    if (s.headers && s.bismillah && hasBismillah(w) && s.titleAlign !== s.prayerAlign) {
      report('alignment', 'Surah title and Bismillah have different alignments.', 20);
    }
    const closing = last.end && last.v === names[last.c - 1].versesCount;
    const stranded =
      (k === rows - 1 && w.c !== first(page.rows[k - 1] ?? row).c && !closing) ||
      (k === 0 && closing && page.rows[1] && first(page.rows[1]).c !== w.c && w.v > 1);
    if (row.cells.length === 1 || stranded || rows === 1) {
      report('orphan', 'A word or Surah row stands alone.', 30);
    }
    if (!closing && row.used < width * 0.8) {
      report(
        'sparse',
        'A short row leaves excess horizontal space.',
        10 + 15 * (1 - row.used / width),
      );
    }
    const available =
      width - row.cells.reduce((sum, c) => sum + c.width, 0) - (row.cells.length - 1) * s.minGap;
    row.cells.forEach((cell, i) => {
      const prev = row.cells[i - 1];
      if (prev && !closing) gaps.push(prev.x - cell.x - cell.width);
      if (cell.lines.length > 1) {
        wraps += cell.lines.length - 1;
        const natural = meter(cell.word.sq).width;
        if (
          natural <= s.wrap &&
          natural + cell.marker + (compact(s) ? 0.4 : 2) <= cell.width + available
        ) {
          report('wrap', 'A translation could fit on fewer lines.', 3);
        }
      }
    });
  });
  if (spread(spaces) > 0.5) report('rows', 'Row gaps vary across the page.', 5 + spread(spaces));
  if (spread(gaps) > Math.max(3, settings.minGap)) {
    report('words', 'Word gaps vary across rows.', 3 + spread(gaps) * 0.6);
  }
  score += wraps * 0.35;
  return result();
}
export type Checks = ReturnType<typeof pageChecks>;
