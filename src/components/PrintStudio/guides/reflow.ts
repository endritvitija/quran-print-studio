import { compose } from '../engine/compose';
import { headerMeter, runningHeader } from '../engine/header';
import { canvasMeasure } from '../engine/measure';
import { composeOpening, first, Page, paginate, placePage } from '../engine/paginate';
import { geometry, Settings } from '../engine/settings';
import type { Word } from '../engine/source';

// Recompose just the words on this sheet while the full layout is pending.
// No fetches, global balancing, saving, or page-count changes in this pass.
export default function reflow(page: Page, base: Settings, s: Settings): Page {
  if (s === base || page.blank) return page;
  const { width, height } = geometry(s);
  const original = s.mode === 'Original Mushaf';
  const dedicated =
    !original &&
    s.separateOpening &&
    page.n <= 2 &&
    first(page.rows[0]).page === page.n &&
    first(page.rows[0]).v === 1;
  const measure = canvasMeasure(s);
  const meter = headerMeter(s);
  const groups: Word[][] = [];
  page.rows.forEach((row) => {
    const words = row.cells.map((cell) => cell.word);
    const last = groups.at(-1);
    if (last && !original && last[0].c === words[0].c) last.push(...words);
    else groups.push(words);
  });
  if (dedicated) {
    const rows = composeOpening(groups[0], s, measure, meter);
    const sheet = placePage(rows, s, page.n, runningHeader(rows, s, page.n, meter), true);
    if (sheet.used > height) throw Error('Opening page needs more space');
    return sheet;
  }
  const rows = groups.flatMap((words) => compose(words, s, width, measure));
  const local = { ...s, separateOpening: false, start: 'Continue' };
  const fitted = paginate(rows, local, 1, true, meter)[0].rows;
  return placePage(fitted, s, page.n, runningHeader(fitted, s, page.n, meter));
}
