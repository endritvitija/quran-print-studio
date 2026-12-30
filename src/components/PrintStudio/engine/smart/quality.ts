import { first, opening, Page } from '../paginate';
import { compact, Settings } from '../settings';
import { ref } from '../source';

import { floors } from './fit';
import { lastWord, Metrics } from './measurements';

export interface Quality {
  score: number;
  splits: number;
  orphans: number;
  shortSplits: number;
  surahEndings: number;
  compression: number;
}
export const zero = (): Quality => ({
  score: 0,
  splits: 0,
  orphans: 0,
  shortSplits: 0,
  surahEndings: 0,
  compression: 0,
});

export function compression(page: Page, s: Settings): number {
  if (!page.spacing) return 0;
  const min = floors(s);
  const delta = (key: keyof typeof min) =>
    s[key] > min[key] ? (s[key] - page.spacing![key]) / (s[key] - min[key]) : 0;
  return Math.max(delta('space'), delta('gap'), delta('surahSpace')) + delta('minGap') * 0.24;
}

function continuation(page: Page, m: Metrics) {
  const q = { score: 0, orphans: 0 };
  const { rows } = page;
  const p = m.s.pagination;
  const { weights } = p;
  const head = first(rows[0]);
  const previous = m.at(head.index - 1);
  if (!previous || head.c !== previous.c) return q;

  if (!previous.end) {
    const count = rows.findIndex((r) => ref(first(r)) !== ref(head));
    const length = count < 0 ? rows.length : count;
    const tail = rows[0].cells.filter((c) => ref(c.word) === ref(head));
    const few = length === 1 && tail.length <= 2;
    if (few || length < p.minContinuationRows) {
      q.orphans = 1;
      if (p.preventOrphanRows) q.score += few ? weights.word : weights.continuation;
    }
  }
  const next = m.at(lastWord(rows[0]).index + 1);
  if (!next || next.c !== head.c) {
    q.orphans = 1;
    if (p.preventOrphanRows) q.score += weights.isolatedSurah;
  }
  return q;
}

function split(page: Page, m: Metrics) {
  const q = zero();
  const { rows } = page;
  const p = m.s.pagination;
  const { weights } = p;
  const last = lastWord(rows[rows.length - 1]);
  if (!last.end) {
    q.splits = 1;
    const fraction = m.ayahs.get(ref(last)) ?? Infinity;
    const band = weights.thresholds.filter((t) => fraction > t).length;
    if (p.keepAyahsTogether) q.score += weights.ayah[band] * (p.mode === 'readability' ? 1.8 : 1);
    if (p.preventOrphanRows && last.p <= 2) q.score += weights.continuation;
    if (p.keepAyahsTogether && fraction > 1) {
      const start = m.rowIndex(last.index - last.p + 1);
      const used = m.rowIndex(last.index) - (start ?? 0) + 1;
      const total = m.ayahRows.get(ref(last))!;
      q.score += 60 * Math.abs(used / total - 0.5);
    }
  }
  const fraction = m.surahs.get(last.c) ?? Infinity;
  if (fraction <= p.shortSurahThreshold) q.shortSplits = 1;
  if (p.keepShortSurahsTogether && fraction <= 1) {
    let factor = fraction <= 0.8 ? 0.45 : 0.1;
    if (fraction <= p.shortSurahThreshold) factor = fraction <= 0.25 ? 1.6 : 1;
    q.score += weights.shortSurah * factor;
  }
  if (opening(first(rows[rows.length - 1])) && p.preventOrphanRows) {
    q.score += weights.isolatedSurah;
  }
  return q;
}

function lineCost(page: Page, m: Metrics) {
  const { s } = m;
  const preferred = compact(s) ? s.preferredGap : s.minGap * 1.6;
  let total = 0;
  page.rows.forEach((row, i) => {
    const gap =
      (row.used - row.cells.reduce((sum, c) => sum + c.width, 0)) /
      Math.max(1, row.cells.length - 1);
    const next = page.rows[i + 1];
    const internal = next && !opening(first(next));
    const slack = Math.max(0, (internal ? 0.85 : 0.55) - row.used / m.width);
    total +=
      Math.min(12, Math.max(0, gap - preferred) ** 2 * 0.12) + (internal ? 350 : 65) * slack ** 2;
  });
  return total;
}

export function quality(page: Page, m: Metrics): Quality {
  if (page.blank) return zero();
  const { s } = m;
  const p = s.pagination;
  const { weights } = p;
  const last = lastWord(page.rows[page.rows.length - 1]);
  const next = m.at(last.index + 1);
  const fill = page.used / m.height;
  const endsSurah = next && last.c !== next.c;
  const q = next && !endsSurah ? split(page, m) : zero();
  const top = continuation(page, m);
  q.score += top.score;
  q.orphans = top.orphans;
  if (endsSurah) {
    q.surahEndings = 1;
    if (p.preferSurahEndings && fill >= p.preferredMinPageUtilization) {
      q.score -= weights.naturalEnding;
    }
  }
  if (next && !(endsSurah && s.start !== 'Continue')) {
    q.score +=
      weights.whitespace * Math.max(0, p.preferredMinPageUtilization - fill) ** 2 +
      180 * (1 - fill) ** 2;
  }
  q.compression = compression(page, s);
  q.score += weights.compression * q.compression ** 2 + lineCost(page, m);
  return q;
}
export function summarize(pages: Page[], m: Metrics): Quality {
  const total = zero();
  pages.forEach((page, i) => {
    const q = quality(page, m);
    (Object.keys(total) as (keyof Quality)[]).forEach((key) => {
      total[key] += q[key];
    });
    if (i) total.score += variation(pages[i - 1], page, m);
  });
  return total;
}
export function variation(a: Page, b: Page, m: Metrics): number {
  return (
    m.s.pagination.weights.variation * ((a.used - b.used) / m.height) ** 2 +
    30 * (compression(a, m.s) - compression(b, m.s)) ** 2
  );
}
