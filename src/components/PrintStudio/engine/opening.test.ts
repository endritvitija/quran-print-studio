/* eslint-disable max-lines -- Shared source fixtures for opening layout regression tests. */
import { expect, it } from 'vitest';

import { draw } from './drawing';
import { build, first, Page } from './paginate';
import { defaults, geometry, Settings, traditionalPreset } from './settings';
import { names, readSource, ref, Word } from './source';
import svg from './svg';
import testRows from './testRows';
import { validate } from './validate';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const book = readSource(testRows(), lines, counts, codes);
const words = book.slice(0, 300);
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

it('renders all 114 Arabic heading glyphs in chapter order', async () => {
  const pages = await layout(defaults, book);
  const headings = pages.flatMap((page) =>
    draw(page, defaults).filter(([kind]) => kind === 'surah'),
  );
  const chapters = Array.from({ length: 114 }, (unused, i) => i + 1);
  expect(headings.map((m) => m[5])).toEqual(chapters);
  expect(headings.map((m) => m[4])).toEqual(
    names.map(({ transliteratedName, translatedName, revelationPlace }, i) => {
      const place = revelationPlace === 'madinah' ? 'Medine' : 'Mekke';
      return `${i + 1}. ${transliteratedName} (${translatedName}) — ${place}`;
    }),
  );
  const markup = svg(headings, defaults);
  expect(markup.match(/>\|<\/tspan>/g)).toHaveLength(114);
  const glyphs = markup.match(/[\uE001-\uE072]/gu);
  expect(glyphs).toEqual(chapters.map((chapter) => String.fromCodePoint(0xe000 + chapter)));
});

it('centers all 114 surah endings, including consecutive surahs on the same page', async () => {
  const settings = { ...traditionalPreset, separateOpening: false };
  const { width } = geometry(settings);
  const pages = await layout(settings, book);
  const rows = pages.flatMap((page) => page.rows);
  const endings = rows.filter((row, i) => first(row).c !== rows[i + 1]?.cells[0].word.c);
  expect(endings).toHaveLength(114);
  endings.forEach(({ cells }) => {
    const left = cells[cells.length - 1];
    expect(left.word.end).toBe(true);
    expect(left.x).toBeCloseTo(width - cells[0].x - cells[0].width);
  });
  expect(validate(pages, book, settings, measure, true).count).toBe(book.length);
});

it.each([defaults, traditionalPreset, { ...defaults, justify: 'Center' }])(
  'rounds and centers both dedicated openings with $justify alignment in $mode',
  async (settings) => {
    const { width } = geometry(settings);
    const pages = await layout(settings);
    expect(pages[0].rows.map((r) => r.cells.length)).toEqual([4, 4, 5, 5, 5, 4, 2]);
    expect(pages[1].rows.map((r) => r.cells.length)).toEqual([7, 6, 7, 8, 6, 2]);
    pages.slice(0, 2).forEach(({ rows }) => {
      rows.forEach(({ cells }) => {
        expect(cells.at(-1)!.x).toBeCloseTo(width - cells[0].x - cells[0].width);
      });
      expect(rows[0].used).toBeLessThan(rows[2].used);
      expect(rows.at(-1)!.used).toBeLessThan(rows.at(-2)!.used);
      expect(rows.at(-2)!.used).toBeLessThan(rows[2].used);
    });
    expect(validate(pages, words, settings, measure, true).count).toBe(words.length);
  },
);

it('respects explicit right alignment and leaves later pages unchanged', async () => {
  const settings = { ...defaults, maxGap: defaults.minGap };
  const { width } = geometry(settings);
  const right = await layout({ ...settings, justify: 'Right' });
  right.slice(0, 2).forEach(({ rows }) => {
    rows.forEach(({ cells }) => expect(cells[0].x + cells[0].width).toBeCloseTo(width));
  });
  expect((await layout(settings)).slice(2)).toEqual(right.slice(2));
});

it('reflows the complete openings when the rounded rows exceed the row limit', async () => {
  const settings = { ...defaults, mode: 'Fixed lines', rows: 5 };
  const pages = await layout(settings);
  expect(pages[0].rows.length).toBeLessThanOrEqual(5);
  expect(pages[1].rows.length).toBeLessThanOrEqual(5);
  expect(first(pages[2].rows[0]).id).toBe('2:6:1');
  expect(validate(pages, words, settings, measure, true).count).toBe(words.length);
});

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

it.each([defaults, traditionalPreset, { ...defaults, arabic: 'Naskh' }])(
  'centers each Latin number below its original marker in $mode with $arabic',
  async (settings) => {
    const [opening] = await layout(settings);
    const marks = draw(opening, settings);
    const captions = marks.filter(([kind]) => kind === 'verse');
    const markers = marks.filter(([kind]) => kind === 'number');
    expect(captions).toHaveLength(7);
    captions.forEach(([, x, y, , text], i) => {
      expect(text).toBe(`(${i + 1})`);
      expect(x).toBe(markers[i][1]);
      expect(y).toBeGreaterThan(markers[i][2]);
    });
    const hidden = { ...settings, markers: false };
    const [plain] = await layout(hidden);
    expect(draw(plain, hidden).some(([kind]) => kind === 'verse')).toBe(false);
  },
);

it('fits a three-digit caption inside its marker column', async () => {
  const input = book.filter((w) => ref(w) === 2286);
  const [page] = await layout(defaults, input);
  const cell = page.rows.at(-1)!.cells.at(-1)!;
  const caption = cell.caption!;
  expect(caption.text).toBe('(286)');
  expect(caption.size).toBeGreaterThan(0);
  expect((measure(caption.text).width * caption.size) / defaults.translation).toBeLessThan(
    cell.marker,
  );
});

it.each(['Left', 'Center', 'Right'])(
  'keeps custom %s openings inside their own band',
  async (openingHorizontal) => {
    const settings = {
      ...defaults,
      openingHorizontal,
      openingWidth: 88,
      openingVertical: 'Custom',
      openingOffset: 12,
      openingGap: 1,
      openingScale: 110,
      openingTitle: 'Name only',
      openingFrame: 'Fine border',
    };
    const baseline = await layout(defaults);
    const pages = await layout(settings);
    expect(validate(pages, words, settings, measure, true).count).toBe(words.length);
    expect(pages.flatMap(contents)).toEqual(words);
    const { width } = geometry(settings);
    const left = width * ['Left', 'Center', 'Right'].indexOf(openingHorizontal) * 0.06;
    pages.slice(0, 2).forEach((page) => {
      const marks = draw(page, settings);
      expect(marks.filter((mark) => mark[0] === 'box')).toHaveLength(1);
      expect(marks.find((mark) => mark[0] === 'surah')?.[4]).not.toContain('(');
      page.rows
        .flatMap((row) => row.cells)
        .forEach((cell) => {
          expect(cell.x).toBeGreaterThanOrEqual(left - 0.01);
          expect(cell.x + cell.width).toBeLessThanOrEqual(left + width * 0.88 + 0.01);
        });
    });
    expect(pages.slice(2)).toEqual(baseline.slice(2));
  },
);
