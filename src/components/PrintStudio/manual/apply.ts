/* eslint-disable no-continue -- Skip blanks and already pinned source intervals. */
/* eslint-disable react-func/max-lines-per-function, max-lines -- Projection and complete source reconciliation. */
import type { Book } from '../engine/book';
import { draw } from '../engine/drawing';
import { headerMeter, runningHeader } from '../engine/header';
import { Page } from '../engine/paginate';
import { geometry, Settings } from '../engine/settings';
import { Word } from '../engine/source';

import { composePage } from './compose';
import {
  Manual,
  Patch,
  assertManual,
  ayah,
  content,
  digest,
  end,
  makePatch,
  span,
  start,
  Status,
  styleFor,
} from './model';

const sources = new WeakMap<Page[], Word[]>();
export function source(book: Book) {
  const { pages } = book.automatic ?? book;
  if (!sources.has(pages)) sources.set(pages, pages.flatMap(content));
  return sources.get(pages)!;
}
const fingerprints = new WeakMap<Page, Map<string, string>>();
export function fingerprint(p: Page, s: Settings) {
  const style = styleFor(p, s);
  const key = digest([
    style.arabic,
    style.latin,
    style.weight,
    style.color,
    style.arabicInk,
    style.headingInk,
    style.headerInk,
    style.footerInk,
    style.markerInk,
    style.borderInk,
    style.palette,
    style.primaryInk,
    style.secondaryInk,
    style.translationAlign,
    style.frame,
    style.borderWeight,
    style.divider,
    style.dividerInk,
    style.titleWeight,
    style.titleArabic,
    geometry(style, p.n),
  ]);
  const cache = fingerprints.get(p) ?? new Map();
  fingerprints.set(p, cache);
  if (!cache.has(key)) cache.set(key, digest([key, draw(p, style), content(p).map((w) => w.id)]));
  return cache.get(key)! as string;
}
export function status(p: Page, s: Settings): Status {
  const first = start(p);
  const record = s.manual?.reviews[first?.index];
  if (record) {
    return record.anchor === first.id && record.fingerprint === fingerprint(p, s)
      ? record.status
      : 'Needs review';
  }
  if (
    s.manual &&
    first &&
    Object.keys(s.manual.reviews).some((k) => +k > first.index && +k <= end(p)!.index)
  ) {
    return 'Needs review';
  }
  return p.manual ? 'Edited' : 'Unreviewed';
}
const computed = new WeakMap<Book, Map<string, Page>>();
export function projection(base: Book, s: Settings, signal?: AbortSignal): Book {
  const book = base.automatic ?? base;
  const m = s.manual!;
  if (!m) return { ...book, settings: s, automatic: book };
  assertManual(m);
  const words = source(book);
  const low = words[0].index;
  const high = words.at(-1)!.index;
  const at = (i: number) => words[i - low] as Word | undefined;
  const check = (index: number, anchor: string) => {
    if (at(index) && at(index)!.id !== anchor) {
      throw Error(`Source changed at ${anchor}. Check the saved anchors.`);
    }
  };
  m.notes.forEach((note) => check(note.index, note.anchor));
  Object.entries(m.reviews).forEach(([k, v]) => check(+k, v.anchor));
  const ranges = m.pages
    .filter((a) => a.end >= low && a.start <= high)
    .sort((a, b) => a.start - b.start);
  const memo = computed.get(book) ?? new Map<string, Page>();
  computed.set(book, memo);
  const pages: Page[] = [];
  function append(batch: Word[], patch: Patch, template?: Page) {
    const n = pages.length + 1;
    const rules = batch.map((w) => [
      m.words[w.index],
      m.rows[w.index],
      m.ayahs[ayah(w)],
      m.breaks[w.index],
    ]);
    const key = JSON.stringify([n, patch, m.chapters[batch[0].c], rules]);
    let result = memo.get(key);
    if (!result) {
      const identity = span(batch);
      if (
        identity.first !== patch.first ||
        identity.last !== patch.last ||
        identity.signature !== patch.signature
      ) {
        throw Error(
          `Source mismatch on page ${n} at ${patch.first}. Review the stored override before printing.`,
        );
      }
      result = composePage(batch, book.settings, m, patch, n, template);
      if (memo.size > 1200) memo.delete(memo.keys().next().value!);
      memo.set(key, result);
    }
    pages.push(result);
  }
  let index = 0;
  let cursor = low;
  function automatic(until: number) {
    while (cursor < until) {
      signal?.throwIfAborted();
      const p = book.pages[index];
      index += 1;
      if (!p) throw Error('Incomplete automatic source.');
      const n = pages.length + 1;
      if (p.blank) {
        if (n === p.n) pages.push(p);
        continue;
      }
      const after = end(p)!.index + 1;
      if (after <= cursor) continue;
      const stop = Math.min(after, until);
      const full = cursor === start(p).index && stop === after;
      const chapter = m.chapters[at(cursor)!.c];
      if (full && !chapter) {
        if (n === p.n) pages.push(p);
        else {
          const header = runningHeader(p.rows, book.settings, n, headerMeter(book.settings));
          if (header.extra > (p.header?.extra ?? 0)) {
            throw Error(`Page ${n} needs more header space after reflow.`);
          }
          pages.push({ ...p, n, header });
        }
      } else {
        const batch = words.slice(cursor - low, stop - low);
        append(batch, makePatch(p, batch), full ? p : undefined);
      }
      cursor = stop;
      if (stop < after) index -= 1;
    }
  }
  ranges.forEach((p) => {
    signal?.throwIfAborted();
    if (p.start < low || p.end > high) {
      throw Error(
        `The range cuts through the corrected page at ${p.first}. Expand the preview or export generated pages.`,
      );
    }
    automatic(p.start);
    const original = book.pages[index];
    const template =
      original && start(original)?.index === p.start && end(original)?.index === p.end
        ? original
        : undefined;
    append(words.slice(p.start - low, p.end - low + 1), p, template);
    cursor = p.end + 1;
    while (index < book.pages.length && (end(book.pages[index])?.index ?? Infinity) < cursor) {
      index += 1;
    }
  });
  automatic(high + 1);
  const warnings = book.report.warnings.filter((v) => pages[v.n - 1] === book.pages[v.n - 1]);
  let count = 0;
  pages.forEach((p, i) => {
    if (!p.rows.length) return;
    const head = start(p);
    const tail = end(p)!;
    if (
      (m.ayahs[ayah(head)]?.before && head.p === 1 && head.index > 0) ||
      (!tail.end && m.ayahs[ayah(tail)]?.together) ||
      (tail.end && m.ayahs[ayah(tail)]?.after && tail.index < 77428)
    ) {
      throw Error(
        `An Ayah protection conflicts with page ${p.n}. Move the boundary or allow continuation.`,
      );
    }
    p.rows.forEach((row) =>
      row.cells.forEach((cell) => {
        const word = words[count];
        count += 1;
        if (word !== cell.word || word.id !== cell.word.id) {
          throw Error(`Content order changed near ${cell.word.id}. Edit rejected.`);
        }
      }),
    );
    if (book.pages[i] !== p) {
      if (!tail.end) {
        warnings.push({
          n: p.n,
          id: tail.id,
          message: `Ayah ${tail.c}:${tail.v} continues on the next page.`,
        });
      }
      if (
        [pages[i - 1], pages[i + 1]].some(
          (other) =>
            other &&
            (['size', 'translation'] as const).some(
              (k) => Math.abs(styleFor(p, s)[k] / styleFor(other, s)[k] - 1) > 0.1,
            ),
        )
      ) {
        warnings.push({
          n: p.n,
          id: head.id,
          message: 'Typography differs by more than 10% from a neighboring page.',
        });
      }
    }
  });
  if (count !== words.length) throw Error('Manual layout lost source words.');
  return {
    ...book,
    automatic: book,
    settings: s,
    pages,
    report: { count, warnings },
    pagination: pages.some((p) => p.manual) ? undefined : book.pagination,
  };
}
export function withManual(book: Book, manual: Manual) {
  return projection(book, { ...book.settings, manual });
}
