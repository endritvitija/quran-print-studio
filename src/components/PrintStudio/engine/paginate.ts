/* eslint-disable react-func/max-lines-per-function */
/* eslint-disable no-restricted-syntax -- Ordered windows require early exit. */
/* eslint-disable no-await-in-loop -- Process one batch at a time for cancellation and bounded memory. */
/* eslint-disable max-lines */
import { compose, Row } from './compose';
import { Header, runningHeader } from './header';
import { Measure } from './measure';
import roundedOpening from './opening';
import { geometry, isLeft, Settings, compact, separator } from './settings';
import { names, Word } from './source';

export const opening = (w: Word) => w.v === 1 && w.p === 1;
export const hasBismillah = (w: Word) => opening(w) && w.c !== 1 && w.c !== 9;
export const first = (r: Row) => r.cells[0].word;
// Source pages 1 and 2 end at 1:7 and 2:5. Keep those boundaries only for a book
// starting at 1:1, so a standalone selection of El-Bekare still flows normally.
export const separateOpening = (s: Settings, start: Word | undefined): boolean =>
  s.separateOpening && s.mode !== 'Original Mushaf' && start?.id === '1:1:1';
export const heading = (s: Settings) =>
  Math.max(22, s.size * 1.55, s.titleSize * 1.68) + s.titleTop + s.titleBottom;
export const prayer = (s: Settings) =>
  s.size * 2.15 * Math.max(1, s.prayerScale / 100) + s.prayerTop + s.prayerBottom;
export function openingSettings(s: Settings): Settings {
  return {
    ...s,
    space: s.space + s.openingGap,
    prayerScale: s.openingScale === 100 ? s.prayerScale : s.openingScale,
    headers: s.headers && s.openingTitle !== 'Hidden',
    titleMeaning: s.titleMeaning && s.openingTitle !== 'Name only',
    titlePlace: s.titlePlace && s.openingTitle !== 'Name only',
  };
}
export function intro(s: Settings, w: Word) {
  const band =
    (opening(w) && s.headers ? heading(s) : 0) + (hasBismillah(w) && s.bismillah ? prayer(s) : 0);
  return band ? band + s.surahSpace : 0;
}
export interface Placed extends Row {
  y: number;
}
export interface Page {
  local?: Settings;
  manual?: boolean;
  n: number;
  rows: Placed[];
  used: number;
  dedicated?: boolean;
  blank: boolean;
  header?: Header;
  spacing?: PageSpacing;
}
export type Progress = (message: string) => void;
export const pause = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
export const rowCount = (pages: Page[]) => pages.flatMap((p) => p.rows).length;

function centerClosingLine(row: Row, width: number, endsOpeningPage: boolean): Row {
  const last = row.cells[row.cells.length - 1];
  const { word } = last;
  if (!endsOpeningPage && !(word.end && word.v === names[word.c - 1].versesCount)) return row;

  // Layout comparisons reuse placed rows, so measure from the current left edge.
  const shift = (width - row.used) / 2 - last.x;
  return { ...row, cells: row.cells.map((cell) => ({ ...cell, x: cell.x + shift })) };
}

function pageBreak(
  rows: Row[],
  i: number,
  s: Settings,
  height: number,
  n: number,
  final: boolean,
  dedicated: boolean,
) {
  const original = s.mode === 'Original Mushaf';
  const fixed = s.mode === 'Fixed lines';
  const limit = fixed || (compact(s) && !s.autoRows) ? s.rows : Infinity;
  let used = 0;
  let j = i;
  const start = first(rows[i]);
  while (j < rows.length && j - i < limit) {
    const row = rows[j];
    const w = first(row);
    if (
      j > i &&
      (((original || dedicated) && w.page !== start.page) ||
        (!original && opening(w) && s.start !== 'Continue'))
    ) {
      break;
    }
    const need = row.height + intro(s, w) + (j === i ? 0 : s.space + separator(s));
    if (used + need > height) {
      if (j === i || original || dedicated || (fixed && s.strict)) {
        throw Error(
          `Page ${n} at ${w.id} needs ${Math.ceil(
            used + need - height,
          )} pt more height. Reduce type or spacing, increase paper height or choose Smart layout.`,
        );
      }
      break;
    }
    used += need;
    j += 1;
  }
  if (dedicated) {
    if (j < rows.length && first(rows[j]).page === start.page) {
      throw Error(
        `Opening page ${n} needs more rows. Increase the row limit or disable separate opening pages.`,
      );
    }
    return j;
  }
  if (!original && !(fixed && s.strict) && j - i > 2 && j < rows.length) {
    const last = first(rows[j - 1]);
    const next = first(rows[j]);
    if (opening(last) && last.c === next.c) j -= 1;
    else if (
      next.c === last.c &&
      (j + 1 === rows.length ? final : opening(first(rows[j + 1]))) &&
      !opening(first(rows[j - 2]))
    ) {
      j -= 1;
    }
  }
  return j;
}
export type PageSpacing = Pick<Settings, 'space' | 'minGap' | 'gap' | 'surahSpace'>;

export function placePage(
  batch: Row[],
  settings: Settings,
  n: number,
  header?: Header,
  dedicated = false,
): Page {
  const s = dedicated ? openingSettings(settings) : settings;
  const { width: area, height } = geometry(s);
  const width = dedicated ? area * (s.openingWidth / 100) : area;
  let used = header?.extra ?? 0;
  const placed = batch.map((row, k) => {
    const y = used + intro(s, first(row)) + (k === 0 ? 0 : s.space + separator(s));
    used = y + row.height;
    const endsOpeningPage = dedicated && k === batch.length - 1;
    const aligned = s.justify === 'Smart' ? centerClosingLine(row, width, endsOpeningPage) : row;
    return { ...aligned, y };
  });
  const stretch =
    batch.length > 1 ? Math.min(s.space * 0.45, (height - used) / (batch.length - 1)) : 0;
  if (dedicated) {
    const free = height - used;
    const offset = { Top: 0, Center: free / 2, Bottom: free, Custom: s.openingOffset }[
      s.openingVertical
    ]!;
    const dx = (area - width) * { Left: 0, Center: 0.5, Right: 1 }[s.openingHorizontal]!;
    if (free >= 0 && offset > free) {
      throw Error('Decrease opening offset to keep the text on the page.');
    }
    placed.forEach((row) => {
      Object.assign(row, {
        y: row.y + offset,
        cells: dx ? row.cells.map((cell) => ({ ...cell, x: cell.x + dx })) : row.cells,
      });
    });
  } else if (used > height * 0.78) {
    placed.forEach((r, k) => {
      Object.assign(r, { y: r.y + k * stretch });
    });
    used += stretch * (batch.length - 1);
  }
  return { n, rows: placed, used, blank: false, header, dedicated };
}

export function paginate(
  rows: Row[],
  s: Settings,
  max = Infinity,
  final = true,
  meter: Measure | undefined = undefined,
) {
  const { height } = geometry(s);
  const pages: Page[] = [];
  const separate = separateOpening(s, rows.length ? first(rows[0]) : undefined);
  let i = 0;
  while (i < rows.length && pages.length < max) {
    const w = first(rows[i]);
    const dedicated = separate && w.page <= 2;
    if (
      !dedicated &&
      s.mode !== 'Original Mushaf' &&
      opening(w) &&
      ['Right page', 'Left page'].includes(s.start) &&
      isLeft(s, pages.length + 1) !== (s.start === 'Left page')
    ) {
      pages.push({ n: pages.length + 1, rows: [], used: 0, blank: true });
      if (pages.length >= max) break;
    }
    const n = pages.length + 1;
    const style = dedicated ? openingSettings(s) : s;
    let j = pageBreak(rows, i, style, height, n, final, dedicated);
    let header: Header | undefined;
    if (meter) {
      header = runningHeader(rows.slice(i, j), s, n, meter);
      let reserved = 0;
      while (header.extra > reserved) {
        reserved = header.extra;
        j = pageBreak(rows, i, style, height - reserved, n, final, dedicated);
        header = runningHeader(rows.slice(i, j), s, n, meter);
      }
    }
    pages.push(placePage(rows.slice(i, j), s, n, header, dedicated));
    i = j;
  }
  return pages;
}

export function composeOpening(
  words: Word[],
  s: Settings,
  measure: Measure,
  meter?: Measure,
): Row[] {
  const { width: area, height } = geometry(s);
  const width = area * (s.openingWidth / 100);
  if (s.openingLayout === 'Standard') return compose(words, s, width, measure);
  if (s.justify === 'Right') return compose(words, s, width, measure);
  const rows = roundedOpening(words, s, width, measure);
  const limited = s.mode === 'Fixed lines' || (compact(s) && !s.autoRows);
  if (rows && (!limited || rows.length <= s.rows)) {
    const n = words[0].page;
    const header = meter && runningHeader(rows, s, n, meter);
    if (placePage(rows, s, n, header, true).used <= height) return rows;
  }
  return compose(words, { ...s, justify: 'Center' }, width, measure);
}

// Commit only the front of each lookahead window. Fetch boundaries never become line breaks.
export async function build(
  words: Word[],
  s: Settings,
  measure: Measure,
  signal: AbortSignal,
  progress: Progress,
  limit = Infinity,
  complete = true,
  meter: Measure | undefined = undefined,
) {
  const { width } = geometry(s);
  const separate = separateOpening(s, words[0]);
  const rows: Row[] = [];
  let i = 0;
  let lastYield = Date.now();
  let nextCheck = 0;
  while (i < words.length) {
    signal.throwIfAborted();
    const w = words[i];
    const original = s.mode === 'Original Mushaf';
    const dedicated = separate && w.page <= 2;
    let end = i + 1;
    while (
      end < words.length &&
      words[end].c === w.c &&
      (!dedicated || words[end].page === w.page) &&
      (original ? w.page === words[end].page && w.line === words[end].line : end - i < 240)
    ) {
      end += 1;
    }
    if (end === words.length && !complete) break;
    const batch = words.slice(i, end);
    const window = dedicated
      ? composeOpening(batch, s, measure, meter)
      : compose(batch, s, width, measure);
    const stop = !original && end - i === 240 ? i + 165 : end;
    for (const row of window) {
      rows.push(row);
      i += row.cells.length;
      if (i >= stop) break;
    }
    if (Number.isFinite(limit) && rows.length >= nextCheck) {
      const preview = paginate(rows, s, limit + 2, false, meter);
      if (
        preview.length > limit + 1 ||
        (preview.length > limit && preview[limit].rows.length >= 2)
      ) {
        return preview.slice(0, limit);
      }
      nextCheck = rows.length + 10;
    }
    if (Date.now() - lastYield > 24) {
      progress(`Composing · ${Math.floor((100 * i) / words.length)}%`);
      await pause();
      lastYield = Date.now();
    }
  }
  return paginate(rows, s, limit, complete, meter);
}
