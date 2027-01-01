import { arabicSurahName, surahCaption } from './engine/labels';
import { first, opening, Page } from './engine/paginate';
import { Settings, geometry } from './engine/settings';
import { names, ref } from './engine/source';
import type { Issue } from './engine/validate';
import { status } from './manual/apply';
import { patchFor } from './manual/model';

import divisions from '@/data/juz-to-chapter-verse-mappings.json';

export const filters = [
  'All generated pages',
  'Warnings',
  'Errors',
  'Split ayahs',
  'Orphan rows',
  'Below target',
  'Surah openings',
  'Manually edited',
  'Locked',
  'Unreviewed',
  'Reviewed',
  'Approved',
  'Needs review',
  'Open notes',
];
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '')
    .replace(/^(al|el)/, '');
export interface Target {
  page?: number;
  ayah?: number;
}
// eslint-disable-next-line react-func/max-lines-per-function -- Keep dependent checks and event handlers in one scope.
export function search(text: string, s: Settings) {
  const q = text.trim();
  const result: { label: string; target: Target }[] = [];
  if (!q) return result;
  const pg = q.match(/^(?:(?:page|faqe|p)\s*)?(\d+)$/i);
  if (pg && +pg[1] > 0) result.push({ label: `Page ${Number(pg[1])}`, target: { page: +pg[1] } });
  const ay = q.match(/^(\d+)\s*:\s*(\d+)$/);
  if (ay && +ay[2] > 0 && names[+ay[1] - 1]?.versesCount >= +ay[2]) {
    result.push({
      label: `${surahCaption(s, +ay[1])} · ${q}`,
      target: { ayah: +ay[1] * 1000 + +ay[2] },
    });
  }
  const part = q.match(/^(?:juz|xhuz[i']?|xhuz'i)\s*(\d+)$/i);
  if (part && +part[1] > 0 && +part[1] <= 30) {
    const [c, span] = Object.entries(Object.values(divisions)[+part[1] - 1])[0];
    result.push({
      label: `Xhuzi ${Number(part[1])}`,
      target: { ayah: +c * 1000 + +String(span).split('-')[0] },
    });
  }
  const needle = normalize(q);
  if (!ay && !part) {
    names.forEach((n, i) => {
      const label = surahCaption(s, i + 1);
      if (
        String(i + 1) === q ||
        (!pg &&
          needle &&
          [label, n.transliteratedName, n.translatedName, arabicSurahName(i + 1)].some((name) =>
            normalize(name).includes(needle),
          ))
      ) {
        result.push({ label, target: { ayah: (i + 1) * 1000 + 1 } });
      }
    });
  }
  return result;
}
export function locate(pages: Page[], target: Target) {
  if (target.page) return pages.findIndex((p) => p.n === target.page);
  return pages.findIndex(
    (p) =>
      p.rows.length &&
      ref(first(p.rows[0])) <= target.ayah! &&
      ref(p.rows.at(-1)!.cells.at(-1)!.word) >= target.ayah!,
  );
}
// eslint-disable-next-line react-func/max-lines-per-function -- All generated page filters share one pass.
export function categorize(pages: Page[], s: Settings, problems: Issue[], error: string) {
  const warnings = new Set(problems.map((i) => i.n));
  const errorPage = Number(error.match(/page (\d+)/i)?.[1]);
  const { height } = geometry(s);
  // eslint-disable-next-line react-func/max-lines-per-function -- Index the view and review flags together.
  return pages.map((page, i) => {
    const { rows, n } = page;
    const head = rows[0] && first(rows[0]);
    const end = rows.at(-1)?.cells.at(-1)?.word;
    const prev = pages[i - 1]?.rows.at(-1)?.cells.at(-1)?.word;
    const continues = head && prev && head.c === prev.c;
    const length = head ? rows.findIndex((r) => ref(first(r)) !== ref(head)) : 0;
    const orphan =
      continues &&
      ((!prev.end && (length === -1 ? rows.length : length) < s.pagination.minContinuationRows) ||
        rows.length === 1 ||
        first(rows[1]).c !== head.c);
    const review = status(page, s);
    const locked = !!s.manual && !!patchFor(s.manual, page)?.lock;
    const noted =
      !!head &&
      !!s.manual?.notes.some(
        (note) => !note.resolved && note.index >= head.index && note.index <= end!.index,
      );
    return {
      review,
      locked,
      noted,
      page,
      i,
      flags: [
        true,
        warnings.has(n),
        errorPage === n,
        !!end && !end.end,
        !!orphan,
        page.used / (page.local ? geometry(page.local).height : height) <
          s.pagination.preferredMinPageUtilization,
        rows.some((r) => opening(first(r))),
        !!page.manual,
        locked,
        review === 'Unreviewed',
        review === 'Reviewed',
        review === 'Approved',
        review === 'Needs review',
        noted,
      ],
    };
  });
}
