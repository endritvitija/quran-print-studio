/* eslint-disable no-restricted-syntax -- Ordered windows require early exit. */
/* eslint-disable no-await-in-loop -- Process one batch at a time for cancellation and bounded memory. */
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
  pages: Page[];
  exact: boolean;
  settings: Settings;
  selection: Selection;
  pagination?: PaginationReport;
  report: ReturnType<typeof validate>;
}
export function stats(pages: Page[], s: Settings) {
  const { height } = geometry(s);
  let used = 0;
  let words = 0;
  let rows = 0;
  pages.forEach((p) => {
    used += p.used;
    rows += p.rows.length;
    p.rows.forEach((r) => {
      words += r.cells.length;
    });
  });
  return { fill: used / height / pages.length, words, rows };
}
async function layout(words: Word[], s: Settings, job: Job, limit = Infinity, complete = true) {
  const encoded = s.arabic === v2;
  if (encoded) await loadPages(words, job.signal, job.progress);
  const measure = canvasMeasure(s);
  const meter = headerMeter(s);
  const baseline = await build(words, s, measure, job.signal, job.progress, limit, complete, meter);
  const solution =
    complete && !Number.isFinite(limit) && active(s)
      ? await balance(baseline, words, s, measure, meter, job)
      : undefined;
  const pages = solution?.pages ?? baseline;
  const exact =
    complete &&
    pages[pages.length - 1]?.rows.slice(-1)[0]?.cells.slice(-1)[0]?.word.index ===
      words[words.length - 1].index;
  const report =
    solution?.report ?? validate(pages, words, s, measure, complete && !Number.isFinite(limit));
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
  checkSettings(s);
  const key = JSON.stringify([s, selection]);
  const cached = books.get(key);
  if (cached && (cached.exact || cached.pages.length >= limit)) return cached;
  job.progress('Loading fonts…');
  await loadFonts(s);
  // A global page budget and stable preview/export boundaries require the entire selection.
  const requested = active(s) ? Infinity : limit;
  let minimum = Number.isFinite(requested) ? 3000 : Infinity;
  while (!job.signal.aborted) {
    const { words, complete } = await fetchWords(selection, job.signal, job.progress, minimum);
    const result = await layout(words, s, job, complete ? requested : requested + 1, complete);
    if (complete || result.pages.length > limit) {
      const book = { ...result, selection, settings: s };
      if (!complete) {
        book.pages = result.pages.slice(0, limit);
        book.report = validate(book.pages, words, s, canvasMeasure(s), false);
      }
      job.signal.throwIfAborted();
      if (books.size > 3) books.delete(books.keys().next().value as string);
      books.set(key, book);
      return book;
    }
    minimum = words.length + 3000;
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
    const { pages } = await layout(words, s, job);
    count += words.length;
    equivalent += pages.length - 1 + pages[pages.length - 1].used / geometry(s).height;
  }
  return Math.round((total * equivalent) / count);
}
