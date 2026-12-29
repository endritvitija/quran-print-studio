import { it, expect } from 'vitest';

import { traditionalPreset as s, checkSettings, geometry, pt, upgradeSettings } from './settings';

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
