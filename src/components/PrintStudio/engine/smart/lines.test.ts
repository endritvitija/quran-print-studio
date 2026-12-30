import { expect, it } from 'vitest';

import { compose } from '../compose';
import { Page, placePage } from '../paginate';
import { defaults, geometry } from '../settings';
import { readSource } from '../source';
import testRows from '../testRows';

import balanceLines from './lines';
import { measurements } from './measurements';

import { balance } from './index';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const words = readSource(testRows(), lines, counts, codes);
const task = { signal: new AbortController().signal, progress: () => undefined };

function expectFullWidth(rows: Page['rows'], width: number) {
  rows.forEach(({ cells, used }) => {
    expect(used).toBeCloseTo(width);
    expect(cells[0].x + cells[0].width).toBeCloseTo(width);
    expect(cells[cells.length - 1].x).toBeCloseTo(0);
    const gap = cells[0].x - cells[1].x - cells[1].width;
    expect(gap).toBeGreaterThan(0);
    cells.slice(1).forEach((cell, i) => expect(cells[i].x - cell.x - cell.width).toBeCloseTo(gap));
  });
}

it.each([
  [77, 6, 38],
  [81, 7, 30],
])('balances a short opening across two rows in surah %i', async (c, cut, size) => {
  const input = words.filter((w) => w.c === c && w.v <= 4);
  const measure = (text: string, arabic = false) => ({
    width: arabic ? size : text.length * 0.5,
    up: arabic ? 12 : 7,
    down: 2,
  });
  const { width } = geometry(defaults);
  const rows = [input.slice(0, cut), input.slice(cut)].flatMap((part) =>
    compose(part, defaults, width, measure),
  );
  expect(rows).toHaveLength(2);
  const page = placePage(rows, defaults, 1);
  const result = await balance([page], input, defaults, measure, undefined, task);
  expect(result.pagination.fallback).toBeUndefined();
  expect(result.pages).toHaveLength(1);
  const after = result.pages[0].rows;
  expectFullWidth(after, width);
  expect(after.map((row) => row.cells.filter((cell) => cell.marker).length)).toEqual([2, 2]);
  expect(after.flatMap((row) => row.cells.map((cell) => cell.word.id))).toEqual(
    input.map((w) => w.id),
  );
  expect(after[1].cells[0].word.id).toBe(`${c}:3:1`);
  const locked = { ...defaults, lockSpace: true, lockWrap: true };
  const preserved = await balance([page], input, locked, measure, undefined, task);
  expect(preserved.pages[0].rows).toEqual(page.rows);
});

it('fills two opening rows below a different surah without moving the break or the closing row', async () => {
  const input = words.filter((w) => (w.c === 76 && w.v === 31) || (w.c === 77 && w.v <= 6));
  const measure = (text: string, ar = false) => ({
    width: ar ? 38 : text.length * 0.5,
    up: ar ? 12 : 7,
    down: 2,
  });
  const { width } = geometry(defaults);
  const part = (c: number, from: number, to: number) =>
    compose(
      input.filter((w) => w.c === c && w.v >= from && w.v <= to),
      defaults,
      width,
      measure,
    );
  const closing = part(76, 31, 31);
  const pages = [
    placePage([...closing, ...part(77, 1, 2), ...part(77, 3, 4)], defaults, 1),
    placePage(part(77, 5, 6), defaults, 2),
  ];
  const result = await balanceLines(pages, measurements(input, pages, defaults, measure), task);
  expect(result[0].rows.slice(0, closing.length)).toEqual(pages[0].rows.slice(0, closing.length));
  expectFullWidth(result[0].rows.slice(closing.length), width);
  expect(result[1]).toEqual(pages[1]);
  const ids = (page: Page) => page.rows.flatMap((row) => row.cells.map((cell) => cell.word.id));
  expect(result.map(ids)).toEqual(pages.map(ids));
  const locked = { ...defaults, lockSpace: true };
  const kept = await balanceLines(pages, measurements(input, pages, locked, measure), task);
  expect(kept[0].rows.slice(closing.length).every((row) => row.used < width)).toBe(true);
});
