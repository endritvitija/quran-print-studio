import { runningHeader } from '../header';
import type { Measure } from '../measure';
import { build, Page } from '../paginate';
import { Settings } from '../settings';
import { maximumPages } from '../smartSettings';
import type { Word } from '../source';
import { validate } from '../validate';

import balanceLines from './lines';
import { endOf, measurements, Metrics } from './measurements';
import { Quality, summarize } from './quality';
import { exceptions, PaginationReport } from './report';
import { sweep, Task } from './search';

export type { PaginationReport } from './report';

export function active(s: Settings): boolean {
  return (
    s.pagination.enabled && s.mode !== 'Original Mushaf' && !(s.mode === 'Fixed lines' && s.strict)
  );
}

type Check = ReturnType<typeof validate>;
function consider(
  pages: Page[],
  best: Page[],
  m: Metrics,
  limit: number,
  after: Quality,
  check: (pages: Page[]) => Check,
) {
  const { s, meter } = m;
  if (pages.length > limit) return undefined;
  const score = summarize(pages, m);
  if (score.score + (pages.length - best.length) * s.pagination.weights.page >= after.score) {
    return undefined;
  }
  const numbered = pages.map((page, i) => {
    if (page.n === i + 1) return page;
    const header = meter && !page.blank ? runningHeader(page.rows, s, i + 1, meter) : page.header;
    return { ...page, n: i + 1, header };
  });
  return { checked: check(numbered), best: numbered, after: score };
}

async function passes(
  baseline: Page[],
  m: Metrics,
  task: Task,
  report: Check,
  check: (pages: Page[]) => Check,
) {
  const before = summarize(baseline, m);
  const limit = maximumPages(baseline.length, m.s.pagination);
  const size = 2 + m.s.pagination.lookaheadPages;
  const flexible = !['Left page', 'Right page'].includes(m.s.start);
  let state = { best: baseline, after: before, checked: report };
  let fallback: string | undefined;
  const pass = async (width: number, offset: number, change = 0, context = m) => {
    try {
      const { best, after } = state;
      const pages = await sweep(best, context, task, width, offset, change, limit - best.length);
      const result = consider(pages, best, m, limit, after, check);
      if (result) state = result;
    } catch (error) {
      task.signal.throwIfAborted();
      fallback = (error as Error).message;
    }
  };
  await pass(2, 0);
  await pass(size, 1);
  await pass(size, 0);
  // Shift the window again around remaining continuations before spending pages.
  if (state.after.splits || state.after.orphans || state.after.shortSplits) {
    await pass(size, 2);
    const wider = { ...m, span: m.s.pagination.maxLookbackRows, retry: true };
    await pass(size, 0, 0, wider);
    await pass(size, 1, 0, wider);
  }
  if (flexible && state.best.length < limit) await pass(size * 2, 0, 1);
  if (flexible) await pass(size, 0, -1);
  return { ...state, limit, before, fallback };
}

async function finish(
  state: Awaited<ReturnType<typeof passes>>,
  m: Metrics,
  task: Task,
  check: (pages: Page[]) => Check,
) {
  try {
    const best = await balanceLines(state.best, m, task);
    if (best !== state.best) {
      return { ...state, best, after: summarize(best, m), checked: check(best) };
    }
    return state;
  } catch (error) {
    task.signal.throwIfAborted();
    return { ...state, fallback: (error as Error).message };
  }
}

async function establish(
  original: Page[],
  check: (pages: Page[]) => Check,
  rebuild: () => Promise<Page[]>,
) {
  let baseline = original;
  let report: Check;
  let repair: string | undefined;
  try {
    report = check(original);
  } catch (error) {
    // Never count an incomplete or overflowing document against the page budget.
    baseline = await rebuild();
    report = check(baseline);
    repair = `Rebuilt ${original.length} pages as ${baseline.length} from the source. ${
      (error as Error).message
    }`;
  }
  return { baseline, report, repair };
}

export async function balance(
  original: Page[],
  words: Word[],
  s: Settings,
  measure: Measure,
  meter: Measure | undefined,
  task: Task,
  previewLimit = Infinity,
) {
  task.signal.throwIfAborted();
  const check = (pages: Page[]) => validate(pages, words, s, measure, true);
  const { baseline, report, repair } = await establish(original, check, () =>
    build(words, s, measure, task.signal, task.progress, Infinity, true, meter),
  );
  task.signal.throwIfAborted();
  task.progress('Measuring ayahs and surahs…');
  const m = measurements(words, baseline, s, measure, meter);
  const result = await passes(baseline, m, task, report, check);
  const final = await finish(result, m, task, check);
  const { best, limit, before, after, fallback, checked } = final;
  task.signal.throwIfAborted();
  const visible = previewLimit < best.length ? best.slice(0, previewLimit) : best;
  const initial = previewLimit < baseline.length ? baseline.slice(0, previewLimit) : baseline;
  const pagination: PaginationReport = {
    baselinePages: initial.length,
    maximumPages: Math.min(limit, previewLimit),
    boundaries: initial.map((page) => (page.blank ? null : endOf(page))),
    before: initial === baseline ? before : summarize(initial, m),
    after: visible === best ? after : summarize(visible, m),
    fallback,
    repair,
    utilization: visible.map((page) => page.used / m.height),
  };
  const visibleReport = visible === best ? checked : validate(visible, words, s, measure, false);
  const warnings = visibleReport.warnings.concat(exceptions(visible, m));
  return { pages: visible, pagination, report: { ...visibleReport, warnings } };
}
