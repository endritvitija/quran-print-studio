import { composeBlocks, Row } from '../compose';
import { runningHeader } from '../header';
import { block, Block, Measure } from '../measure';
import { first, Page } from '../paginate';
import { geometry, Settings } from '../settings';
import { names, ref, Word } from '../source';

import { extent, floors } from './fit';

export const lastWord = (row: Row): Word => row.cells[row.cells.length - 1].word;
export const startOf = (page: Page): number => first(page.rows[0]).index;
export const endOf = (page: Page): number => lastWord(page.rows[page.rows.length - 1]).index + 1;

function classify(
  words: Word[],
  chapters: Map<number, Row[]>,
  s: Settings,
  height: number,
  meter: Measure | undefined,
  composeRange: (a: number, b: number, s: Settings) => Row[],
  rowIndex: (i: number) => number,
) {
  const fraction = (batch: Row[]) => {
    const extra = meter ? runningHeader(batch, s, 1, meter).extra : 0;
    return extent(batch, s) / (height - extra);
  };
  const ayahRows = new Map<number, number>();
  const ayahs = new Map<number, number>();
  const surahs = new Map<number, number>();
  chapters.forEach((batch, c) => {
    const end = lastWord(batch[batch.length - 1]);
    if (
      first(batch[0]).p === 1 &&
      first(batch[0]).v === 1 &&
      end.end &&
      end.v === names[c - 1].versesCount
    ) {
      surahs.set(c, fraction(batch));
    }
  });
  let a = words[0].index;
  words.forEach((w, i) => {
    if (w.end || i === words.length - 1) {
      const lines = composeRange(a, w.index + 1, s);
      ayahs.set(ref(w), fraction(lines));
      ayahRows.set(ref(w), rowIndex(w.index) - rowIndex(a) + 1);
      a = w.index + 1;
    }
  });
  return { ayahs, ayahRows, surahs };
}

function indexRows(
  baseline: Page[],
  s: Settings,
  measure: Measure,
  width: number,
  rewrap: boolean,
) {
  const rows = baseline.flatMap((page) => page.rows);
  const rowAt: number[] = [];
  const blocks: Block[] = [];
  const chapters = new Map<number, Row[]>();
  rows.forEach((row, i) => {
    const { c } = first(row);
    if (!chapters.has(c)) chapters.set(c, []);
    chapters.get(c)!.push(row);
    row.cells.forEach((cell) => {
      const b = block(cell.word, s, measure, width);
      if (!rewrap) b.variants = [{ width: cell.width, lines: cell.lines }];
      blocks.push(b);
      rowAt.push(i);
    });
  });
  return { rows, rowAt, blocks, chapters };
}

// Indexed by absolute word positions so partial selections retain source identity.
export function measurements(
  words: Word[],
  baseline: Page[],
  s: Settings,
  measure: Measure,
  meter?: Measure,
) {
  const { width, height } = geometry(s);
  const min = floors(s);
  const dense = { ...s, minGap: min.minGap };
  const p = s.pagination;
  const rewrap = p.adaptiveTranslationWrapping && !s.lockWrap;
  const adapt = rewrap || (p.adaptiveHorizontalSpacing && !s.lockSpace);
  const offset = words[0].index;
  const at = (i: number) => words[i - offset] as Word | undefined;
  const { rows, rowAt, blocks, chapters } = indexRows(baseline, s, measure, width, rewrap);
  const rowIndex = (i: number) => rowAt[i - offset];
  const composeRange = (a: number, b: number, settings: Settings) =>
    composeBlocks(blocks.slice(a - offset, b - offset), settings, width, measure);
  return {
    width,
    height,
    min,
    dense,
    s,
    meter,
    at,
    rows,
    rowIndex,
    measure,
    blocksFor: (a: number, b: number) => blocks.slice(a - offset, b - offset),
    composeRange,
    adapt,
    span: p.lookbackRows,
    retry: false,
    ...classify(words, chapters, s, height, meter, composeRange, rowIndex),
  };
}
export type Metrics = ReturnType<typeof measurements>;
