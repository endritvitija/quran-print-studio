/* eslint-disable max-lines -- Integration fixtures share the full source. */
import { it, expect, vi, beforeAll } from 'vitest';

import type { Book } from '../engine/book';
import { draw } from '../engine/drawing';
import { canvasMeasure } from '../engine/measure';
import { build, first } from '../engine/paginate';
import { checkDrawing } from '../engine/preflight';
import { defaults, Settings } from '../engine/settings';
import { readSource, range, ref } from '../engine/source';
import testRows from '../engine/testRows';
import { validate } from '../engine/validate';

import {
  draft,
  touch,
  rowChange,
  lock,
  review,
  insertPage,
  removePage,
  shiftWord,
  move,
  resetPages,
  lineBreak,
  transfer,
  optimized,
  reflow,
} from './actions';
import { withManual, status } from './apply';
import { content, end, start } from './model';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

vi.mock('../engine/measure', async (original) => ({
  ...(await original<typeof import('../engine/measure')>()),
  canvasMeasure:
    () =>
    (text: string, ar = false) => ({ width: ar ? 18 : text.length * 4, up: ar ? 11 : 6, down: 2 }),
}));
const words = readSource(testRows(), lines, counts, codes);
const settings = { ...defaults, mode: 'Fixed lines', rows: 6 };
async function layout(s: Settings, input = words): Promise<Book> {
  const measure = canvasMeasure(s);
  const pages = await build(
    input,
    s,
    measure,
    new AbortController().signal,
    () => undefined,
    Infinity,
    true,
    measure,
  );
  return {
    settings: s,
    pages,
    selection: range,
    exact: true,
    report: validate(pages, input, s, measure, true),
  };
}
let book: Book;
beforeAll(async () => {
  book = await layout(settings);
});
it('edits one page and restores automatic rows, rejecting overflow or stale anchors', () => {
  const m = draft(book);
  const p = book.pages[3];
  const patch = touch(m, p);
  patch.style = { size: 15, space: 2 };
  const result = withManual(book, m);
  expect(result.pages[3].local?.size).toBe(15);
  expect(result.pages[3].rows[1].y - result.pages[3].rows[0].height).toBeCloseTo(2);
  expect(result.pages.every((v, i) => i === 3 || book.pages[i] === v)).toBe(true);
  const reset = draft(result);
  resetPages(reset, [result.pages[3]]);
  expect(withManual(result, reset).pages[3]).toBe(p);
  patch.style.bottom = 170;
  expect(() => withManual(book, m)).toThrow(/height/);
  patch.signature = 'stale';
  expect(() => withManual(book, m)).toThrow(/mismatch/);
});
it('protects unchanged adjacent pages and validates every source ID across all Surah transitions', () => {
  const m = draft(book);
  const refs = [2282, 8075, 9001, 109006, 110001, 112001, 114006];
  refs.forEach((key) => {
    const p = book.pages.find((pg) => content(pg).some((w) => ref(w) === key))!;
    touch(m, p).style.space = 3;
  });
  const corrected = withManual(book, m);
  const seq = corrected.pages.flatMap(content);
  expect(seq.length).toBe(77429);
  expect(seq.every((w, i) => w === words[i] && w.id === words[i].id)).toBe(true);
  expect(seq.filter((w) => w.end).length).toBe(6236);
  const marks = corrected.pages.filter((p) => p.manual).flatMap((p) => checkDrawing(p, settings));
  expect(marks.some((mark) => mark[0] === 'surah' && mark[5] === 9)).toBe(true);
  expect(marks.filter((mark) => mark[0] === 'bismillah')).toHaveLength(
    marks.filter((mark) => mark[0] === 'surah' && mark[5] !== 9).length,
  );
  expect(end(corrected.pages.at(-1)!)?.id).toBe('114:6:3');
});
it('splits and rejoins a page without changing the next page content', () => {
  const m = draft(book);
  const p = book.pages[3];
  const cut = first(p.rows[2]).index;
  insertPage(m, p, cut);
  const split = withManual(book, m);
  expect(start(split.pages[4]).index).toBe(cut);
  expect(split.pages[5].rows).toBe(book.pages[4].rows);
  const reset = draft(split);
  removePage(reset, split, split.pages[4]);
  expect(withManual(split, reset).pages[3].rows).toEqual(p.rows);
});
it('moves the first and final words in logical order and preserves manual translation cuts', () => {
  const p = book.pages[2];
  const m = draft(book);
  const w = first(p.rows[1]);
  lineBreak(m, p, w.index + 1, 'Fixed');
  const split = withManual(book, m);
  const next = draft(split);
  lineBreak(next, split.pages[2], w.index + 1);
  lineBreak(next, split.pages[2], start(p).index + 2, 'Fixed');
  const short = withManual(book, next);
  const word = first(short.pages[2].rows[1]);
  const prior = draft(short);
  shiftWord(prior, short.pages[2], word, -1);
  const moved = withManual(short, prior);
  expect(moved.pages[2].rows[0].cells.at(-1)?.word).toBe(word);
  const after = draft(moved);
  shiftWord(after, moved.pages[2], word, 1);
  expect(first(withManual(moved, after).pages[2].rows[1])).toBe(word);
  const wrap = draft(book);
  touch(wrap, p);
  const multi = content(p).find((v) => v.sq.includes(' '))!;
  wrap.words[multi.index] = { cuts: [1] };
  const cell = withManual(book, wrap)
    .pages[2].rows.flatMap((r) => r.cells)
    .find((c) => c.word === multi)!;
  expect(cell.lines).toHaveLength(2);
  expect(cell.lines.join(' ')).toBe(multi.sq);
});
it('pushes and pulls one complete Ayah and keeps the same external boundaries', () => {
  const i = book.pages.findIndex(
    (p, k) =>
      k > 2 &&
      end(p)?.end &&
      content(p).filter((w) => w.end).length > 1 &&
      end(book.pages[k + 1])?.c === end(p)?.c,
  );
  const p = book.pages[i];
  const q = book.pages[i + 1];
  const m = draft(book);
  move(m, book, p, 1, false, 'Complete Ayah');
  const pushed = withManual(book, m);
  expect(ref(start(pushed.pages[i + 1]))).toBe(ref(end(p)!));
  const restored = draft(pushed);
  move(restored, pushed, pushed.pages[i], 1, true, 'Complete Ayah');
  expect(content(withManual(pushed, restored).pages[i])).toEqual(content(p));
  expect(end(pushed.pages[i + 1])).toEqual(end(q));
});
it('guards locks, detects approval changes and persists geometry without storing original text', async () => {
  const m = draft(book);
  const p = book.pages[3];
  lock(m, book.pages[2], settings, 'Full');
  lock(m, p, settings, 'Layout');
  lock(m, book.pages[5], settings, 'Content');
  review(m, p, settings, 'Approved');
  review(m, book.pages[4], settings, 'Approved');
  const saved = JSON.parse(JSON.stringify(m));
  const result = withManual(book, saved);
  expect(status(result.pages[3], result.settings)).toBe('Approved');
  expect(draw(result.pages[3], result.settings)).toEqual(draw(p, settings));
  const next = draft(result);
  expect(() =>
    transfer(next, result.pages[3], result.pages[4], start(result.pages[4]).index + 1),
  ).toThrow(/locked/);
  rowChange(next, result.pages[4], result.pages[4].rows[1], { above: 1 });
  const changed = withManual(result, next);
  expect(status(changed.pages[4], changed.settings)).toBe('Needs review');
  expect(changed.pages[3]).toBe(result.pages[3]);
  expect(() => reflow(changed, draft(changed), changed.pages[4], 1, 2)).toThrow(/protected/);
  const global = await layout({ ...settings, size: 14 }, words.slice(0, 600));
  const updated = withManual(global, saved);
  expect(updated.pages.find((v) => start(v).id === start(p).id)?.rows).toEqual(p.rows);
  expect(() => optimized(result, p, 'Improve word distribution')).toThrow(/locked/);
});
