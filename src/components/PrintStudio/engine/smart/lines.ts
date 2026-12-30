import { position, Row } from '../compose';
import type { Block } from '../measure';
import { first, opening, Page, pause, placePage, separateOpening } from '../paginate';
import { compact, Settings } from '../settings';
import { names } from '../source';

import { extent } from './fit';
import { lastWord, Metrics } from './measurements';
import { quality } from './quality';
import type { Task } from './search';

function gapOf(row: Row) {
  if (row.cells.length < 2) return Infinity;
  const [right, left] = row.cells;
  return right.x - left.x - left.width;
}

function cost(row: Row, m: Metrics) {
  const last = lastWord(row);
  const closing = last.end && last.v === names[last.c - 1].versesCount;
  const { s } = m;
  const preferred = compact(s) ? s.preferredGap : s.minGap * 1.6;

  let wraps = 0;
  row.cells.forEach((cell) => {
    wraps += cell.lines.length - 1;
  });
  const gap = row.cells.length === 1 ? 0 : gapOf(row);
  const slack = 1 - row.used / m.width;
  const loose = (closing ? 12 : 440) * slack ** 2 + 0.12 * (gap - preferred) ** 2;
  return loose + wraps * 1.3 + (row.cells.length === 1 ? 90 : 0);
}

function breakCost(row: Row, m: Metrics) {
  const last = lastWord(row);
  const p = m.s.pagination;
  if (last.end) return 0;
  const isolated = last.p === 1 || m.at(last.index + 1)?.end;
  return (p.keepAyahsTogether ? 10 : 0) + (p.preventOrphanRows && isolated ? 42 : 0);
}

// Use the same measured variants, positioning and glyph bounds as the main composer.
// Try the fewest translation lines that can fit, then compare with the existing row.
function line(blocks: Block[], s: Settings, m: Metrics) {
  const end = blocks[blocks.length - 1].word;
  const closing = end.end && end.v === names[end.c - 1].versesCount;
  const spaces = blocks.length - 1;
  const depth = Math.max(...blocks.map((b) => b.variants[0].lines.length));
  const limit = Math.max(...blocks.map((b) => b.variants[b.variants.length - 1].lines.length));
  for (let d = depth; d <= limit; d += 1) {
    let width = 0;
    blocks.forEach(({ variants }) => {
      let i = 0;
      while (variants[i + 1]?.lines.length <= d) i += 1;
      width += variants[i].width;
    });
    if (width + m.min.minGap * spaces <= m.width) {
      const settings = width + s.minGap * spaces <= m.width ? s : { ...s, minGap: m.min.minGap };
      return position(blocks, d, settings, m.width, m.measure, closing);
    }
  }
  return undefined;
}

function pair(a: Row, b: Row, s: Settings, m: Metrics, room: number) {
  const blocks = m.blocksFor(first(a).index, lastWord(b).index + 1);
  const score = (left: Row, right: Row) =>
    cost(left, m) +
    cost(right, m) +
    breakCost(left, m) +
    Math.abs(left.height + right.height - a.height - b.height) * 0.6;
  let best = score(a, b);
  let rows: Row[] | undefined;
  const cut = a.cells.length;
  for (let i = Math.max(1, cut - 3); i <= Math.min(blocks.length - 1, cut + 3); i += 1) {
    if (i !== cut) {
      const left = line(blocks.slice(0, i), s, m);
      const right = left && line(blocks.slice(i), s, m);
      if (left && right && left.height + right.height <= room + 0.001) {
        const value = score(left, right);
        if (value < best - 0.001) {
          best = value;
          rows = [left, right];
        }
      }
    }
  }
  return rows;
}

function refine(page: Page, m: Metrics) {
  const s = { ...m.s, ...page.spacing };
  const rows: Row[] = [...page.rows];
  let free = m.height - (page.header?.extra ?? 0) - extent(rows, s);
  let changed = false;
  // Sweep from the bottom first to redistribute short tails, then revisit affected neighbors.
  const move = (i: number) => {
    const a = rows[i];
    const b = rows[i + 1];
    if (first(a).c !== first(b).c) return;
    const room = free + a.height + b.height;
    const next = pair(a, b, s, m, room);
    if (!next) return;
    free = room - next[0].height - next[1].height;
    [rows[i], rows[i + 1]] = next;
    changed = true;
  };
  for (let i = rows.length - 2; i >= 0; i -= 1) move(i);
  for (let i = 0; i < rows.length - 1; i += 1) move(i);
  if (!changed) return page;
  const result = placePage(rows, s, page.n, page.header);
  const minGap = Math.max(m.min.minGap, Math.min(s.minGap, ...rows.map(gapOf)));
  result.spacing = { space: s.space, surahSpace: s.surahSpace, gap: s.gap, minGap };
  return quality(result, m).orphans > quality(page, m).orphans ? page : result;
}

// A short opening at the foot of a page has no more words to draw from.
// Distribute the remaining width between intact pairs after all breaks are final.
function spreadOpening(page: Page, m: Metrics): Page {
  if (m.s.lockSpace || !m.s.pagination.adaptiveHorizontalSpacing) return page;
  const { rows } = page;
  const end = lastWord(rows[rows.length - 1]);
  if (end.end && end.v === names[end.c - 1].versesCount) return page;
  const start = Math.max(0, rows.length - 2);
  const index = rows.findIndex((r, i) => i >= start && first(r).c === end.c && opening(first(r)));
  if (index < 0) return page;
  const spread = rows.map((row, i) => {
    const count = row.cells.length;
    const spare = m.width - row.used;
    if (i < index || count < 2 || spare < 0.001) return row;
    const extra = spare / (count - 1);
    const cells = row.cells.map((cell, k) => ({ ...cell, x: cell.x - k * extra }));
    return { ...row, cells, used: m.width };
  });
  return { ...page, rows: spread };
}

export default async function balanceLines(pages: Page[], m: Metrics, task: Task) {
  if (!m.adapt || m.s.justify !== 'Smart') return pages;
  const dedicated = separateOpening(m.s, first(m.rows[0]));
  const result: Page[] = [];
  let tick = Date.now();
  for (let i = 0; i < pages.length; i += 1) {
    task.signal.throwIfAborted();
    const page = pages[i];
    if (page.blank || (dedicated && i < 2)) result.push(page);
    else result.push(spreadOpening(page.rows.length < 2 ? page : refine(page, m), m));
    if (Date.now() - tick > 30) {
      task.progress(`Balancing rows · ${i + 1} / ${pages.length}`);
      // eslint-disable-next-line no-await-in-loop -- Allow cancellation between pages.
      await pause();
      tick = Date.now();
    }
  }
  return result;
}
