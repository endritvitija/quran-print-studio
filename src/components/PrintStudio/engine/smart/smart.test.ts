import { expect, it } from 'vitest';

import { build, first, Page } from '../paginate';
import {
  defaults,
  formats,
  Format,
  isLeft,
  pageDefaults,
  Settings,
  traditionalPreset,
} from '../settings';
import { maximumPages, DEFAULT_SMART_PAGINATION as config } from '../smartSettings';
import { readSource } from '../source';
import testRows from '../testRows';
import { validate } from '../validate';

import { floors } from './fit';
import { measurements } from './measurements';

import { balance } from './index';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const words = readSource(testRows(), lines, counts, codes);
const measure = (text: string, ar = false) => ({
  width: text.length * (ar ? 17 : 4),
  up: ar ? 16 : 7,
  down: ar ? 4 : 2,
});
const meter = (text: string) => ({ ...measure(text), width: text.length * 4.5 });
async function run(s: Settings, input = words) {
  const task = { signal: new AbortController().signal, progress: () => undefined };
  const baseline = await build(
    input,
    s,
    measure,
    task.signal,
    task.progress,
    Infinity,
    true,
    meter,
  );
  const result = await balance(baseline, input, s, measure, meter, task);
  expect(result.pagination.fallback).toBeUndefined();
  expect(result.report.count).toBe(input.length);
  expect(result.pages.length).toBeLessThanOrEqual(maximumPages(baseline.length, s.pagination));
  return { ...result, baseline };
}

it('protects the complete book, openings, markers and budget', async () => {
  const result = await run(traditionalPreset);
  const { before, after } = result.pagination;
  expect(result.pagination.repair).toBeUndefined();
  expect(first(result.pages[2].rows[0]).id).toBe('2:6:1');
  expect(result.pagination.boundaries.at(-1)).toBe(words.length);
  expect(result.pagination.utilization.every((n) => n <= 1.00001)).toBe(true);
  expect(after.shortSplits).toBeLessThanOrEqual(before.shortSplits);
  expect(result.pages.slice(0, 2)).toEqual(result.baseline.slice(0, 2));
  expect(after.splits).toBeLessThan(before.splits);
  expect(after.orphans).toBeLessThanOrEqual(before.orphans);
  expect(
    result.pages.flatMap((p) => p.rows.flatMap((r) => r.cells)).filter((c) => c.marker),
  ).toHaveLength(6236);
}, 60000);

const cells = (pages: Page[]) => pages.flatMap((p) => p.rows.flatMap((r) => r.cells));
it('keeps locked translations and spacing in deterministic strict A5 reflow', async () => {
  const input = words.filter((w) => w.c >= 90);
  const s = {
    ...defaults,
    ...pageDefaults('A5'),
    lockWrap: true,
    arabic: 'Naskh',
    latin: 'Figtree',
    pagination: { ...config, mode: 'strict' as const, adaptiveVerticalSpacing: false },
  };
  const result = await run(s, input);
  expect(result.pagination.maximumPages).toBe(result.baseline.length);
  expect(cells(result.pages).map((c) => c.lines)).toEqual(
    cells(result.baseline).map((c) => c.lines),
  );
  expect(cells(result.pages).map((c) => c.word)).toEqual(input);
  result.pages.forEach(({ spacing }) => {
    if (spacing) {
      expect(spacing).toMatchObject({ gap: s.gap, space: s.space, surahSpace: s.surahSpace });
    }
  });
  const again = await run(s, input);
  expect(again.pages).toEqual(result.pages);
});

it('never crosses an intentional blank or changes the requested side of a surah opening', async () => {
  const s = { ...defaults, start: 'Left page' };
  const input = words.filter((w) => w.c >= 102);
  const { pages, baseline } = await run(s, input);
  expect(pages.map((p) => p.blank)).toEqual(baseline.map((p) => p.blank));
  pages
    .filter((p) => !p.blank && first(p.rows[0]).v === 1)
    .forEach((p) => expect(isLeft(s, p.n)).toBe(true));
});

it('rejects damaged markers and unsafe spacing, and rebuilds a missing page before budgeting', async () => {
  const input = words.filter((w) => w.c >= 96);
  const task = { signal: new AbortController().signal, progress: () => undefined };
  const { baseline } = await run(defaults, input);
  const result = await balance(baseline.slice(1), input, defaults, measure, meter, task);
  expect(result.pagination.repair).toContain('Rebuilt');
  expect(result.pagination.baselinePages).toBe(baseline.length);
  expect(result.report.count).toBe(input.length);
  const check = () => validate(baseline, input, defaults, measure, true);
  const marked = cells(baseline).find((c) => c.marker)!;
  marked.marker = 0.01;
  expect(check).toThrow(/glyph/);
  baseline[0].spacing = { ...floors(defaults), space: 0 };
  expect(check).toThrow(/Unsafe spacing/);
});

it('stops on cancellation without publishing a partial layout', async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(
    balance([], words, defaults, measure, meter, {
      signal: controller.signal,
      progress: () => undefined,
    }),
  ).rejects.toThrow();
});

it('measures full surahs and ayahs with the available height and the opening band', async () => {
  const input = words.filter((w) => w.c >= 112);
  const { baseline } = await run(defaults, input);
  const read = (s: Settings) => measurements(input, baseline, s, measure, meter);
  const full = read(defaults);
  const plain = read({ ...defaults, bismillah: false, headers: false });
  expect(full.surahs.size).toBe(3);
  expect(full.ayahs.size).toBe(15);
  expect(full.surahs.get(112)).toBeGreaterThan(plain.surahs.get(112)!);
  expect(full.ayahs.get(112001)).toBeGreaterThan(plain.ayahs.get(112001)!);
  const shorter = read({ ...defaults, height: 190, format: 'Custom' });
  expect(shorter.surahs.get(112)).toBeGreaterThan(full.surahs.get(112)!);
});

it.each(Object.keys(formats) as Format[])(
  'validates very long ayah reflow on %s',
  async (format) => {
    const input = words.filter((w) => w.c === 2 && w.v === 282);
    const settings = { ...defaults, ...pageDefaults(format), landscape: true };
    const result = await run(settings, input);
    expect(cells(result.pages).filter((c) => c.marker)).toHaveLength(1);
    expect(cells(result.pages).map((c) => c.word)).toEqual(input);
    expect(result.pagination.after.splits).toBe(result.pages.length - 1);
  },
);
