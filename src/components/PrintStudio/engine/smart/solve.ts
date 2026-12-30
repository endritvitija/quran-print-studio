import type { Page } from '../paginate';

import { cuts, pageFactory } from './candidates';
import { Metrics, startOf } from './measurements';
import { Quality, quality, variation, zero } from './quality';

export interface Path extends Quality {
  pages: Page[];
  end: number;
}

function compare(a: Path, b: Path): number {
  return (
    a.score - b.score ||
    a.pages.length - b.pages.length ||
    a.splits - b.splits ||
    a.orphans - b.orphans ||
    a.compression - b.compression ||
    b.surahEndings - a.surahEndings
  );
}

export function solve(
  group: Page[],
  m: Metrics,
  count: number,
  make: ReturnType<typeof pageFactory>,
): Path | undefined {
  const orphanStarts = new Set(group.filter((page) => quality(page, m).orphans).map(startOf));
  let states: Path[] = [{ ...zero(), pages: [], end: startOf(group[0]) }];
  for (let step = 1; step <= count; step += 1) {
    const previous = states;
    const next: Path[] = [];
    cuts(group, m, step, count).forEach((end) => {
      const paths: Path[] = [];
      previous.forEach((state) => {
        const page = make(state.end, end, group[0].n + step - 1);
        if (!page) return;
        const q = quality(page, m);
        if (m.s.pagination.preventOrphanRows && q.orphans && !orphanStarts.has(state.end)) return;
        const prev = state.pages[step - 2];
        paths.push({
          pages: [...state.pages, page],
          end,
          score: state.score + q.score + (prev ? variation(prev, page, m) : 0),
          splits: state.splits + q.splits,
          orphans: state.orphans + q.orphans,
          shortSplits: state.shortSplits + q.shortSplits,
          compression: state.compression + q.compression,
          surahEndings: state.surahEndings + q.surahEndings,
        });
      });
      if (paths.length) next.push(paths.sort(compare)[0]);
    });
    states = next;
    if (!states.length) return undefined;
  }
  return states[0];
}
