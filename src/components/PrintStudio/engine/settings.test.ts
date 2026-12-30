import { it, expect } from 'vitest';

import { traditionalPreset as s, checkSettings, geometry, pt, upgradeSettings } from './settings';

it('requires a wider binding edge while keeping legacy presets editable', () => {
  const saved = { ...s, inner: 8, outer: 10, gutter: 2 };
  expect(upgradeSettings(saved)).toEqual(saved);
  expect(() => checkSettings(saved)).toThrow(/inner margin/);
  expect(() => checkSettings({ ...saved, gutter: 1 })).toThrow(/inner margin/);
  expect(() => checkSettings({ ...saved, gutter: 3 })).not.toThrow();
});

it('adds 2 mm beside each active plain label band without moving the margins', () => {
  const plain = upgradeSettings({ ...s, frame: 'None', bleed: 3 });
  const { y, height, headerTop, frameHeight } = geometry(plain);
  expect(headerTop).toBeCloseTo(pt(plain.bleed + plain.top));
  expect(frameHeight).toBeCloseTo(pt(plain.height - plain.top - plain.bottom));
  expect(y - headerTop).toBeCloseTo(pt(plain.head + 2));
  expect(headerTop + frameHeight - (y + height)).toBeCloseTo(pt(plain.foot + 2));
  expect(geometry({ ...plain, running: false }).y).toBeCloseTo(y);
  expect(geometry({ ...plain, juz: false }).y).toBeCloseTo(y);
  expect(geometry({ ...plain, running: false, juz: false }).y).toBeCloseTo(y - pt(2));
  expect(geometry({ ...plain, number: 'Off' }).height).toBeCloseTo(height + pt(2));
  expect(geometry(s).height).toBeCloseTo(pt(s.height - s.top - s.bottom - s.head - s.foot));
});

it('uses the binding margins for the outer frame and rejects unsafe settings', () => {
  checkSettings(s);
  expect(geometry(s).width).toBeCloseTo(pt(152));
  expect(() => checkSettings({ ...s, outer: 3 })).toThrow(/frame/);
  expect(() => checkSettings({ ...s, preferredGap: 10 })).toThrow(/gap/);
  expect(() => checkSettings({ ...s, palette: 'Custom', secondaryInk: '#eeeeee' })).toThrow(
    /contrast/,
  );
  expect(() => checkSettings({ ...s, dividerInk: 'url(#bad)' })).toThrow(/dividerInk/);
});

it('rejects invalid name overrides and fractional starting numbers', () => {
  expect(() => checkSettings({ ...s, surahNames: { 115: 'Invalid' } })).toThrow(/names/);
  expect(() => checkSettings({ ...s, xhuzNames: { 1: 'X'.repeat(41) } })).toThrow(/names/);
  expect(() => checkSettings({ ...s, firstPage: 2.5 })).toThrow(/whole number/);
});

it('moves the page number to the footer only when leaving a numbered border', () => {
  const plain = upgradeSettings({ ...s, frame: 'None' });
  expect(plain.number).toBe('Center');
  expect(plain.headerPage).toBe(false);
  expect(plain.foot).toBeGreaterThanOrEqual(4);
  expect(upgradeSettings({ ...s, frame: 'None', headerPage: false }).number).toBe('Off');
  expect(upgradeSettings(s)).toEqual(s);
});
