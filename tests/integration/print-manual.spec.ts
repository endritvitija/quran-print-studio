import fs from 'fs';

import { expect, Page, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

test.use({ viewport: { width: 1440, height: 900 } });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const panel = (page: Page) => page.locator('#page-settings');
const paper = (page: Page, n: number) =>
  page.getByRole('article', { name: `Book page ${n}`, exact: true });
const svg = (page: Page, n: number) => paper(page, n).locator('div > svg').first().innerHTML();
const field = async (page: Page, label: string, value: string) => {
  const control = panel(page).getByLabel(label, { exact: true });
  await control.fill(value);
  await control.press('Enter');
  await expect(control).toHaveValue(value);
};
test.beforeEach(async ({ page, baseURL }) => {
  test.skip(!baseURL?.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/), 'Local editor only');
  await page.route('**/*', (route) =>
    route.request().url().startsWith(baseURL!) ? route.continue() : route.abort(),
  );
  await page.goto('/print-studio');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await button(page, 'Next page').click();
  await button(page, 'Edit page').click();
});
test('local typography, private notes and approved geometry survive reload and export', async ({
  page,
}, info) => {
  const fourth = await svg(page, 4);
  await field(page, 'Row gap', '1');
  await panel(page).getByText('Typography', { exact: true }).click();
  await field(page, 'Arabic size', '14');
  const corrected = await svg(page, 3);
  expect(corrected).toContain('font-size="14"');
  expect(await svg(page, 4)).toBe(fourth);
  await button(page, 'Review').click();
  await page.getByLabel('Editorial note').fill('Private proof note');
  await button(page, 'Add note').click();
  await button(page, 'Approve and lock').click();
  await expect(panel(page).getByText('Full · Approved', { exact: true })).toBeVisible();
  await expect(button(page, 'All changes saved')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await button(page, 'Next page').click();
  expect(await svg(page, 3)).toBe(corrected);
  await button(page, 'Edit page').click();
  await button(page, 'Review').click();
  await expect(panel(page).getByText('Private proof note')).toBeVisible();
  await expect(panel(page).getByText('Full · Approved', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('review.png') });
  await panel(page).getByRole('button', { name: 'Auto-Fix Page' }).click();
  await expect(panel(page)).toContainText('This page is locked or approved');
  await expect(button(page, 'Apply changes')).toBeDisabled();
  await button(page, 'Restore original').click();
  expect(await svg(page, 3)).toBe(corrected);
  await button(page, 'Export PDF').click();
  await page.locator('#print-content').selectOption('Current page');
  const data = page.waitForRequest('**/api/print-studio/pdf');
  const file = page.waitForEvent('download');
  await button(page, 'Generate PDF').click();
  const request = (await data).postDataJSON();
  expect(request.settings.size).toBe(14);
  expect(request.settings.manual).toBeUndefined();
  expect(JSON.stringify(request)).not.toMatch(
    /Private proof note|Select word|Row gap|Locked|data-selected/,
  );
  const download = await file;
  await download.saveAs(info.outputPath('manual-page.pdf'));
  expect((await PDFDocument.load(fs.readFileSync((await download.path())!))).getPageCount()).toBe(
    1,
  );
});
test('row dragging is a single transaction, Escape cancels and page breaks are reversible', async ({
  page,
}, info) => {
  const before = await svg(page, 3);
  const gap = button(page, 'Row gap before row 2');
  const begin = async () => {
    const box = (await gap.boundingBox())!;
    await page.mouse.move(box.x + 12, box.y + 4);
    await page.mouse.down();
    await page.mouse.move(box.x + 12, box.y + 1, { steps: 5 });
  };
  await begin();
  await page.screenshot({ path: info.outputPath('dragging.png') });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await svg(page, 3)).toEqual(before);
  await begin();
  await page.mouse.up();
  await expect.poll(() => svg(page, 3)).not.toBe(before);
  const after = await svg(page, 3);
  await button(page, 'Undo').click();
  await expect.poll(() => svg(page, 3)).toBe(before);
  await button(page, 'Redo').click();
  await expect.poll(() => svg(page, 3)).toBe(after);
  await button(page, 'Undo').click();
  await expect.poll(() => svg(page, 3)).toBe(before);
  await button(page, 'Select word 2:6:1').click();
  await button(page, 'Page break after').click();
  await expect(button(page, 'Go to page 7')).toBeVisible();
  await button(page, 'Go to page 4').click();
  await button(page, 'Remove page break').click();
  await expect(button(page, 'Go to page 7')).toHaveCount(0);
  expect(await svg(page, 3)).toBe(before);
});
test('word movement and local optimization preserve neighboring proofs', async ({ page }, info) => {
  await panel(page).getByText('Typography', { exact: true }).click();
  await field(page, 'Arabic size', '13');
  await field(page, 'Albanian size', '7');
  const other = await svg(page, 4);
  await button(page, 'Select word 2:6:2').click();
  await button(page, 'Line break after').click();
  const row = paper(page, 3).locator('[data-row="0"]');
  await expect(row.getByRole('button', { name: /^Select word / })).toHaveCount(2);
  await button(page, 'Select word 2:6:3').click();
  await button(page, 'Move to previous row').click();
  await expect(row.getByRole('button', { name: /^Select word / })).toHaveCount(3);
  await button(page, 'Move to next row').click();
  await expect(row.getByRole('button', { name: /^Select word / })).toHaveCount(2);
  await button(page, 'Optimize this page').click();
  await panel(page).getByLabel('Optimize this page').selectOption('Balance row spacing');
  await button(page, 'Preview adjustment').click();
  await page.screenshot({ path: info.outputPath('optimized.png') });
  await button(page, 'Apply').click();
  expect(await svg(page, 4)).toBe(other);
});
