/* eslint-disable no-restricted-syntax -- Ordered windows require early exit. */
/* eslint-disable no-await-in-loop -- Process one batch at a time for cancellation and bounded memory. */
import { projection } from '../manual/apply';
import { clean, end } from '../manual/model';

import fetchWords from './data';
import { draw } from './drawing';
import { headerMeter } from './header';
import { canvasMeasure, loadFonts } from './measure';
import { build, first, Page, Progress } from './paginate';
import { checkSettings, geometry, Settings } from './settings';
import { active, balance, PaginationReport } from './smart';
import { Selection, total, Word } from './source';
import { loadPages, v2 } from './v2';
import { validate } from './validate';

const books = new Map<string, Book>();
export interface Job {
  signal: AbortSignal;
  progress: Progress;
}
export interface Book {
  automatic?: Book;
  pages: Page[];
  exact: boolean;
  settings: Settings;
  selection: Selection;
  pagination?: PaginationReport;
  report: ReturnType<typeof validate>;
}
export function stats(pages: Page[], s: Settings) {
  let used = 0;
  let words = 0;
  let rows = 0;
  pages.forEach((p) => {
    used += p.used / geometry(p.local ?? s).height;
    rows += p.rows.length;
    p.rows.forEach((r) => {
      words += r.cells.length;
    });
  });
  return { fill: used / pages.length, words, rows };
}
async function layout(words: Word[], s: Settings, job: Job, limit = Infinity, complete = true) {
  const encoded = s.arabic === v2;
  if (encoded) await loadPages(words, job.signal, job.progress);
  const measure = canvasMeasure(s);
  const meter = headerMeter(s);
  // Keep nearby page breaks available to the optimizer, even on the last visible page.
  const context = active(s) ? limit + s.pagination.lookaheadPages : limit;
  const baseline = await build(
    words,
    s,
    measure,
    job.signal,
    job.progress,
    context + 1,
    complete,
    meter,
  );
  // The following page confirms that the last preview page is full.
  if (!complete && baseline.length <= context) return undefined;
  const truncated = baseline.length > context;
  if (truncated) baseline.pop();
  const input = truncated && active(s) ? words.slice(0, stats(baseline, s).words) : words;
  const solution = active(s)
    ? await balance(baseline, input, s, measure, meter, job, limit)
    : undefined;
  const pages = solution?.pages ?? baseline;
  const exact = complete && !truncated && baseline.length <= limit;
  const report = solution?.report ?? validate(pages, words, s, measure, exact);
  pages.forEach((p) => {
    if (!p.blank && p.rows.some((r) => first(r).v === 1)) draw(p, s);
  });
  return { pages, exact, report, pagination: solution?.pagination };
}
export async function calculate(
  s: Settings,
  selection: Selection,
  job: Job,
  limit = Infinity,
): Promise<Book> {
  const settings = clean(s);
  let base = await automatic(settings, selection, job, limit);
  if (!s.manual) return base;
  const tail = end(base.pages.at(-1)!)?.index;
  if (
    !base.exact &&
    tail !== undefined &&
    s.manual.pages.some((p) => p.start <= tail && p.end > tail)
  ) {
    base = await automatic(settings, selection, job, limit + Math.max(4, s.manual.pages.length));
  }
  return projection(base, s, job.signal);
}
async function automatic(
  s: Settings,
  selection: Selection,
  job: Job,
  limit = Infinity,
): Promise<Book> {
  checkSettings(s);
  const key = JSON.stringify([s, selection, limit]);
  const cached = books.get(key);
  if (cached) return cached;
  job.progress('Loading fonts…');
  await loadFonts(s);
  // Start with a small prefix and grow it only for layouts that fit more words.
  let minimum = limit * 160;
  while (!job.signal.aborted) {
    const { words, complete } = await fetchWords(selection, job.signal, job.progress, minimum);
    const result = await layout(words, s, job, limit, complete);
    if (result) {
      const book = { ...result, selection, settings: s };
      job.signal.throwIfAborted();
      if (books.size > 3) books.delete(books.keys().next().value as string);
      books.set(key, book);
      return book;
    }
    minimum = Math.ceil(words.length * 1.5);
  }
  throw Error('Cancelled');
}
const samples = [
  [2020, 2040],
  [2255, 2283],
  [8070, 9006],
  [18040, 18060],
  [27020, 27040],
  [35001, 35025],
  [37001, 37075],
  [58001, 58010],
  [107001, 114006],
];
export async function estimate(s: Settings, job: Job) {
  checkSettings(s);
  if (s.mode === 'Original Mushaf') return 604;
  await loadFonts(s);
  let count = 0;
  let equivalent = 0;
  for (const [from, to] of samples) {
    const { words } = await fetchWords({ from, to }, job.signal, () => undefined);
    const result = await layout(words, s, job);
    if (!result) throw Error('Incomplete layout sample.');
    const { pages } = result;
    count += words.length;
    equivalent += pages.length - 1 + pages[pages.length - 1].used / geometry(s).height;
  }
  return Math.round((total * equivalent) / count);
}
