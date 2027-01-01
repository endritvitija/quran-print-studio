import type { Book } from '../engine/book';
import { Page } from '../engine/paginate';
import { geometry } from '../engine/settings';

import { draft, move, transfer, touch } from './actions';
import { withManual } from './apply';
import { content, mm, start, styleFor } from './model';

function remaining(book: Book, p: Page) {
  return geometry(styleFor(p, book.settings)).height - p.used;
}
// Every quantity shown in the inspector comes from a validated candidate.
// A successful probe is a lower bound, never a promise about a later breakpoint.
// eslint-disable-next-line react-func/max-lines-per-function -- Measure the same paired pages for each candidate.
export default function capacity(book: Book, page: Page, unit: string) {
  const free = remaining(book, page);
  const next = book.pages[page.n];
  if (!next || next.blank) {
    return {
      free: mm(free),
      words: 0,
      gain: 0,
      problem: 'Generate the next page to measure a pull.',
    };
  }
  const tighter = draft(book);
  let gain = 0;
  try {
    const patch = touch(tighter, page);
    patch.style.space = 1;
    const reduced = withManual(book, tighter).pages[page.n - 1];
    gain = Math.max(0, remaining(book, reduced) - free);
  } catch {
    gain = 0;
  }
  let words = 0;
  let max = content(next).length - 1;
  while (words < max) {
    const count = Math.ceil((words + max) / 2);
    try {
      const trial = draft(book);
      transfer(trial, page, next, start(next).index + count);
      withManual(book, trial);
      words = count;
    } catch {
      max = count - 1;
    }
  }
  try {
    const trial = draft(book);
    move(trial, book, page, 1, true, unit);
    const proposed = withManual(book, trial);
    const needed = free - remaining(proposed, proposed.pages[page.n - 1]);
    return { free: mm(free), words, gain: mm(gain), needed: mm(Math.max(0, needed)), proposed };
  } catch (err) {
    return { free: mm(free), words, gain: mm(gain), problem: (err as Error).message };
  }
}
