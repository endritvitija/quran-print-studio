import { first, opening, Page, pause, Progress, separateOpening } from '../paginate';

import { pageFactory } from './candidates';
import { Metrics, startOf } from './measurements';
import { summarize, Quality } from './quality';
import { Path, solve } from './solve';

export interface Task {
  signal: AbortSignal;
  progress: Progress;
}

interface Choice {
  pages: Page[];
  gain: number;
  alternative?: Page[];
}

function skipResize(group: Page[], m: Metrics, base: Quality, change: number) {
  const { weights } = m.s.pagination;
  if (
    change > 0 &&
    (base.score + group.length * weights.naturalEnding < weights.page ||
      !(base.orphans || base.splits || base.shortSplits))
  ) {
    return true;
  }
  if (
    change < 0 &&
    group.reduce((sum, page) => sum + page.used, 0) > m.height * (group.length - 1) * 1.2
  ) {
    return true;
  }
  return false;
}

// Every competing path has the same first and last source words. Do not
// exchange a repaired orphan for a new one elsewhere in the window.
function choose(group: Page[], m: Metrics, change: number): Choice {
  const base = summarize(group, m);
  const { weights } = m.s.pagination;
  const same = { pages: group, gain: 0 };
  const clean = !base.splits && !base.orphans && !base.shortSplits;
  if (clean && (m.retry || base.score < 50) && change >= 0) return same;
  if (skipResize(group, m, base, change)) return same;
  const make = pageFactory(m, group);
  const p = m.s.pagination;
  const valid = (plan: Path | undefined): plan is Path =>
    !!plan &&
    (!p.preventOrphanRows || plan.orphans <= base.orphans) &&
    (!p.keepAyahsTogether || plan.splits <= base.splits) &&
    (!p.keepShortSurahsTogether || plan.shortSplits <= base.shortSplits);
  if (!change) {
    const solution = solve(group, m, group.length, make);
    if (valid(solution) && solution.score < base.score - 0.001) {
      return { pages: solution.pages, gain: 0 };
    }
    return same;
  }
  const other = solve(group, m, group.length + change, make);
  if (!valid(other) || other.shortSplits > base.shortSplits) return same;
  if (change < 0) return other.score <= base.score + 80 ? { pages: other.pages, gain: 0 } : same;
  const equal = solve(group, m, group.length, make);
  return compareExtra(group, base, valid(equal) ? equal : undefined, other, weights.page);
}

function compareExtra(
  group: Page[],
  base: Quality,
  equal: Path | undefined,
  other: Path,
  cost: number,
) {
  // Spend only the incremental benefit over the best equal-length path.
  const preferred = equal && equal.score < base.score ? equal : { ...base, pages: group };
  const improved =
    other.splits < preferred.splits ||
    other.orphans < preferred.orphans ||
    other.shortSplits < preferred.shortSplits;
  const difference = preferred.score - other.score - cost;
  const best = { gain: 0, pages: preferred.pages };
  return difference > 0 && improved
    ? { ...best, gain: difference, alternative: other.pages }
    : best;
}

// Sweep from different offsets to revisit seams at the edge of earlier windows.
// Never cross a protected opening, manual surah break or intentional blank.
export async function sweep(
  pages: Page[],
  m: Metrics,
  task: Task,
  size: number,
  offset: number,
  change = 0,
  budget = 0,
): Promise<Page[]> {
  const choices: Choice[] = [];
  let skip = offset;
  const dedicated = separateOpening(m.s, m.at(startOf(pages.find((p) => !p.blank)!)));
  let i = 0;
  let tick = Date.now();
  while (i < pages.length) {
    task.signal.throwIfAborted();
    let end = i + 1;

    if (!pages[i].blank && !(dedicated && i < 2)) {
      const limit = skip || size;
      skip = 0;
      while (
        end < pages.length &&
        end - i < limit &&
        !pages[end].blank &&
        (m.s.start === 'Continue' || !opening(first(pages[end].rows[0])))
      ) {
        end += 1;
      }
    }
    const group = pages.slice(i, end);
    choices.push(group.length > 1 ? choose(group, m, change) : { pages: group, gain: 0 });
    i = end;
    if (Date.now() - tick > 30) {
      task.progress(`Balancing pages · ${i} / ${pages.length}`);
      // eslint-disable-next-line no-await-in-loop -- Yield between bounded search windows for cancellation.
      await pause();
      tick = Date.now();
    }
  }
  return allocate(choices, budget);
}

function allocate(choices: Choice[], budget: number) {
  // Rank benefits across the whole document before spending any of its budget.
  const winners = new Set(
    choices
      .filter((c) => c.gain > 0)
      .sort((a, b) => b.gain - a.gain)
      .slice(0, budget),
  );
  return choices.flatMap((choice) =>
    winners.has(choice) && choice.alternative ? choice.alternative : choice.pages,
  );
}
