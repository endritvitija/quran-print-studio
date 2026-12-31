import { compose } from '../engine/compose';
import { headerMeter, runningHeader } from '../engine/header';
import { canvasMeasure } from '../engine/measure';
import { first, intro, Page, placePage, separateOpening } from '../engine/paginate';
import { checkSettings, compact, geometry, limits, pt, Settings } from '../engine/settings';

import type { Field } from './geometry';

export interface Minimum {
  width: number;
  height: number;
  openingFits?: (s: Settings) => boolean;
}

// The dedicated opening pages cannot spill onto a third page. A narrower
// measure can require more rows even when both individual dimensions are safe.
function checkOpenings(pages: Page[], base: Settings): (s: Settings) => boolean {
  const words = pages.map((page) => page.rows.flatMap((r) => r.cells.map((c) => c.word)));
  const cache = new Map<number, number>();
  cache.set(geometry(base).width, Math.max(...pages.map((p) => p.used)));
  return (s) => {
    const { width, height } = geometry(s);
    if (!cache.has(width)) {
      const required = words.map((group, i) => {
        const rows = compose(group, s, width, canvasMeasure(s));
        if ((s.mode === 'Fixed lines' || (compact(s) && !s.autoRows)) && rows.length > s.rows) {
          return Infinity;
        }
        const header = runningHeader(rows, s, i + 1, headerMeter(s));
        return placePage(rows, s, i + 1, header, true).used;
      });
      cache.set(width, Math.max(...required));
    }
    return cache.get(width)! <= height + 0.00001;
  };
}

// Inspect the measured cells once per book, never per pointer event.
export function measuredMinimum(pages: Page[], s: Settings): Minimum {
  const box = geometry(s);
  let width = 30;
  let height = 30;
  const original = s.mode === 'Original Mushaf';
  const opening = separateOpening(s, pages[0]?.rows[0]?.cells[0]?.word);
  pages.forEach((page) => {
    const fixed = original || (s.mode === 'Fixed lines' && s.strict);
    if (fixed || (opening && page.n <= 2)) height = Math.max(height, page.used);
    page.rows.forEach((row) => {
      height = Math.max(height, row.height + intro(s, first(row)) + (page.header?.extra ?? 0));
      if (original) width = Math.max(width, row.used);
      else {
        row.cells.forEach((cell) => {
          width = Math.max(width, cell.width);
        });
      }
    });
  });
  return {
    width: Math.min(width, box.width),
    height: Math.min(height, box.height),
    openingFits: opening ? checkOpenings(pages.slice(0, 2), s) : undefined,
  };
}

export function bounds(
  s: Settings,
  key: Field,
  min: Minimum,
): { low: number; high: number; reason: string } {
  const { width, height } = geometry(s);
  const horizontal = ['inner', 'outer', 'gutter'].includes(key);
  const frame = compact(s) && s.frame !== 'None' ? 6 : 0;
  const edge = Math.max(frame, s.border ? 4 : 0);
  const [lower, upper] = limits[key] ?? [0, 200];
  let low = edge;
  let high = s[key] + (horizontal ? width - min.width : height - min.height) / pt(1);
  let reason = horizontal ? 'Minimum content width reached' : 'Minimum content height reached';
  if (key === 'head') low = compact(s) ? 6 : 4;
  if (key === 'foot') low = 4;
  if (key === 'inner' || key === 'gutter') {
    const other = key === 'inner' ? s.gutter : s.inner;
    low = Math.max(edge - other, (Math.floor((s.outer - other) * 10 + 1e-7) + 1) / 10);
  }
  if (key === 'outer') {
    const maxOuter = (Math.ceil((s.inner + s.gutter) * 10 - 1e-7) - 1) / 10;
    if (maxOuter < high) {
      high = maxOuter;
      reason = 'Keep the binding margin wider than the outer margin';
    }
  }
  if (upper < high) reason = 'Maximum measurement reached';
  return {
    low: Math.max(lower, Math.ceil(low * 10 - 1e-7) / 10),
    high: Math.min(upper, Math.floor(high * 10 + 1e-7) / 10),
    reason,
  };
}

function fitOpening(
  s: Settings,
  target: Settings,
  keys: Field[],
  fits: (candidate: Settings) => boolean,
): Settings {
  let low = 0;
  let high = 1;
  let best = s;
  // Search along the pointer path, keeping a corner resize a single operation.
  for (let i = 0; i < 12; i += 1) {
    const fraction = (low + high) / 2;
    const trial = { ...s };
    keys.forEach((key) => {
      trial[key] = +(s[key] + (target[key] - s[key]) * fraction).toFixed(1);
    });
    if (fits(trial)) {
      best = trial;
      low = fraction;
    } else high = fraction;
  }
  checkSettings(best);
  return best;
}

export function constrain(
  s: Settings,
  values: Partial<Record<Field, number>>,
  min: Minimum,
): {
  settings: Settings;
  warning: string;
} {
  const settings = { ...s };
  let warning = '';
  const keys = Object.keys(values) as Field[];
  keys.forEach((key) => {
    const { low, high, reason } = bounds(s, key, min);
    const value = values[key]!;
    if (value < low) warning = `Minimum ${low} mm required`;
    if (value > high) warning = reason;
    settings[key] = Math.max(low, Math.min(high, value));
  });
  try {
    checkSettings(settings);
    geometry(settings);
    if (min.openingFits && !min.openingFits(settings)) {
      return {
        settings: fitOpening(s, settings, keys, min.openingFits),
        warning: 'Keep the opening verses on their own pages',
      };
    }
    return { settings, warning };
  } catch (error) {
    return { settings: s, warning: (error as Error).message };
  }
}
