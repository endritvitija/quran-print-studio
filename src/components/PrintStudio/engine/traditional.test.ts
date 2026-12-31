// @vitest-environment node
import { it, expect } from 'vitest';

import { draw, basmala } from './drawing';
import { ink } from './ornament';
import { build, first, intro } from './paginate';
import { traditionalPreset as s, geometry, pt, upgradeSettings } from './settings';
import { readSource, ref } from './source';
import svg from './svg';
import testRows from './testRows';
import { validate } from './validate';

import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const words = readSource(testRows(), lines, counts, codes);
const measure = (text: string, ar = false) => ({
  width: text.length * (ar ? 18 : 4),
  up: ar ? 17 : 7,
  down: ar ? 5 : 2,
});
const header = (text: string) => ({ ...measure(text), width: text.length * 4.5 });
const layout = (input = words, settings = s, limit = Infinity) =>
  build(
    input,
    settings,
    measure,
    new AbortController().signal,
    () => undefined,
    limit,
    true,
    header,
  );

it('keeps pairs, headers and verse ornaments aligned across the entire book', async () => {
  const pages = await layout();
  expect(await layout(words.slice(0, 3000), s, 6)).toEqual(pages.slice(0, 6));
  expect(validate(pages, words, s, measure, true).count).toBe(77429);
  const marks = pages.flatMap((p) => draw(p, s));
  expect(marks.filter(([kind]) => kind === 'bismillah')).toHaveLength(112);
  expect(marks.filter((m) => m[0] === 'number')).toHaveLength(6236);
  expect(marks.filter((m) => m[0] === 'verse')).toHaveLength(6236);
  expect(marks.filter((m) => m[0] === 'ar' && m[7] !== undefined).map((m) => m[7])).toEqual(
    words.map((w) => w.index),
  );
  expect(pages.every((p) => p.header?.extra === 0 && !p.header.runs.length)).toBe(true);
  expect(pages.every((p) => p.rows.every((r) => r.cells.every((c) => c.lines.length <= 3)))).toBe(
    true,
  );
}, 15000);
it('keeps the opening name separate from the running label and scales the Bismillah proportionally', async () => {
  const plain = upgradeSettings({ ...s, frame: 'None', firstPage: 20 });
  const [page] = await layout(words.slice(29, 190), plain);
  const marks = draw(page, plain);
  const labels = marks.filter(([kind]) => kind === 'label');
  expect(labels.map((m) => m[4])).toEqual(['2. El-Bekare', 'Xhuzi 1', '20']);
  const heading = marks.find(([kind]) => kind === 'surah')!;
  expect(heading.slice(4)).toEqual(['2. El-Bekare (Lopa) — Medine', 2]);
  const { x, width } = geometry(plain);
  expect(heading[1]).toBeCloseTo(x + width / 2);
  const opening = marks.find((m) => m[4] === basmala)!;
  expect(opening[1]).toBeCloseTo(heading[1]);
  expect(opening[3]).toBeCloseTo(plain.size * 1.3);
  const output = svg(marks, plain);
  expect(draw(page, { ...plain, headers: false }).some(([kind]) => kind === 'surah')).toBe(false);
  expect(output).toContain('preserveAspectRatio="xMidYMid meet"');
  expect(output).not.toContain('textLength=');
  expect(output).toContain('<tspan>2. El-Bekare (Lopa) — Medine</tspan>');
  expect(output).toContain(`font-weight="400" font-size="${plain.size}" role="img"`);
  expect(output).toContain(`aria-label="${basmala}"`);
});
it('still allows optional header details and reserves extra lines for short surahs', async () => {
  const details = { ...s, frame: 'None', arabicTitle: true, surahNumber: true, ayahRange: true };
  const pages = await layout(
    words.filter((word) => word.c >= 100),
    details,
  );
  expect(pages.some((p) => (p.header?.extra ?? 0) > 0)).toBe(true);
  expect(pages[0].header?.runs.some((r) => r.arabic)).toBe(true);
});
it('places each dotted divider in the measured space between rows', async () => {
  const [page] = await layout(words.slice(29, 190));
  const { y, width } = geometry(s);
  const rules = draw(page, s).filter((m) => m[0] === 'divider');
  expect(rules).toHaveLength(page.rows.length - 1);
  rules.forEach(([, , cy, w], i) => {
    const above = page.rows[i];
    const below = page.rows[i + 1];
    expect(w).toBe(width);
    expect(cy - s.thickness / 2).toBeGreaterThan(y + above.y + above.height);
    expect(cy + s.thickness / 2).toBeLessThan(y + below.y - intro(s, first(below)));
  });
});
it('uses source parity even for a partial selection and keeps translations intact', async () => {
  const input = words.filter((w) => ref(w) >= 2017 && ref(w) <= 2024);
  const pages = await layout(input);
  const marks = pages.flatMap((p) => draw(p, s));
  const pairs = marks.filter((m) => m[0] === 'ar' || m[0] === 'sq');
  expect(pairs.every((m) => svg([m], s).includes(`fill="${ink(s, m[7])}"`))).toBe(true);
  input.forEach((w) => {
    const [ar, ...sq] = pairs.filter((m) => m[7] === w.index);
    expect(ar[4]).toBe(w.ar);
    expect(sq.map((m) => m[4]).join(' ')).toBe(w.sq);
    expect(sq.every((m) => m[1] === ar[1])).toBe(true);
  });
  expect(ink({ ...s, palette: 'Black only' }, 1)).toBe('#171717');
  expect(ink({ ...s, palette: 'Black and olive' }, 1)).toBe('#515D32');
  expect(ink({ ...s, palette: 'Custom', secondaryInk: '#123456' }, 1)).toBe('#123456');
});

it('scopes references in the Quran border per page and removes its sample text', async () => {
  const [page] = await layout(words.slice(0, 65));
  const render = (n: number, frame = s.frame) => {
    const settings = { ...s, frame };
    const marks = draw({ ...page, n }, settings).filter(([kind]) => kind === 'frame');
    return svg(marks, settings, n);
  };
  const frame = render(2);
  expect(frame).toContain('id="quran-2-bronze"');
  expect(frame).toContain('fill="url(#quran-2-bronze)"');
  expect(frame.match(/href="#quran-2-corner"/g)).toHaveLength(4);
  expect(frame).not.toContain('<text');
  expect(frame).not.toContain('quran-1-');
  expect(render(1, 'Minimal double line')).not.toContain('quran-');
  expect(render(1, 'None')).not.toContain('<defs>');
});

it('prints escaped names across pages with consecutive numbers and no duplicated footer', async () => {
  const settings = {
    ...s,
    firstPage: 37,
    surahNames: { 2: 'A & <B>' },
    xhuzNames: { 1: 'Pjesa I' },
  };
  const input = words.filter((word) => word.c === 2).slice(0, 500);
  const pages = await layout(input, settings, 2);
  expect(pages).toHaveLength(2);
  pages.forEach((page, i) => {
    const marks = draw(page, settings);
    const labels = marks.filter(([kind]) => kind === 'borderLabel');
    expect(labels.map((m) => m[4])).toEqual(['2. A & <B>', 'Pjesa I', String(37 + i)]);
    const { x, y, width, height } = geometry(settings, page.n);
    expect(labels[0][1]).toBeLessThan(x + width / 2);
    expect(labels[1][1]).toBeGreaterThan(x + width / 2);
    expect(labels[0][2]).toBeLessThan(y - pt(settings.head));
    expect(labels[2][2]).toBeGreaterThan(y + height);
    expect(svg(labels, settings)).toContain('A &amp; &lt;B&gt;');
    expect(marks.some(([kind, , , , text]) => kind === 'label' && text === String(37 + i))).toBe(
      false,
    );
  });
  expect(draw(pages[0], settings).some((m) => m[4] === '2. A & <B> (Lopa) — Medine')).toBe(true);
  const hidden = { ...settings, running: false, juz: false, headerPage: false };
  const [page] = await layout(input, hidden, 1);
  expect(draw(page, hidden).some(([kind]) => kind === 'borderLabel')).toBe(false);
});
