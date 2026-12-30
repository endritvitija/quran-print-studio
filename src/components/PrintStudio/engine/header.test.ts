import { expect, it } from 'vitest';

import { captionLines, surahCaption } from './labels';
import { build, first, intro } from './paginate';
import { traditionalPreset as s, upgradeSettings } from './settings';
import { readSource } from './source';
import testRows from './testRows';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const measure = (text: string) => ({ width: text.length * 4.5, up: 7, down: 2 });

it('uses periods after surah numbers and an em dash between names', () => {
  const captions = [69, 70].map((chapter) => surahCaption(s, chapter));
  expect(captionLines(captions, 300, measure)).toEqual(['69. El-Hakka — 70. El-Mearixh']);
  expect(captionLines(captions, 80, measure)).toEqual(['69. El-Hakka', '70. El-Mearixh']);
});

it('wraps long custom names without repeating surahs or covering the page text', async () => {
  const plain = upgradeSettings({
    ...s,
    frame: 'None',
    surahNames: { 112: 'A'.repeat(40), 113: 'B'.repeat(40), 114: 'C'.repeat(40) },
  });
  const words = readSource(testRows(), lines, counts, codes).filter((word) => word.c >= 112);
  const [page] = await build(
    words,
    plain,
    measure,
    new AbortController().signal,
    () => undefined,
    1,
    true,
    measure,
  );
  const { runs, extra } = page.header!;
  expect(runs.map((run) => run.text)).toEqual([
    `112. ${plain.surahNames[112]}`,
    `113. ${plain.surahNames[113]}`,
    `114. ${plain.surahNames[114]}`,
    'Xhuzi 30',
  ]);
  expect(extra).toBeGreaterThan(0);
  expect(runs[2].y - runs[0].y).toBeCloseTo(extra);
  expect(page.rows[0].y).toBeCloseTo(extra + intro(plain, first(page.rows[0])));
});
