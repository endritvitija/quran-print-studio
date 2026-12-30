import { expect, it } from 'vitest';

import { build, first, Page } from './paginate';
import { defaults, Settings, traditionalPreset } from './settings';
import { readSource, ref, Word } from './source';
import testRows from './testRows';
import { validate } from './validate';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const words = readSource(testRows(), lines, counts, codes).slice(0, 300);
const measure = (text: string) => ({ width: text.length * 4, up: 8, down: 2 });
const layout = (s: Settings, input = words) =>
  build(input, s, measure, new AbortController().signal, () => undefined);
const contents = (page: Page): Word[] => page.rows.flatMap((r) => r.cells.map((c) => c.word));

it.each([defaults, traditionalPreset, { ...defaults, mode: 'Fixed lines', start: 'Right page' }])(
  'keeps the opening passages together in $mode and resumes at 2:6',
  async (settings) => {
    const pages = await layout(settings);
    expect(contents(pages[0])).toEqual(words.filter((w) => w.c === 1));
    expect(contents(pages[1])).toEqual(words.filter((w) => w.c === 2 && w.v <= 5));
    expect(first(pages[2].rows[0]).id).toBe('2:6:1');
    expect(pages.flatMap(contents)).toEqual(words);
    const report = validate(pages, words, settings, measure, true);
    expect(report.warnings.some((warning) => warning.n <= 2)).toBe(false);
  },
);

it('keeps continuous flow for standalone selections and when the option is off', async () => {
  const [selected] = await layout(
    defaults,
    words.filter((w) => w.c === 2),
  );
  const [continuous] = await layout({ ...defaults, separateOpening: false });
  expect(contents(selected).some((w) => ref(w) === 2006)).toBe(true);
  expect(contents(continuous).some((w) => ref(w) === 2001)).toBe(true);
});

it('reports a row limit that would split the opening passage', async () => {
  await expect(layout({ ...defaults, mode: 'Fixed lines', rows: 1 })).rejects.toThrow(/more rows/);
});
