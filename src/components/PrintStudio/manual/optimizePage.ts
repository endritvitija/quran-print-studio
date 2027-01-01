/* eslint-disable react-func/max-lines-per-function, max-lines -- Page-local candidate generation and approval constraints. */
import type { Book } from '../engine/book';
import { candidate } from '../engine/optimizer';
import { Page } from '../engine/paginate';
import { compact, geometry, pt } from '../engine/settings';
import { floors } from '../engine/smart/fit';

import { draft, move, touch } from './actions';
import { fingerprint, status, withManual } from './apply';
import { ayah, content, end, patchFor, start, Style, styleFor } from './model';
import { Checks, pageChecks } from './pageChecks';

export interface FixResult {
  before: Checks;
  after: Checks;
  candidate?: Book;
  reason?: string;
  neighbor?: number;
  options: number[];
}

function protectedPage(book: Book, page: Page) {
  if (!page.rows.length) return 'This is an intentional blank page.';
  if (page.dedicated) return 'The centered opening layout is intentional.';
  const m = book.settings.manual;
  if (m && (patchFor(m, page)?.frozen || status(page, book.settings) === 'Approved')) {
    return 'This page is locked or approved. Unlock it before editing.';
  }
  if (m && content(page).some((w) => m.rows[w.index]?.locked)) {
    return 'A locked row fixes the layout. Unlock it to allow reflow.';
  }
  return undefined;
}

function canTransfer(book: Book, page: Page) {
  if (!page || protectedPage(book, page) || page.manual) return false;
  const m = book.settings.manual;
  return (
    !m ||
    !content(page).some(
      (w) =>
        m.words[w.index] ||
        m.rows[w.index] ||
        m.breaks[w.index] ||
        m.ayahs[ayah(w)] ||
        m.chapters[w.c],
    )
  );
}

function neighbors(book: Book, page: Page, checks: Checks) {
  if (
    !canTransfer(book, page) ||
    book.settings.mode === 'Original Mushaf' ||
    book.settings.lockWrap ||
    book.settings.lockSpace ||
    book.settings.start !== 'Continue'
  ) {
    return [];
  }
  const need =
    checks.issues.has('orphan') || checks.issues.has('under') || checks.issues.has('unsafe');
  return [-1, 1]
    .filter((dir) => {
      const split = dir < 0 ? start(page).p > 1 : !end(page)!.end;
      return (need || split) && canTransfer(book, book.pages[page.n - 1 + dir]);
    })
    .map((dir) => page.n + dir);
}

function variations(book: Book, page: Page, before: Checks) {
  const s = { ...styleFor(page, book.settings), ...page.spacing };
  const rules = s.pagination;
  const m = book.settings.manual;
  const manual = { ...m?.chapters[start(page).c], ...(m && patchFor(m, page)?.style) };
  const min = floors(s);
  const tight = candidate({ ...s, allowFonts: false, allowMargins: false }, 1);
  const vertical =
    !s.lockSpace &&
    (!rules.enabled || rules.adaptiveVerticalSpacing) &&
    manual.space === undefined &&
    !manual.vertical &&
    manual.offset === undefined;
  const horizontal =
    !s.lockSpace &&
    (!rules.enabled || rules.adaptiveHorizontalSpacing) &&
    s.mode !== 'Original Mushaf' &&
    !s.lockWrap &&
    (!rules.enabled || rules.adaptiveTranslationWrapping);
  const base: Style = {};
  if (before.issues.has('alignment') && !s.lockSurah) {
    if (!manual.titleAlign) base.titleAlign = manual.prayerAlign ?? 'Center';
    if (!manual.prayerAlign) base.prayerAlign = manual.titleAlign ?? 'Center';
  }
  const styles: { style: Style; recompose: boolean }[] = [{ style: base, recompose: false }];
  if (horizontal) {
    styles.push({ style: base, recompose: true });
    if (manual.minGap === undefined && manual.preferredGap === undefined) {
      const low = Math.max(tight.minGap, min.minGap);
      const high = Math.min(compact(s) ? s.preferredGap : s.maxGap, s.minGap * 1.4);
      [low, (low + s.minGap) / 2, high].forEach((minGap) => {
        if (minGap !== s.minGap) styles.push({ style: { ...base, minGap }, recompose: true });
      });
    }
    if (manual.maxGap === undefined && before.issues.has('words')) {
      const maxGap = Math.max(s.preferredGap, s.minGap + Math.max(3, s.minGap));
      if (maxGap < s.maxGap) styles.push({ style: { ...base, maxGap }, recompose: true });
    }
    if (manual.wrap === undefined && tight.wrap > s.wrap) {
      styles.push({ style: { ...base, wrap: tight.wrap }, recompose: true });
    }
  }
  if (vertical && (before.issues.has('dense') || before.issues.has('unsafe'))) {
    const fit: Style = { ...base };
    if (manual.gap === undefined && tight.gap < s.gap) fit.gap = Math.max(min.gap, tight.gap);
    if (manual.surahSpace === undefined && tight.surahSpace < s.surahSpace) {
      fit.surahSpace = Math.max(min.surahSpace, tight.surahSpace);
    }
    if (fit.gap !== undefined || fit.surahSpace !== undefined) {
      styles.push({ style: fit, recompose: horizontal });
    }
  }
  const minSpace = Math.max(min.space, tight.space);
  const cap = Math.min(manual.maxStretch ?? pt(1.5), s.space * 0.6);
  const targetSpace = (p: Page, current: number) => {
    const delta = (geometry(s).height * 0.95 - p.used) / Math.max(1, p.rows.length - 1);
    return Math.max(minSpace, Math.min(s.space + cap, current + delta));
  };
  return { styles, vertical, minSpace, targetSpace, space: s.space, height: geometry(s).height };
}

function acceptable(before: Checks, after: Checks) {
  return (
    !after.issues.has('unsafe') &&
    after.issues.size <= before.issues.size &&
    [...after.issues.keys()].every(
      (key) =>
        before.issues.has(key) ||
        (!['orphan', 'alignment', 'under'].includes(key) && !key.startsWith('split-')),
    )
  );
}

// Only withManual can produce an applicable proposal. It validates the drawing, measured
// lines, every source word in sequence and both boundaries against the original book.
export function autoFix(book: Book, page: Page, neighbor?: number): FixResult {
  const before = pageChecks(page, book.settings);
  const result: FixResult = { before, after: before, options: [] };
  const reason = protectedPage(book, page);
  if (reason) return { ...result, reason };
  if (!before.issues.size) {
    return { ...result, reason: 'The page already fits within the layout targets.' };
  }
  result.options = neighbors(book, page, before);
  if (neighbor && !result.options.includes(neighbor)) throw Error('This boundary is protected.');
  const other = neighbor ? book.pages[neighbor - 1] : undefined;
  const adjacent = other && pageChecks(other, book.settings);
  const { styles, vertical, minSpace, targetSpace, space, height } = variations(book, page, before);
  const dir = other ? other.n - page.n : 0;
  const split = dir < 0 ? start(page).p > 1 : !end(page)!.end;
  const moves = other ? [true, false] : [undefined];
  let best = before.score;
  moves.forEach((pull) => {
    const attempt = (style: Style, recompose: boolean) => {
      const m = draft(book);
      try {
        const patch = touch(m, page);
        Object.assign(patch.style, style);
        if (recompose) patch.recompose = true;
        if (pull !== undefined) {
          move(m, book, page, dir, pull, split ? 'Remaining Ayah' : 'Complete Ayah');
        }
        const next = withManual(book, m);
        if (next.pages.length !== book.pages.length) return undefined;
        const changed = next.pages[page.n - 1];
        const { settings } = book;
        if (
          (settings.mode === 'Fixed lines' || (compact(settings) && !settings.autoRows)) &&
          [changed, ...(other ? [next.pages[other.n - 1]] : [])].some(
            (p) =>
              p.rows.length > settings.rows ||
              (settings.strict &&
                settings.mode === 'Fixed lines' &&
                p.rows.length !== book.pages[p.n - 1].rows.length),
          )
        ) {
          return undefined;
        }
        const after = pageChecks(changed, next.settings);
        if (!acceptable(before, after) || after.score >= best - 0.1) return changed;
        if (other && adjacent) {
          const partner = pageChecks(next.pages[other.n - 1], next.settings);
          if (!acceptable(adjacent, partner) || partner.score > adjacent.score + 0.1) {
            return changed;
          }
        }
        if (
          next.pages.some(
            (p, i) =>
              p.n !== page.n &&
              p.n !== neighbor &&
              p !== book.pages[i] &&
              fingerprint(p, next.settings) !== fingerprint(book.pages[i], book.settings),
          )
        ) {
          return undefined;
        }
        best = after.score;
        result.after = after;
        result.candidate = next;
        result.neighbor = neighbor;
        return changed;
      } catch {
        // A trial can exceed the type area or violate a protected boundary.
        return undefined;
      }
    };
    styles.forEach(({ style, recompose }) => {
      let current = space;
      let trial = attempt(vertical ? { ...style, space } : style, recompose);
      if (vertical && !trial && minSpace < space) {
        current = minSpace;
        trial = attempt({ ...style, space: current }, recompose);
      }
      if (vertical && trial && (trial.used / height < 0.9 || trial.used / height > 0.98)) {
        const target = targetSpace(trial, current);
        if (Math.abs(target - current) > 0.001) attempt({ ...style, space: target }, recompose);
      }
    });
  });
  if (!result.candidate) {
    result.reason = other
      ? 'No safe move improves both pages. The original layout is unchanged.'
      : 'No better fit was found within the spacing limits and existing edits.';
  }
  return result;
}
