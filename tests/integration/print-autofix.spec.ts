import fs from 'fs';

import { expect, Page, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

import type { Mark } from '../../src/components/PrintStudio/engine/drawing';

test.use({ viewport: { width: 1440, height: 900 } });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const panel = (page: Page) => page.getByRole('region', { name: 'Page optimization' });
const paper = (page: Page, n: number) =>
  page.getByRole('article', { name: `Book page ${n}`, exact: true });
const svg = (page: Page, n: number) => paper(page, n).locator('div > svg').first();
const fix = async (page: Page, n: number) => {
  await paper(page, n).hover();
  const control = paper(page, n).getByRole('button', { name: 'Auto-Fix Page' });
  await expect(control).toHaveCSS('opacity', '1');
  await control.click();
  await expect(panel(page)).toContainText(`Auto-Fix · Page ${n}`);
};
const text = async (page: Page, n: number) =>
  svg(page, n)
    .locator('text')
    .evaluateAll((nodes) =>
      nodes
        .filter((v) => v.getAttribute('font-weight') === '400')
        .map((v) => v.getAttribute('aria-label') ?? v.textContent)
        .join(' ')
        .replace(/\s+/g, ' '),
    );

test.beforeEach(async ({ page, baseURL }) => {
  test.skip(!baseURL?.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/), 'Local editor only');
  await page.route('**/*', (route) =>
    route.request().url().startsWith(baseURL!) ? route.continue() : route.abort(),
  );
  await page.goto('/print-studio');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
});

test('centered openings are protected and manual editing remains available', async ({ page }) => {
  const original = await svg(page, 2).innerHTML();
  await fix(page, 2);
  await expect(panel(page)).toContainText('centered opening');
  await expect(button(page, 'Apply changes')).toBeDisabled();
  await button(page, 'Edit manually').click();
  await expect(button(page, 'Done editing')).toBeVisible();
  expect(await svg(page, 2).innerHTML()).toBe(original);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Auto-Fix Page' })).toHaveCount(0);
});

test('page-only preview can be discarded, applied, undone, saved and exported exactly', async ({
  page,
}, info) => {
  await button(page, 'Next page').click();
  const third = await svg(page, 3).innerHTML();
  const fourth = await svg(page, 4).innerHTML();
  const words = await text(page, 4);
  await fix(page, 4);
  await expect(panel(page)).toContainText('Page utilization');
  await expect(button(page, 'Apply changes')).toBeEnabled();
  const preview = await svg(page, 4).innerHTML();
  expect(preview).not.toBe(fourth);
  expect(await text(page, 4)).toBe(words);
  expect(await svg(page, 3).innerHTML()).toBe(third);
  await page.screenshot({ path: info.outputPath('auto-fix.png') });
  await button(page, 'Restore original').click();
  expect(await svg(page, 4).innerHTML()).toBe(fourth);
  await panel(page).getByRole('button', { name: 'Auto-Fix Page' }).click();
  await button(page, 'Apply changes').click();
  expect(await svg(page, 4).innerHTML()).toBe(preview);
  await button(page, 'Undo').click();
  await expect.poll(() => svg(page, 4).innerHTML()).toBe(fourth);
  await button(page, 'Redo').click();
  await expect.poll(() => svg(page, 4).innerHTML()).toBe(preview);
  await expect(button(page, 'All changes saved')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await button(page, 'Go to page 4').click();
  expect(await svg(page, 4).innerHTML()).toBe(preview);
  expect(await svg(page, 3).innerHTML()).toBe(third);
  // Facing view pairs 1–2 at a virtual spine. Single uses physical duplex coordinates.
  await button(page, 'Single').click();
  const marks = await svg(page, 4)
    .locator('text')
    .evaluateAll((nodes) =>
      nodes.map((v) => [
        Number(v.getAttribute('x')),
        Number(v.getAttribute('y')),
        Number(v.getAttribute('font-size')),
        v.getAttribute('aria-label') ?? v.textContent,
      ]),
    );
  await button(page, 'Export PDF').click();
  await page.locator('#print-content').selectOption('Current page');
  const data = page.waitForRequest('**/api/print-studio/pdf');
  const file = page.waitForEvent('download');
  await button(page, 'Generate PDF').click();
  const request = (await data).postDataJSON();
  expect(request.settings.manual).toBeUndefined();
  expect(JSON.stringify(request)).not.toMatch(/Auto-Fix|Select word|Row gap|data-selected/);
  const download = await file;
  await download.saveAs(info.outputPath('auto-fixed.pdf'));
  const round = (v: number) => +v.toFixed(4);
  expect(
    request.pages[0].map(([, x, y, size, value]: Mark) => [round(x), round(y), round(size), value]),
  ).toEqual(marks);
  expect((await PDFDocument.load(fs.readFileSync((await download.path())!))).getPageCount()).toBe(
    1,
  );
});

test('joining a split Ayah requires explicit approval and is one undo step', async ({ page }) => {
  await button(page, 'Layout').click();
  await page.locator('summary').filter({ hasText: 'Smart Pagination' }).click();
  await page.getByLabel('Enable Smart Pagination').uncheck();
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await button(page, 'Next page').click();
  const third = await svg(page, 3).innerHTML();
  const fourth = await svg(page, 4).innerHTML();
  const spread = async () => [await text(page, 3), await text(page, 4)].join(' ');
  const words = await spread();
  await fix(page, 3);
  await expect(panel(page)).toContainText('Ayah 2:14');
  expect(await svg(page, 4).innerHTML()).toBe(fourth);
  await button(page, 'Preview with page 4').click();
  const consent = panel(page).getByRole('checkbox');
  await expect(consent).not.toBeChecked();
  await expect(button(page, 'Apply changes')).toBeDisabled();
  const proposal = await svg(page, 4).innerHTML();
  expect(proposal).not.toBe(fourth);
  await consent.check();
  await button(page, 'Apply changes').click();
  expect(await svg(page, 4).innerHTML()).toBe(proposal);
  expect(await spread()).toBe(words);
  await button(page, 'Undo').click();
  await expect.poll(() => svg(page, 3).innerHTML()).toBe(third);
  expect(await svg(page, 4).innerHTML()).toBe(fourth);
});
