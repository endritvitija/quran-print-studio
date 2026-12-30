import type { Row } from '../compose';
import { runningHeader } from '../header';
import type { Measure } from '../measure';
import { first, intro, Page, PageSpacing, placePage } from '../paginate';
import { compact, geometry, pt, separator, Settings } from '../settings';

export function floors(s: Settings): PageSpacing {
  const p = s.pagination;
  const lower = (value: number, mm: number, allowed: boolean) =>
    p.enabled && allowed ? Math.min(value, pt(mm)) : value;
  return {
    minGap: lower(s.minGap, p.minWordGap, p.adaptiveHorizontalSpacing && !s.lockSpace),
    space: lower(s.space, p.minRowGap, p.adaptiveVerticalSpacing && !s.lockSpace),
    gap: lower(s.gap, p.minTranslationGap, p.adaptiveVerticalSpacing && !s.lockGap),
    surahSpace: lower(s.surahSpace, p.minSurahGap, p.adaptiveVerticalSpacing && !s.lockSurah),
  };
}

export const extent = (rows: Row[], s: Settings): number =>
  rows.reduce(
    (sum, row, i) => sum + row.height + intro(s, first(row)) + (i ? s.space + separator(s) : 0),
    0,
  );

function interpolate(s: Settings, min: PageSpacing, fraction: number) {
  const reduction = fraction * (s.gap - min.gap);
  return {
    minGap: s.minGap,
    space: s.space - fraction * (s.space - min.space),
    gap: s.gap - reduction,
    surahSpace: s.surahSpace - fraction * (s.surahSpace - min.surahSpace),
  };
}

// Only reclaim the precise deficit. Reductions apply to every eligible gap on the page.
export function fitPage(
  rows: Row[],
  s: Settings,
  meter: Measure | undefined,
  min: PageSpacing,
  n: number,
): Page | undefined {
  if (
    !rows.length ||
    ((s.mode === 'Fixed lines' || (compact(s) && !s.autoRows)) && rows.length > s.rows)
  ) {
    return undefined;
  }
  const { height } = geometry(s);
  const base = extent(rows, s);
  const saving =
    (rows.length - 1) * (s.space - min.space) +
    rows.length * (s.gap - min.gap) +
    rows.filter((row) => intro(s, first(row))).length * (s.surahSpace - min.surahSpace);
  if (base - saving > height + 0.001) return undefined;
  const header = meter ? runningHeader(rows, s, n, meter) : undefined;
  const deficit = base + (header?.extra ?? 0) - height;
  if (deficit > saving + 0.001) return undefined;
  const fraction = saving > 0 ? Math.min(1, Math.max(0, deficit / saving)) : 0;
  const spacing = interpolate(s, min, fraction);
  const reduction = s.gap - spacing.gap;
  const fitted = reduction
    ? rows.map((row) => ({
        ...row,
        translationY: row.translationY - reduction,
        height: row.height - reduction,
      }))
    : rows;
  const page = placePage(fitted, { ...s, ...spacing }, n, header);
  return { ...page, spacing };
}
