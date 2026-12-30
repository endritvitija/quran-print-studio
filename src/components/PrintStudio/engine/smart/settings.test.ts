import { expect, it } from 'vitest';

import { candidate } from '../optimizer';
import { defaults, upgradeSettings } from '../settings';
import { checkSmart, maximumPages, DEFAULT_SMART_PAGINATION as config } from '../smartSettings';

import { floors } from './fit';

import { active } from './index';

it('rounds each whole-book limit down and honors the selected mode', () => {
  expect(maximumPages(800, { ...config, mode: 'strict' })).toBe(800);
  expect(maximumPages(800, config)).toBe(816);
  expect(maximumPages(800, { ...config, mode: 'readability' })).toBe(840);
  expect(maximumPages(19, { ...config, mode: 'readability' })).toBe(19);
  expect(maximumPages(81, { ...config, mode: 'custom', maxPageIncreasePercent: 3.5 })).toBe(83);
});

it('upgrades existing presets and rejects invalid values before searching', () => {
  const legacy = JSON.parse(JSON.stringify(defaults));
  delete legacy.pagination;
  expect(upgradeSettings(legacy).pagination).toEqual(config);
  expect(active(defaults)).toBe(true);
  expect(active({ ...defaults, mode: 'Fixed lines', strict: true })).toBe(false);
  expect(active({ ...defaults, mode: 'Original Mushaf' })).toBe(false);
  expect(active({ ...defaults, pagination: { ...config, enabled: false } })).toBe(false);
  expect(() => checkSmart({ ...config, lookbackRows: 11 })).toThrow();
  expect(() => checkSmart({ ...config, lookaheadPages: 1.1 })).toThrow();
  expect(() =>
    checkSmart({ ...config, weights: { ...config.weights, thresholds: [0.25, 0.1, 0.5, 1] } }),
  ).toThrow();
});

it('keeps font, margin and spacing locks in both layout optimizers', () => {
  const s = {
    ...defaults,
    allowFonts: true,
    allowMargins: true,
    lockSpace: true,
    lockWrap: true,
    lockGap: true,
    lockSurah: true,
  };
  expect(candidate(s, 1)).toEqual(s);
  expect(s).toMatchObject(floors(s));
});
