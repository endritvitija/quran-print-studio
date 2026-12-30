import { expect, it } from 'vitest';

import { build } from '../paginate';
import { defaults, Settings } from '../settings';
import { Word } from '../source';

import { balance } from './index';

// One block per row, three rows per ayah and five rows per page.
// Keeping every ayah together cannot fit the default page count.
const input: Word[] = Array.from({ length: 72 }, (unused, index) => {
  const v = Math.floor(index / 3) + 2;
  const p = (index % 3) + 1;
  return {
    index,
    c: 2,
    v,
    p,
    id: `2:${v}:${p}`,
    page: 2,
    line: 1,
    ar: 'ا',
    sq: 'a',
    glyph: 'x',
    markerGlyph: 'm',
    end: p === 3,
  };
});
const measure = (text: string) => ({ width: text === 'x' ? 240 : 10, up: 8, down: 2 });
const task = { signal: new AbortController().signal, progress: () => undefined };

async function search(percent: number) {
  const s: Settings = {
    ...defaults,
    mode: 'Fixed lines',
    rows: 5,
    pagination: {
      ...defaults.pagination,
      mode: 'custom',
      maxPageIncreasePercent: percent,
      weights: { ...defaults.pagination.weights, page: 1, whitespace: 0 },
    },
  };
  const base = await build(input, s, measure, task.signal, task.progress);
  return balance(base, input, s, measure, undefined, task);
}

it('allocates at most one extra page across competing windows when only one is affordable', async () => {
  const strict = await search(0);
  const limited = await search(7);
  const relaxed = await search(100);
  expect(strict.pages.length).toBe(15);
  expect(limited.pages.length).toBe(16);
  expect(limited.pagination.after.splits).toBeLessThan(strict.pagination.after.splits);
  expect(relaxed.pages.length).toBeGreaterThan(limited.pages.length);
  expect(relaxed.pages.length).toBeLessThan(relaxed.pagination.maximumPages);
  expect(relaxed.pagination.after.splits).toBeLessThan(limited.pagination.after.splits);
});
