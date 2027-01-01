/* eslint-disable no-await-in-loop -- Navigation must finish before the next screenshot. */
import fs from 'fs';

import { expect, Page, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

import { basmala, Mark } from '../../src/components/PrintStudio/engine/drawing';
import type { RowData } from '../../src/components/PrintStudio/engine/source';

test.use({ viewport: { width: 1440, height: 1350 } });
test.beforeEach(async ({ page, baseURL }) => {
  test.skip(
    !baseURL?.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/),
    'Local print service only',
  );
  await page.route('**/*', (route) =>
    route.request().url().startsWith(baseURL!) ? route.continue() : route.abort(),
  );
  await page.goto('/print-studio', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('status')).toHaveText('Preview checked', { timeout: 90000 });
});

async function exportPdf(page: Page, mode: string) {
  await page.getByTitle('Export PDF').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('select').first().selectOption(mode);
  const downloading = page.waitForEvent('download', { timeout: 300000 });
  await dialog.getByText('Generate PDF').click();
  const file = await downloading;
  const doc = await PDFDocument.load(fs.readFileSync((await file.path())!));
  return doc;
}

test('the six-page preview loads only opening words and fonts', async ({ page }) => {
  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((entry) => entry.name),
  );
  const batches = resources.filter((url) => url.includes('/api/print-studio/words?'));
  expect(batches).toHaveLength(1);
  const params = new URL(batches[0]).searchParams;
  expect(params.get('offset')).toBe('0');
  expect(Number(params.get('limit'))).toBeGreaterThan(0);
  expect(Number(params.get('limit'))).toBeLessThan(1500);
  const fonts = resources.filter((url) => url.includes('/v2/woff2/'));
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.length).toBeLessThan(15);
  await expect(page.locator('footer')).toContainText('of 6 · preview');
  await page.getByTitle('Preview range').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('select').first().selectOption('First 12 pages');
  await dialog.getByText('Update preview').click();
  await expect(page.locator('footer')).toContainText('of 12 · preview');
  await page.getByTitle('Preview range').click();
  await dialog.locator('select').first().selectOption('First 6 pages');
  await dialog.getByText('Update preview').click();
  await expect(page.locator('footer')).toContainText('of 6 · preview');
});

test('facing pages put the wider margins at the spine in both binding directions', async ({
  page,
}) => {
  await expect(page.getByTitle('Facing')).toHaveAttribute('aria-pressed', 'true');
  const previous = page.getByTitle('Previous page');
  const next = page.getByTitle('Next page');
  await expect(previous).toBeDisabled();
  await page.getByTitle('Show guides').click();
  await page.getByRole('checkbox', { name: 'Margins', exact: true }).check();
  await page.getByTitle('Show guides').click();
  const checkSpread = async (leftPage: number, rightPage: number) => {
    await expect(page.locator('article')).toHaveCount(2);
    const sheets = await page.locator('article').evaluateAll((articles) =>
      articles.map((article) => {
        const box = article.getBoundingClientRect();
        const guide = article.querySelector(':scope > svg > rect')!.getBoundingClientRect();
        return {
          name: article.getAttribute('aria-label'),
          x: box.x,
          left: guide.left - box.left,
          right: box.right - guide.right,
        };
      }),
    );
    const [left, right] = sheets.sort((a, b) => a.x - b.x);
    expect(left.name).toBe(`Book page ${leftPage}`);
    expect(right.name).toBe(`Book page ${rightPage}`);
    expect(left.right).toBeGreaterThan(left.left);
    expect(right.left).toBeGreaterThan(right.right);
  };
  await checkSpread(2, 1);
  await next.click();
  await checkSpread(4, 3);
  await next.click();
  await checkSpread(6, 5);
  await expect(next).toBeDisabled();
  await previous.click();
  await checkSpread(4, 3);
  const number = page.getByRole('spinbutton', { name: 'Page number', exact: true });
  await number.fill('2');
  await number.press('Enter');
  await checkSpread(2, 1);
  await page.getByTitle('Single').click();
  await expect(page.locator('article')).toHaveAttribute('aria-label', 'Book page 2');
  await page.getByTitle('Facing').click();
  await page.locator('#page-settings summary').filter({ hasText: 'Document' }).click();
  await page
    .locator('#page-settings')
    .getByLabel('Binding', { exact: true })
    .selectOption('Left to right');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await checkSpread(1, 2);
  await next.click();
  await checkSpread(3, 4);
  await previous.click();
  await checkSpread(1, 2);
});

test('equal binding and outer margins block export until corrected', async ({ page }) => {
  await page.locator('#page-settings summary').filter({ hasText: 'Margins' }).click();
  await page.locator('#page-settings').getByLabel('Outer', { exact: true }).fill('18');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('inner margin');
  await expect(page.getByTitle('Export PDF')).toBeDisabled();
  await page.getByRole('spinbutton', { name: 'Binding gutter' }).fill('3');
  await expect(page.getByTitle('Export PDF')).toBeEnabled();
});

test('book and page settings open independently and preserve edits', async ({ page }) => {
  const book = page.getByRole('complementary', { name: 'Book settings' });
  const paper = page.getByRole('complementary', { name: 'Page settings' });
  const preview = page.getByRole('main');
  const openSections = paper.locator('details[open] summary');
  const margins = paper.getByText('Margins', { exact: true });
  const units = paper.getByRole('combobox', { name: 'Units' });
  await expect(paper.locator('summary')).toHaveText(['Document', 'Margins', 'Spacing']);
  expect((await book.boundingBox())!.x).toBeLessThan((await preview.boundingBox())!.x);
  expect((await paper.boundingBox())!.x).toBeGreaterThan((await preview.boundingBox())!.x);
  await book.getByRole('button', { name: 'Layout', exact: true }).click();
  await book.getByText('Optimization', { exact: true }).click();
  await expect(openSections).toHaveCount(0);
  await paper.getByText('Document', { exact: true }).click();
  await units.selectOption('in');
  await expect(book.locator('label').filter({ hasText: 'Min margin' })).toContainText('in');
  await margins.click();
  await expect(openSections).toHaveText(['Document', 'Margins']);
  await paper.getByText('Spacing', { exact: true }).click();
  await expect(openSections).toHaveText(['Document', 'Margins', 'Spacing']);
  await margins.press('Enter');
  await expect(openSections).toHaveText(['Document', 'Spacing']);
  await expect(paper.getByLabel('Row gap', { exact: true })).toBeVisible();
  await expect(book.locator('details[open] summary')).toHaveText(['Optimization']);
  await paper.getByRole('button', { name: 'Close page settings' }).click();
  await expect(paper).toBeHidden();
  await expect(book).toBeVisible();
  await page.getByRole('button', { name: 'Toggle page settings' }).click();
  await expect(openSections).toHaveText(['Document', 'Spacing']);
  await paper.getByRole('button', { name: 'Expand all' }).click();
  await expect(openSections).toHaveText(['Document', 'Margins', 'Spacing']);
  await paper.getByRole('button', { name: 'Collapse all' }).click();
  await expect(openSections).toHaveCount(0);
  await paper.getByRole('button', { name: 'Expand all' }).click();
  await expect(units).toHaveValue('in');
  await expect(book.locator('details[open] summary')).toHaveText(['Optimization']);
});

test('narrow screens switch between settings without covering both sides', async ({ page }) => {
  const book = page.getByRole('complementary', { name: 'Book settings' });
  const paper = page.getByRole('complementary', { name: 'Page settings' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(book).toBeHidden();
  await expect(paper).toBeHidden();
  await page.getByRole('button', { name: 'Toggle page settings' }).click();
  await expect(paper).toBeVisible();
  const bounds = (await paper.boundingBox())!;
  expect(bounds.x + bounds.width).toBe(390);
  await page.getByRole('button', { name: 'Toggle book settings' }).click();
  await expect(paper).toBeHidden();
  await expect(book).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(book).toBeVisible();
  await expect(paper).toBeVisible();
});

test('first six generated pages are stable through zoom, full pagination and range export', async ({
  page,
}, info) => {
  await page.getByTitle('Single').click();
  test.setTimeout(150000);
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await expect(page.getByLabel('Typeface')).toHaveValue('Uthmanic V2');
  await expect(page.getByLabel('Font family')).toHaveValue('Source Serif 4');
  await expect(page.locator('article text[direction="rtl"]').first()).toHaveAttribute(
    'font-family',
    /^StudioQCF2P1,/,
  );
  await expect(page.locator('article text[direction="ltr"]').first()).toHaveAttribute(
    'font-family',
    'StudioSourceSerif4',
  );
  await page.getByLabel('Zoom', { exact: true }).selectOption('Actual size');
  const preview: string[] = [];
  const sheet = page.locator('article');
  for (let n = 1; n <= 6; n += 1) {
    await expect(sheet).toHaveAttribute('aria-label', `Book page ${n}`);
    preview.push(await sheet.locator('div > svg').innerHTML());
    await sheet.screenshot({ path: info.outputPath(`page-${n}.png`) });
    if (n < 6) await page.getByTitle('Next page').click();
  }
  await page.getByTitle('Zoom out').click();
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await page.getByText('Calculate exact page count').first().click();
  await expect(page.getByRole('status')).toHaveText('Layout checked');
  await expect(sheet).toHaveAttribute('aria-label', 'Book page 6');
  await page.getByRole('button', { name: 'Go to page 1', exact: true }).click();
  for (let n = 1; n <= 6; n += 1) {
    await expect(sheet).toHaveAttribute('aria-label', `Book page ${n}`);
    expect(await sheet.locator('div > svg').innerHTML()).toBe(preview[n - 1]);
    if (n < 6) await page.getByTitle('Next page').click();
  }
  const pdf = await exportPdf(page, 'Generated pages');
  expect(pdf.getPageCount()).toBe(6);
  pdf.getPages().forEach((p) => {
    expect(p.getWidth()).toBeCloseTo((176 * 72) / 25.4, 2);
    expect(p.getHeight()).toBeCloseTo((250 * 72) / 25.4, 2);
  });
  fs.writeFileSync(info.outputPath('B5-six.pdf'), await pdf.save());
});

test('small fixed layout rejects overflow and original layout can fit larger paper', async ({
  page,
}) => {
  await page.locator('#page-settings summary').filter({ hasText: 'Document' }).click();
  await page.locator('#page-settings').getByLabel('Book format').selectOption('A5');
  await page
    .locator('#page-settings')
    .getByLabel('Binding', { exact: true })
    .selectOption('Left to right');
  await page.getByText('Layout', { exact: true }).first().click();
  await page.locator('summary').filter({ hasText: 'Layout' }).click();
  await page.locator('#flow-mode').selectOption('Fixed lines');
  await page.getByLabel('Rows per page').fill('25');
  await page.getByLabel('Require the chosen row count').check();
  await expect(page.locator('div[role="alert"]')).toContainText('height');
  await expect(page.getByTitle('Export PDF')).toBeDisabled();
  await page.locator('#page-settings').getByLabel('Book format').selectOption('Custom');
  await page.locator('#page-settings').getByLabel('Width', { exact: true }).fill('310');
  await page.locator('#page-settings').getByLabel('Height', { exact: true }).fill('430');
  await page.locator('#flow-mode').selectOption('Original Mushaf');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await page.getByText('Calculate exact page count').first().click();
  await expect(page.getByText('604 pages · exact').first()).toBeVisible();
});

test('opt-in complete book export keeps all original pairs and verse markers', async ({
  page,
}, info) => {
  test.skip(process.env.PRINT_FULL !== '1', 'Set PRINT_FULL=1 to render the full book.');
  test.setTimeout(360000);
  const source: RowData[] = JSON.parse(fs.readFileSync('albanian-wbw.json', 'utf8'));
  const pairs: { ar: string; sq: string[] }[] = [];
  const glyphs = JSON.parse(fs.readFileSync('data/print-v2.json', 'utf8')) as string[];
  const expected = glyphs.flatMap((line, n) => line.split('|').map((g) => [n + 1, g]));
  const rendered: unknown[][] = [];
  let markers = 0;
  let pages = 0;
  const batches = new Set<string>();
  page.on('request', (req) => {
    if (!req.url().endsWith('/api/print-studio/pdf')) return;
    const batch = req.postDataJSON().pages as Mark[][];
    const id = JSON.stringify(batch[0]);
    if (batches.has(id)) return;
    batches.add(id);
    pages += batch.length;
    batch.flat().forEach(([kind, , , , text, sourcePage, glyph]) => {
      if ((kind === 'ar' && text !== basmala) || kind === 'number') {
        rendered.push([sourcePage, glyph]);
      }
      if (kind === 'ar' && text !== basmala) pairs.push({ ar: text, sq: [] });
      if (kind === 'sq') pairs[pairs.length - 1].sq.push(text);
      if (kind === 'number') markers += 1;
    });
  });
  const pdf = await exportPdf(page, 'Complete Quran');
  expect(pdf.getPageCount()).toBe(pages);
  expect(pairs.length).toBe(77429);
  expect(markers).toBe(6236);
  expect(rendered).toEqual(expected);
  expect(
    source.findIndex(
      (row, i) => row.arabisht !== pairs[i].ar || row.shqip !== pairs[i].sq.join(' '),
    ),
  ).toBe(-1);
  fs.writeFileSync(info.outputPath('B5-complete.pdf'), await pdf.save());
});

test('preset edits, optimizer and a reflowed ayah preserve the original text', async ({ page }) => {
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Book style' }).click();
  const settings = page.getByLabel('Current preset');
  await settings.selectOption('A4 — Balanced');
  await page.getByText('Arabic typography', { exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Arabic size', exact: true })).toHaveValue(
    '18',
  );
  await page.getByRole('spinbutton', { name: 'Arabic size', exact: true }).fill('20');
  await page.getByTitle('Undo').click();
  await expect(page.getByRole('spinbutton', { name: 'Arabic size', exact: true })).toHaveValue(
    '18',
  );
  await page.getByTitle('Redo').click();
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  page.once('dialog', (dialog) => dialog.accept('Print proof'));
  await page.getByTitle('Save preset').click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(settings).toHaveValue('Print proof');
  await page.getByText('Arabic typography', { exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Arabic size', exact: true })).toHaveValue(
    '20',
  );
  await page.getByTitle('Optimize layout').click();
  await page.getByText('Apply and preview').click({ timeout: 120000 });
  await expect(page.getByRole('spinbutton', { name: 'Arabic size', exact: true })).toHaveValue(
    '20',
  );
  await page.getByTitle('Preview range').click();
  await page.getByRole('dialog').locator('select').first().selectOption('Ayah range');
  await page.getByLabel('Start ayah').fill('27:30');
  await page.getByLabel('End ayah').fill('27:30');
  await page.getByText('Update preview').click();
  await expect(page.getByRole('status')).toHaveText('Layout checked');
  const pdf = await exportPdf(page, 'Ayah range');
  expect(pdf.getPageCount()).toBe(1);
  const rows: RowData[] = JSON.parse(fs.readFileSync('albanian-wbw.json', 'utf8'));
  const arabic = rows
    .filter((row) => row.surah_no === 27 && row.ayah_no === 30)
    .map((row) => row.arabisht);
  expect(
    await page
      .locator('article text[direction="rtl"]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label'))),
  ).toEqual([...arabic, '٣٠']);
});

test('traditional B5 pairs, automatic density trials and reference passage', async ({
  page,
}, info) => {
  await page.getByTitle('Single').click();
  test.setTimeout(180000);
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Book style' }).click();
  await page.getByLabel('Current preset').selectOption('B5 — Traditional Word-by-Word');
  await page.getByLabel('Zoom', { exact: true }).selectOption('Actual size');
  const sheet = page.locator('article');
  await expect(sheet.locator('text[fill="#51351f"]')).toHaveText(['1. El-Fatiha', 'Xhuzi 1', '1']);
  await expect(sheet.getByText('2. El-Bekare (Lopa) — Medine', { exact: true })).toHaveCount(0);
  await expect(sheet.getByText('البقرة')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  const previews: string[] = [];
  for (let n = 1; n <= 6; n += 1) {
    await expect(sheet).toHaveAttribute('aria-label', `Book page ${n}`);
    if (n <= 2) {
      const source = JSON.parse(fs.readFileSync('albanian-wbw.json', 'utf8')) as RowData[];
      const expected = source.filter((r) => r.surah_no === n && (n === 1 || r.ayah_no <= 5));
      const words = await sheet
        .locator('text[aria-label]')
        .evaluateAll((nodes) =>
          nodes
            .map((node) => node.getAttribute('aria-label'))
            .filter((value) => !/^[٠-٩]+$/.test(value!)),
        );
      expect(words).toEqual(expected.map((r) => r.arabisht));
    }
    previews.push(await sheet.locator('div > svg').innerHTML());
    await sheet.screenshot({ path: info.outputPath(`page-${n}.png`) });
    if (n < 6) await page.getByTitle('Next page').click();
  }
  await page.getByText('Compare layouts', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Exact pages')).toBeVisible({ timeout: 90000 });
  const counts = await dialog
    .locator('table')
    .first()
    .locator('tbody tr')
    .last()
    .locator('td')
    .allTextContents();
  expect(Number(counts[1])).toBeLessThan(Number(counts[0]));
  await expect(dialog.locator('table').last().locator('tbody tr')).toHaveCount(5);
  await dialog.screenshot({ path: info.outputPath('comparison.png') });
  await dialog.getByTitle('Close').click();
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await page.getByText('Calculate exact page count').first().click();
  await expect(page.getByRole('status')).toHaveText('Layout checked');
  await expect(sheet).toHaveAttribute('aria-label', 'Book page 6');
  await page.getByRole('button', { name: 'Go to page 1', exact: true }).click();
  for (let n = 1; n <= 6; n += 1) {
    await expect(sheet).toHaveAttribute('aria-label', `Book page ${n}`);
    expect(await sheet.locator('div > svg').innerHTML()).toBe(previews[n - 1]);
    if (n < 6) await page.getByTitle('Next page').click();
  }
  const pdf = await exportPdf(page, 'Generated pages');
  expect(pdf.getPageCount()).toBe(6);
  fs.writeFileSync(info.outputPath('Traditional-six.pdf'), await pdf.save());
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await page.getByText('El-Bekare · 2:17–24', { exact: true }).click();
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Layout checked');
  await expect(sheet.getByText('2. El-Bekare')).toBeVisible();
  await expect(sheet.getByText(/17–24/)).toHaveCount(0);
  await sheet.screenshot({ path: info.outputPath('reference.png') });
  const passage = await exportPdf(page, 'Ayah range');
  expect(passage.getPageCount()).toBe(1);
  fs.writeFileSync(info.outputPath('Traditional-2-17-24.pdf'), await passage.save());
  await page.getByText('Traditional style', { exact: true }).click();
  await page.getByLabel('Word colors').selectOption('Black only');
  await page.getByLabel('Separators').selectOption('None');
  await page.getByLabel('Page frame').selectOption('None');
  await expect(sheet.locator('path[stroke-dasharray]')).toHaveCount(0);
  await expect(sheet.locator('text[aria-label][fill="#80602D"]')).toHaveCount(8);
});

test('Quran border names and starting number persist and reach the PDF renderer', async ({
  page,
}) => {
  await page.getByTitle('Single').click();
  const sheet = page.locator('article');
  const labels = sheet.locator('text[fill="#51351f"]');
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Book style' }).click();
  await page.getByLabel('Current preset').selectOption('B5 — Traditional Word-by-Word');
  await expect(labels).toHaveText(['1. El-Fatiha', 'Xhuzi 1', '1']);
  await page.getByText('Book labels', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Surah', exact: true }).selectOption('2');
  await page.getByRole('textbox', { name: 'Surah name' }).fill('Bekare');
  await page.getByRole('textbox', { name: 'Xhuz name' }).fill('Pjesa I');
  await page.getByRole('spinbutton', { name: 'Starting page number' }).fill('101');
  await expect(labels).toHaveText(['1. El-Fatiha', 'Pjesa I', '101']);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTitle('Facing')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTitle('Single').click();
  await expect(labels).toHaveText(['1. El-Fatiha', 'Pjesa I', '101']);
  await page.getByTitle('Next page').click();
  await expect(labels).toHaveText(['2. Bekare', 'Pjesa I', '102']);
  await page.getByText('Book labels', { exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Starting page number' }).fill('200');
  await expect(labels).toHaveText(['2. Bekare', 'Pjesa I', '201']);
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await page.getByText('El-Bekare · 2:17–24', { exact: true }).click();
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await expect(labels).toHaveText(['2. Bekare', 'Pjesa I', '200']);
  const render = page.waitForRequest('**/api/print-studio/pdf');
  const pdf = await exportPdf(page, 'Ayah range');
  const [marks]: Mark[][] = (await render).postDataJSON().pages;
  expect(marks.filter(([kind]) => kind === 'borderLabel').map((m) => m[4])).toEqual([
    '2. Bekare',
    'Pjesa I',
    '200',
  ]);
  expect(pdf.getPageCount()).toBe(1);
  await page.getByRole('textbox', { name: 'Xhuz name' }).clear();
  await expect(labels).toHaveText(['2. Bekare', 'Xhuzi 1', '200']);
});

test('the last three surahs share a running header in preview and PDF', async ({ page }, info) => {
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Book style' }).click();
  await page.getByLabel('Current preset').selectOption('B5 — Traditional Word-by-Word');
  await page.getByTitle('Preview range').click();
  await page.getByRole('dialog').locator('select').first().selectOption('Surah range');
  await page.getByLabel('First surah', { exact: true }).selectOption('112');
  await page.getByLabel('Last surah', { exact: true }).selectOption('114');
  await page.getByText('Update preview').click();
  const sheet = page.locator('article');
  const caption = '112. El-Ihlas — 113. El-Felek — 114. En-Nas';
  const border = sheet.locator('text[fill="#51351f"]');
  await expect(sheet.getByText('Xhuzi 30')).toBeVisible();
  expect((await border.allTextContents()).slice(0, -2).join(' — ')).toBe(caption);
  await expect(sheet.locator('tspan[font-family="StudioSurahNames"]')).toHaveText([
    '\uE070',
    '\uE071',
    '\uE072',
  ]);
  await sheet.screenshot({ path: info.outputPath('three-bordered.png') });
  await page.getByText('Traditional style', { exact: true }).click();
  await page.getByLabel('Page frame').selectOption('None');
  await expect(border).toHaveCount(0);
  const left = sheet.getByText(caption, { exact: true });
  await expect(left).toBeVisible();
  const box = await left.boundingBox();
  const right = await sheet.getByText('Xhuzi 30').boundingBox();
  expect(box!.x + box!.width).toBeLessThan(right!.x);
  await sheet.screenshot({ path: info.outputPath('three-plain.png') });
  const render = page.waitForRequest('**/api/print-studio/pdf');
  const pdf = await exportPdf(page, 'Ayah range');
  const [marks]: Mark[][] = (await render).postDataJSON().pages;
  expect(
    marks
      .filter(([kind]) => kind === 'label')
      .slice(0, 2)
      .map((m) => m[4]),
  ).toEqual([caption, 'Xhuzi 30']);
  expect(pdf.getPageCount()).toBe(1);
});

test('plain headers stay on the same sides and surah openings have no rules', async ({
  page,
}, info) => {
  await page.getByTitle('Single').click();
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Book style' }).click();
  await page.getByLabel('Current preset').selectOption('B5 — Traditional Word-by-Word');
  await page.getByText('Traditional style', { exact: true }).click();
  await expect(page.locator('article text[fill="#51351f"]')).toHaveCount(3);
  await page.getByLabel('Page frame').selectOption('None');
  await page.getByLabel('Separators').selectOption('None');
  await page.getByLabel('Zoom', { exact: true }).selectOption('Actual size');
  const sheet = page.locator('article');
  await expect(sheet.getByText('1. El-Fatiha', { exact: true })).toBeVisible();
  await expect(sheet.locator('div > svg > path')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await expect(sheet.getByText('1. El-Fatiha (Hapja) — Mekke', { exact: true })).toBeVisible();
  const firstLeft = sheet.getByText('1. El-Fatiha', { exact: true });
  const firstRight = sheet.getByText('Xhuzi 1');
  expect((await firstLeft.boundingBox())!.x).toBeLessThan((await firstRight.boundingBox())!.x);
  await sheet.screenshot({ path: info.outputPath('opening.png') });
  await page.getByTitle('Next page').click();
  await expect(sheet.getByText('2. El-Bekare (Lopa) — Medine', { exact: true })).toBeVisible();
  const opening = sheet.getByRole('img', { name: basmala });
  const box = await opening.boundingBox();
  const paper = await sheet.boundingBox();
  const aspectRatio = await opening.evaluate((node: SVGGElement) => {
    const { width, height } = node.getBBox();
    return width / height;
  });
  expect(box!.width / box!.height).toBeCloseTo(aspectRatio, 2);
  await expect(opening.locator('path')).toHaveCount(13);
  await expect(opening).toHaveCSS('fill', 'rgb(23, 23, 23)');
  expect(box!.width).toBeGreaterThan(paper!.width * 0.26);
  expect(box!.width).toBeLessThan(paper!.width * 0.35);
  const heading = sheet.locator('text:has(tspan[aria-label="البقرة"])');
  const arabic = heading.getByRole('img', { name: 'البقرة' });
  await expect(arabic).toHaveAttribute('font-family', 'StudioSurahNames');
  await expect(arabic).toHaveText('\uE002');
  const latin = (await heading
    .getByText('2. El-Bekare (Lopa) — Medine', { exact: true })
    .boundingBox())!;
  const calligraphy = (await arabic.boundingBox())!;
  const bar = (await heading.getByText('|', { exact: true }).boundingBox())!;
  expect(latin.x + latin.width).toBeLessThan(bar.x);
  expect(bar.x + bar.width).toBeLessThan(calligraphy.x);
  expect(
    Math.abs(latin.y + latin.height / 2 - calligraphy.y - calligraphy.height / 2),
  ).toBeLessThan(4);
  const title = await heading.boundingBox();
  expect(box!.x + box!.width / 2).toBeCloseTo(title!.x + title!.width / 2, 0);
  expect(box!.y).toBeGreaterThan(title!.y + title!.height);
  const left = sheet.getByText('2. El-Bekare', { exact: true });
  const right = sheet.getByText('Xhuzi 1', { exact: true });
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();
  expect((await left.boundingBox())!.x).toBeLessThan((await right.boundingBox())!.x);
  await sheet.screenshot({ path: info.outputPath('plain.png') });
  await page.getByTitle('Previous page').click();
  await page.getByText('Layout', { exact: true }).first().click();
  await page.getByText('Opening pages', { exact: true }).click();
  await page.getByLabel('Separate opening pages').uncheck();
  await expect(sheet.getByText('1. El-Fatiha — 2. El-Bekare')).toBeVisible();
});

test('smart pagination controls, limits and validation reflect the active preset', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Layout', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Smart Pagination' }).click();
  const mode = page.getByLabel('Optimization Mode', { exact: true });
  const limit = page.getByRole('spinbutton', { name: 'Maximum Page Increase' });
  const enabled = page.getByLabel('Enable Smart Pagination');
  await expect(enabled).toBeChecked();
  await expect(mode).toHaveValue('balanced');
  await expect(limit).toHaveValue('2');
  await mode.selectOption('strict');
  await expect(limit).toHaveValue('0');
  await mode.selectOption('readability');
  await expect(limit).toHaveValue('5');
  await limit.fill('3');
  await expect(mode).toHaveValue('custom');
  await enabled.uncheck();
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await page.getByRole('button', { name: 'Reset to Recommended Settings' }).click();
  await expect(enabled).toBeChecked();
  await expect(mode).toHaveValue('balanced');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await page.getByRole('button', { name: /^\d+ warnings$/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(/Baseline \d+ pages · Final \d+ · Limit \d+/);
  await expect(dialog).toContainText('Split ayahs');
  await expect(dialog).toContainText('0 errors');
});
