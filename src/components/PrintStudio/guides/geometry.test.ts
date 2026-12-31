import { expect, it } from 'vitest';

import { defaults, geometry, pageDefaults, pt, traditionalPreset } from '../engine/settings';

import { bounds, constrain } from './constraints';
import { coordinates, dragValues, handles, increment, snap } from './geometry';

const s = { ...defaults, inner: 15, outer: 11, gutter: 5 };
const minimum = { width: pt(70), height: pt(90) };
const start = { x: 11, y: 12 };

it.each([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2])('preserves 5 mm with offsets and zoom %s', (zoom) => {
  const box = geometry({ ...s, bleed: 3 });
  const rect = { left: -70, top: -130, width: 728 * zoom, height: 1024 * zoom };
  const a = coordinates({ clientX: 120, clientY: 12 }, rect, box);
  const b = coordinates({ clientX: 120 + 20 * zoom, clientY: 12 + 20 * zoom }, rect, box);
  expect(b.x - a.x).toBeCloseTo(5);
  expect(b.y - a.y).toBeCloseTo(5);
  const top = handles(s, box)[0];
  expect(dragValues(top, s, a, b, 0.5)).toEqual({ top: 17 });
});

it.each(['ISO B5', 'A4', 'A5', 'Custom'] as const)(
  'respects %s trim, bleed and header gaps',
  (format) => {
    const paper = { ...s, ...pageDefaults(format), landscape: true, bleed: 4 };
    const box = geometry(paper);
    const guides = handles(paper, box);
    const at = (key: string) => guides.find((g) => g.id === key)!.lines[0].position * box.h;
    expect(at('top')).toBeCloseTo(box.headerTop);
    expect(at('bottom')).toBeCloseTo(box.headerTop + box.frameHeight);
    expect(at('head')).toBeCloseTo(box.y);
    expect(at('foot')).toBeCloseTo(box.y + box.height);
    expect(box.h).toBeCloseTo(pt(paper.width + 8));
  },
);

it.each([
  [true, 1, true],
  [true, 2, false],
  [false, 1, false],
  [false, 2, true],
] as const)('maps rtl=%s physical page %s to left=%s', (rtl, n, left) => {
  const settings = { ...s, rtl, firstPage: 78 };
  const box = geometry(settings, n);
  const lines = handles(settings, box);
  const delta = (key: string, dx: number, dy = 0) =>
    dragValues(
      lines.find((g) => g.id === key)!,
      settings,
      start,
      { x: start.x + dx, y: start.y + dy },
      0.5,
    );
  expect(box.innerRight).toBe(left);
  expect(delta('inner', left ? -2 : 2)).toEqual({ inner: 17 });
  expect(delta('outer', left ? 2 : -2)).toEqual({ outer: 13 });
  expect(delta('gutter', left ? -2 : 2)).toEqual({ gutter: 7 });
  expect(delta('top-left', 1, 2)).toEqual({ top: 14, [left ? 'outer' : 'inner']: left ? 12 : 16 });
  expect(delta('bottom-right', -1, -2)).toEqual({
    bottom: 16,
    [left ? 'inner' : 'outer']: left ? 16 : 12,
  });
  expect(delta('head', 0, 1)).toEqual({ head: 7 });
  expect(delta('foot', 0, -1)).toEqual({ foot: 8 });
});

it('honors facing placement and non-mirrored binding and omits inactive guides', () => {
  expect(geometry(s, 1, false).innerRight).toBe(false);
  expect(geometry({ ...s, duplex: false }, 1, false).innerRight).toBe(true);
  const plain = { ...s, running: false, juz: false, number: 'Off', gutter: 0 };
  expect(handles(plain, geometry(plain)).map((h) => h.id)).toEqual([
    'top',
    'bottom',
    'outer',
    'inner',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ]);
});

it('rounds to the requested precision without changing off-grid values on click', () => {
  expect(increment({ altKey: true, shiftKey: true })).toBe(0.1);
  expect(increment({ altKey: false, shiftKey: true })).toBe(1);
  expect(snap(12.299999, 0.1)).toBe(12.3);
  expect(snap(12.3, 0.5)).toBe(12.5);
  expect(dragValues(handles(s, geometry(s))[0], { ...s, top: 12.3 }, start, start, 0.5)).toEqual(
    {},
  );
});

it('protects binding, type, measured content, frames, headers and footers', () => {
  expect(bounds(s, 'outer', minimum).high).toBe(19.9);
  expect(bounds(s, 'inner', minimum).low).toBe(6.1);
  expect(constrain(s, { gutter: -2 }, minimum).settings.gutter).toBe(0);
  expect(constrain(s, { head: 0 }, minimum).settings.head).toBe(4);
  expect(constrain(s, { foot: 0 }, minimum).settings.foot).toBe(4);
  expect(constrain(traditionalPreset, { head: 0, top: 0 }, minimum).settings).toMatchObject({
    top: 6,
    head: 6,
  });
  const { settings, warning } = constrain(s, { top: 600, inner: 600 }, minimum);
  expect(warning).toContain('Minimum content');
  expect(geometry(settings).height).toBeCloseTo(minimum.height);
  expect(geometry(settings).width).toBeCloseTo(minimum.width);
  expect(settings.size).toBe(s.size);
});

it('limits a two-axis drag when the new opening lines would overflow', () => {
  const openingFits = (trial: typeof s) => trial.inner + trial.top <= 37;
  const result = constrain(s, { inner: 35, top: 32 }, { ...minimum, openingFits });
  expect(result.settings).toMatchObject({ inner: 20, top: 17, gutter: 5 });
  expect(result.warning).toContain('opening');
});
