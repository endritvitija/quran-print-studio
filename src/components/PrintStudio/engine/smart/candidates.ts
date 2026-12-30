import type { Row } from '../compose';
import { first, Page } from '../paginate';

import { fitPage } from './fit';
import { endOf, lastWord, Metrics, startOf } from './measurements';
import { quality } from './quality';

function chunkFactory(m: Metrics) {
  const cache = new Map<string, Row[]>();
  return (low: number, high: number, dense: boolean) => {
    const key = `${low}:${high}:${dense}`;
    let part = cache.get(key);
    if (!part) {
      part = m.composeRange(low, high, dense ? m.dense : m.s);
      cache.set(key, part);
    }
    return part;
  };
}

// Recompose bounded chunks at either side of a cut. Shared interior chunks and
// measured translation variants are reused across all paths through the window.
function lineFactory(m: Metrics) {
  const chunk = chunkFactory(m);
  const size = m.span;
  const { rows } = m;
  return (a: number, b: number, dense: boolean) => {
    const out: Row[] = [];
    let i = m.rowIndex(a);
    const end = m.rowIndex(b - 1);
    while (i <= end) {
      const low = Math.max(a, first(rows[i]).index);
      const chapter = first(rows[i]).c;
      let j = i;
      const partial = low !== first(rows[i]).index;
      const stop = Math.min(end, i + size - 1);
      if (dense || partial || (end <= stop && lastWord(rows[end]).index + 1 !== b)) {
        while (j < stop && first(rows[j + 1]).c === chapter) j += 1;
      }
      const high = Math.min(b, lastWord(rows[j]).index + 1);
      if (!dense && !partial && high === lastWord(rows[j]).index + 1) {
        out.push(...rows.slice(i, j + 1));
      } else {
        out.push(...chunk(low, high, dense));
      }
      i = j + 1;
    }
    return out;
  };
}

export function pageFactory(m: Metrics, group: Page[]) {
  const lines = lineFactory(m);
  const cache = new Map<string, Page | undefined>();
  group.forEach((page) => cache.set(`${startOf(page)}:${endOf(page)}`, page));
  return (a: number, b: number, n: number) => {
    if (b <= a) return undefined;
    const key = `${a}:${b}`;
    if (cache.has(key)) return cache.get(key);
    let page: Page | undefined;
    try {
      page = fitPage(lines(a, b, false), m.s, m.meter, m.min, n);
      if (
        m.adapt &&
        (!page ||
          page.spacing?.space !== m.s.space ||
          page.spacing?.gap !== m.s.gap ||
          page.used < m.height * m.s.pagination.preferredMinPageUtilization)
      ) {
        const other = fitPage(lines(a, b, true), m.dense, m.meter, m.min, n);
        if (other && (!page || quality(other, m).score < quality(page, m).score)) page = other;
      }
    } catch (error) {
      if (!(error instanceof Error) || !/running header fields|too wide/.test(error.message)) {
        throw error;
      }
      // Optional header fields or a locked wrap may make this seam infeasible.
    }
    cache.set(key, page);
    return page;
  };
}

function byHeight(rows: Row[], index: number, last: number, fraction: number) {
  let target = index;
  let remaining = rows.slice(index, last + 1).reduce((sum, row) => sum + row.height, 0) * fraction;
  while (target < last && remaining > rows[target].height) {
    remaining -= rows[target].height;
    target += 1;
  }
  return target;
}

// Include the old seam, both ends of the split ayah, and nearby row and
// surah boundaries. Rank by physical distance, not word count.
export function cuts(group: Page[], m: Metrics, step: number, count: number): number[] {
  const lo = startOf(group[0]);
  const hi = endOf(group[group.length - 1]);
  if (step === count) return [hi];
  const { rows, at } = m;
  const original = count === group.length ? endOf(group[step - 1]) : undefined;
  const index = m.rowIndex(lo);
  const last = m.rowIndex(hi - 1);
  const target = original ? m.rowIndex(original - 1) : byHeight(rows, index, last, step / count);
  const { span } = m;
  const options = new Map<number, number>();
  const add = (pos: number, cost: number) => {
    if (pos > lo && pos < hi) options.set(pos, Math.min(cost, options.get(pos) ?? Infinity));
  };
  if (original) add(original, -1);
  for (let r = Math.max(index, target - span); r <= Math.min(last, target + span); r += 1) {
    const row = rows[r];
    const distance = Math.abs(r - target);
    const end = lastWord(row);
    add(end.index + 1, distance + (end.end ? 0 : 1.6));
    if (m.adapt) {
      row.cells.forEach(({ word }) => {
        if (word.end) {
          add(word.index + 1, word.c !== at(word.index + 1)?.c ? distance * 0.3 : distance + 0.4);
        }
      });
    }
  }
  return Array.from(options.keys())
    .sort((a, b) => options.get(a)! - options.get(b)! || a - b)
    .slice(0, Math.min(12, span + 3));
}
