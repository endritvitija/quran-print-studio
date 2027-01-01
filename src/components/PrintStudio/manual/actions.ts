/* eslint-disable no-param-reassign -- Mutate only an isolated editable transaction. */
/* eslint-disable max-lines, react-func/max-lines-per-function -- Layout operations only change boundaries in source order. */
import type { Book } from '../engine/book';
import { first, Page, Placed } from '../engine/paginate';
import { pt, Settings } from '../engine/settings';
import { names, Word } from '../engine/source';

import { fingerprint, source, withManual } from './apply';
import { composePage, freeze } from './compose';
import {
  ayah,
  content,
  empty,
  end,
  Lock,
  makePatch,
  Manual,
  patchFor,
  RowStyle,
  span,
  start,
  Status,
  Style,
} from './model';

export function draft(book: Book): Manual {
  const m = book.settings.manual ?? empty();
  return {
    ...m,
    pages: m.pages.map((p) => ({ ...p, style: { ...p.style } })),
    rows: { ...m.rows },
    words: { ...m.words },
    ayahs: { ...m.ayahs },
    breaks: { ...m.breaks },
    chapters: { ...m.chapters },
    reviews: { ...m.reviews },
    notes: [...m.notes],
  };
}
export function touch(m: Manual, page: Page, allowLock = false) {
  if (!page || page.blank) throw Error('Select a generated page with text.');
  let p = patchFor(m, page);
  if (!p) {
    p = makePatch(page);
    m.pages.push(p);
  }
  if (p.frozen && !allowLock) {
    throw Error(`Page ${page.n} has a locked layout. Unlock it first.`);
  }
  return p;
}
export function review(m: Manual, page: Page, s: Settings, status: Status) {
  const w = start(page);
  m.reviews[w.index] = { status, anchor: w.id, fingerprint: fingerprint(page, s) };
}
export function lock(m: Manual, page: Page, s: Settings, mode?: Lock) {
  const p = touch(m, page, true);
  p.lock = mode;
  p.frozen = mode === 'Layout' || mode === 'Full' ? freeze(page, s) : undefined;
}
export function rowChange(m: Manual, p: Page, row: Placed, patch?: Partial<RowStyle>) {
  touch(m, p);
  const i = first(row).index;
  if (m.rows[i]?.locked && patch?.locked !== false) {
    throw Error('Unlock this row before adjusting it.');
  }
  if (patch) m.rows[i] = { ...m.rows[i], end: row.cells.at(-1)!.word.index, ...patch };
  else delete m.rows[i];
}
export function lineBreak(m: Manual, p: Page, index: number, mode?: 'Fixed' | 'Locked') {
  touch(m, p);
  if (m.breaks[index] === 'Locked' && mode !== 'Fixed') {
    throw Error('Unlock this line break first.');
  }
  if (index <= start(p).index || index > end(p)!.index) {
    throw Error('Choose a boundary inside the page.');
  }
  const row = p.rows.find((r) => first(r).index < index && r.cells.at(-1)!.word.index >= index);
  if (row) {
    const k = first(row).index;
    if (m.rows[k]?.locked) throw Error('Unlock this row before splitting it.');
    if (m.rows[k]) m.rows[k] = { ...m.rows[k], end: index - 1 };
  }
  if (mode) m.breaks[index] = mode;
  else delete m.breaks[index];
}
export function shiftWord(m: Manual, p: Page, word: Word, direction: number, merge = false) {
  touch(m, p);
  const k = p.rows.findIndex((r) => r.cells.some((c) => c.word.index === word.index));
  const a = p.rows[Math.min(k, k + direction)];
  const b = p.rows[Math.max(k, k + direction)];
  if (!a || !b || first(a).c !== first(b).c) {
    throw Error('Select an adjacent row in the same Surah.');
  }
  const x = first(a).index;
  const y = first(b).index;
  const z = b.cells.at(-1)!.word.index;
  const cut = merge ? z + 1 : word.index + (direction < 0 ? 1 : 0);
  if (m.rows[x]?.locked || m.rows[y]?.locked || m.breaks[y] === 'Locked') {
    throw Error('Unlock this row or line break first.');
  }
  const after = m.rows[y];
  delete m.rows[y];
  delete m.breaks[y];
  if (cut > x) m.rows[x] = { ...m.rows[x], end: cut - 1 };
  if (cut <= z) m.rows[cut] = { ...after, end: z };
}
export function insertPage(m: Manual, p: Page, at: number) {
  const patch = touch(m, p);
  if (patch.lock || (patch.pageBreak === 'Locked' && at === patch.start)) {
    throw Error(`Unlock page ${p.n} or its break first.`);
  }
  if (at === patch.start) {
    patch.pageBreak = 'Fixed';
    return;
  }
  if (at <= patch.start || at > patch.end) throw Error('Choose a word inside the page.');
  const words = content(p);
  const cut = at - patch.start;
  const crossing = p.rows.find((r) => first(r).index < at && r.cells.at(-1)!.word.index >= at);
  if (crossing && m.rows[first(crossing).index]) {
    const k = first(crossing).index;
    if (m.rows[k].locked) throw Error('Unlock the row before inserting a page break.');
    m.rows[k] = { ...m.rows[k], end: at - 1 };
  }
  const next = {
    ...patch,
    ...span(words.slice(cut)),
    pageBreak: 'Fixed' as const,
    style: { ...patch.style },
  };
  Object.assign(patch, span(words.slice(0, cut)));
  m.pages.push(next);
}
export function removePage(m: Manual, book: Book, p: Page) {
  const patch = touch(m, p);
  if (patch.pageBreak === 'Locked' || patch.lock) throw Error('Unlock the break and page first.');
  const prior = book.pages[p.n - 2];
  const before = prior && patchFor(m, prior);
  if (before && before.original === patch.original && !before.lock) {
    Object.assign(before, span([...content(prior), ...content(p)]));
    m.pages = m.pages.filter((v) => v !== patch);
  } else delete patch.pageBreak;
}
export const pullOptions = [
  'One word',
  'One row',
  'Complete Ayah',
  'Remaining Ayah',
  'Remaining Surah',
];
export const pushOptions = ['One word', 'One row', 'Complete Ayah', 'Selected content'];
export function boundary(p: Page, q: Page, fromEnd: boolean, unit: string, w?: Word) {
  const row = fromEnd ? p.rows.at(-1)! : p.rows[0];
  const head = first(row);
  const last = row.cells.at(-1)!.word;
  const words = content(p);
  const adjacent = fromEnd ? start(q) : end(q)!;
  const edge = fromEnd ? last : head;
  if (unit === 'Selected content' && w) return w.index + (fromEnd ? 0 : 1);
  if (unit === 'One word') return edge.index + (fromEnd ? 0 : 1);
  if (unit === 'One row') return fromEnd ? head.index : last.index + 1;
  const surah = unit === 'Remaining Surah';
  if (
    unit.startsWith('Remaining') &&
    (surah ? edge.c !== adjacent.c : ayah(edge) !== ayah(adjacent))
  ) {
    throw Error('No continuation at this boundary.');
  }
  const part = words.filter((v) => (surah ? v.c === edge.c : ayah(v) === ayah(edge)));
  const a = part[0];
  const b = part.at(-1)!;
  if (unit === 'Complete Ayah' && (a.p !== 1 || !b.end)) {
    throw Error('This Ayah is split. Choose Remaining Ayah or select the complete Ayah.');
  }
  if (
    fromEnd
      ? a.p !== 1 || (surah && a.v !== 1)
      : !b.end || (surah && b.v !== names[b.c - 1].versesCount)
  ) {
    throw Error('This passage extends beyond the neighboring page. Expand the range.');
  }
  return fromEnd ? a.index : b.index + 1;
}
export function transfer(m: Manual, left: Page, right: Page, cut: number) {
  if (!left || !right || left.blank || right.blank || left.n + 1 !== right.n) {
    throw Error('Generate both neighboring pages first.');
  }
  const a = touch(m, left);
  const b = touch(m, right);
  if (a.lock || b.lock || b.pageBreak) {
    throw Error(
      `Pages ${left.n}–${right.n} have a protected boundary. Unlock it or remove the break.`,
    );
  }
  const seq = [...content(left), ...content(right)];
  const i = cut - seq[0].index;
  if (i <= 0 || i >= seq.length) {
    throw Error('The move would empty a page or cross the next boundary. Expand the reflow range.');
  }
  if (
    seq.some(
      (w) =>
        m.rows[w.index]?.locked &&
        ((w.index < cut && m.rows[w.index].end >= cut) ||
          (w.index >= Math.min(cut, b.start) && w.index < Math.max(cut, b.start))),
    )
  ) {
    throw Error('Unlock the affected row before moving content.');
  }
  Object.assign(a, span(seq.slice(0, i)));
  Object.assign(b, span(seq.slice(i)));
}
export function move(
  m: Manual,
  book: Book,
  p: Page,
  dir: number,
  pull: boolean,
  unit: string,
  w?: Word,
) {
  const q = book.pages[p.n - 1 + dir];
  if (!q || q.blank) throw Error('Expand the preview to include the neighboring page.');
  const cut = boundary(pull ? q : p, pull ? p : q, pull ? dir < 0 : dir > 0, unit, w);
  transfer(m, dir > 0 ? p : q, dir > 0 ? q : p, cut);
}
export function verseMove(m: Manual, book: Book, page: Page, w: Word, dir: number) {
  const words = source(book);
  const a = ayah(w);
  const b = words.slice(a - words[0].index).find((v) => v.end);
  if (!b || ayah(b) !== a) throw Error('Generate the complete Ayah first.');
  const prev = book.pages[page.n - 2];
  const next = book.pages[page.n];
  if (dir < 0) transfer(m, prev, page, b.index + 1);
  else if (dir > 0) transfer(m, page, next, a);
  else if (a < start(page).index) transfer(m, prev, page, a);
  else if (b.index > end(page)!.index) transfer(m, page, next, b.index + 1);
  else touch(m, page);
  m.ayahs[a] = { ...m.ayahs[a], together: true };
}
export function resetPages(m: Manual, pages: Page[]) {
  pages
    .filter((p) => !p.blank)
    .forEach((p) => {
      const patch = patchFor(m, p);
      if (patch?.lock || patch?.pageBreak === 'Locked') {
        throw Error(`Unlock page ${p.n} before resetting.`);
      }
      m.pages = m.pages.filter((v) => v !== patch);
      content(p).forEach((w) => {
        if (m.breaks[w.index] === 'Locked' || m.rows[w.index]?.locked) {
          throw Error(`Unlock the row or break at ${w.id} first.`);
        }
        delete m.words[w.index];
        delete m.rows[w.index];
        delete m.breaks[w.index];
        delete m.ayahs[ayah(w)];
      });
    });
}
export function optimized(book: Book, page: Page, goal: string) {
  const local = page.local ?? book.settings;
  const fit = goal.startsWith('Fit ');
  let failure = '';
  const attempts: Style[] = [
    {},
    { wrap: Math.min(110, local.wrap + 20), minGap: Math.min(local.minGap, pt(1)) },
    {
      minGap: Math.min(2, local.minGap),
      space: Math.min(local.space, pt(1)),
      gap: Math.min(local.gap, 1),
      surahSpace: Math.min(local.surahSpace, 2),
    },
    { space: 1, minGap: 1, gap: 0, surahSpace: 0, prayerBottom: 0, prayerTop: 0 },
  ];
  for (let i = 0; i < attempts.length; i += 1) {
    const m = draft(book);
    const p = touch(m, page);
    p.recompose = goal === 'Improve word distribution' || i > 0;
    if (fit) move(m, book, page, 1, true, goal.slice(4));
    if (goal === 'Restore preferred spacing') {
      ['minGap', 'gap', 'space', 'surahSpace', 'preferredGap', 'maxGap'].forEach((k) =>
        Reflect.deleteProperty(p.style, k),
      );
    } else if (!fit && goal !== 'Improve word distribution') {
      p.style.vertical = goal === 'Balance row spacing' ? 'Smart' : 'Even';
      if (goal === 'Prevent orphan rows' && book.pages[page.n]?.rows.length === 1) {
        move(m, book, page, 1, false, 'One row');
      }
    }
    Object.assign(p.style, attempts[i]);
    try {
      return withManual(book, m);
    } catch (e) {
      failure = (e as Error).message;
    }
  }
  throw Error(failure);
}
// Preserve both outside endpoints. Only shorten a page after measured overflow.
export function reflow(book: Book, m: Manual, page: Page, dir: number, count: number) {
  const window = Array.from(
    { length: count },
    (unused, i) => book.pages[page.n - 1 + i * dir],
  ).filter(Boolean);
  const words = source(book);
  let cursor = dir > 0 ? start(page).index : end(page)!.index;
  const limit = dir > 0 ? end(window.at(-1)!)!.index : start(window.at(-1)!).index;
  window.forEach((p, i) => {
    const patch = touch(m, p);
    if (patch.lock || (i && patch.pageBreak)) {
      throw Error(`Local reflow stops at protected page ${p.n}.`);
    }
    let last = dir > 0 ? end(p)!.index : start(p).index;
    if (i === window.length - 1) last = limit;
    let failure = '';
    while ((last - cursor) * dir >= 0) {
      const batch = words.slice(
        Math.min(cursor, last) - words[0].index,
        Math.max(cursor, last) - words[0].index + 1,
      );
      Object.assign(patch, span(batch));
      try {
        composePage(batch, book.settings, m, patch, p.n);
        cursor = last + dir;
        return;
      } catch (e) {
        failure = (e as Error).message;
        if (i === window.length - 1) break;
        last -= dir;
      }
    }
    throw Error(`${failure} Reflow needs a wider range than pages ${page.n}–${window.at(-1)!.n}.`);
  });
}
