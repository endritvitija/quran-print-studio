import { expect, Locator, Page, test } from '@playwright/test';

test.use({ viewport: { width: 1560, height: 1050 } });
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
  await page.getByTitle('Single').click();
  await page
    .getByRole('complementary', { name: 'Page settings' })
    .getByText('Margins', { exact: true })
    .click();
});

const field = (page: Page, name: string) =>
  page
    .getByRole('complementary', { name: 'Page settings' })
    .getByRole('spinbutton', { name, exact: true });
const sheet = (page: Page, n = 1) =>
  page.getByRole('article', { name: `Book page ${n}`, exact: true });
const slider = (page: Page, name: string, n = 1) =>
  sheet(page, n).getByRole('slider', { name, exact: true });
const cancel = async (page: Page) => {
  await page.keyboard.press('Escape');
  await page.mouse.up();
};

async function drag(page: Page, target: Locator, dx: number, dy: number, n = 1) {
  const paper = (await sheet(page, n).boundingBox())!;
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (dx * paper.width) / 176, y + (dy * paper.height) / 250, { steps: 5 });
  await expect(page.getByRole('tooltip')).toContainText('step');
}

test('focused margin inputs highlight the corresponding live page guides', async ({
  page,
}, info) => {
  const top = field(page, 'Top');
  const guide = slider(page, 'Top margin');
  const tip = sheet(page).getByRole('tooltip');
  await top.click();
  await expect(tip).toHaveText('Top margin · 12 mm');
  const border = () => guide.evaluate((node) => getComputedStyle(node, '::before').borderTop);
  expect(await border()).toContain('solid rgb(59, 130, 246)');
  const before = (await guide.boundingBox())!;
  await top.fill('10');
  await expect(tip).toHaveText('Top margin · 10 mm');
  expect((await guide.boundingBox())!.y).toBeLessThan(before.y);
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await expect(top).toBeFocused();
  await page.screenshot({ path: info.outputPath('focused-top.png') });
  await top.press('Tab');
  await expect(tip).toHaveText('Bottom margin · 14 mm');
  expect(await border()).toContain('dashed');
  await field(page, 'Header height').focus();
  await expect(tip).toHaveText('Header height · 6 mm');
  await field(page, 'Footer height').focus();
  await expect(tip).toHaveText('Footer height · 7 mm');
  await field(page, 'Binding gutter').fill('0');
  await expect(tip).toHaveText('Binding gutter · 0 mm');
  await field(page, 'Bleed').focus();
  await expect(tip).toHaveText('Bleed · 0 mm');
  await field(page, 'Bleed').fill('3');
  await expect(tip).toHaveText('Bleed · 3 mm');
  await field(page, 'Bleed').blur();
  await expect(tip).toHaveCount(0);
  await page.getByTitle('Facing').click();
  await field(page, 'Inner').focus();
  await expect(tip).toHaveText('Inner margin · 16 mm');
  await expect(sheet(page, 2).getByRole('tooltip')).toHaveText('Inner margin · 16 mm');
  await expect(sheet(page, 2).getByRole('slider', { name: 'Inner margin' })).toHaveAttribute(
    'aria-valuenow',
    '16',
  );
  await page.screenshot({ path: info.outputPath('focused-facing.png') });
  await page.getByTitle('Show guides').click();
  await page.getByLabel('Page guides').selectOption('Hidden');
  await page.getByTitle('Show guides').click();
  await top.focus();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('dragging margins, reservations, gutter and corners syncs live and cancels cleanly', async ({
  page,
}, info) => {
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  const top = slider(page, 'Top margin');
  await page.mouse.move(5, 5);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await shot('01-clean');
  await top.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Top margin · 12 mm');
  await shot('02-top');
  await drag(page, slider(page, 'Outer margin'), 3, 0);
  await expect(field(page, 'Outer')).toHaveValue('13');
  await shot('03-left');
  await cancel(page);
  await drag(page, slider(page, 'Bottom margin'), 0, -5);
  await expect(field(page, 'Bottom')).toHaveValue('19');
  await shot('04-bottom');
  await cancel(page);
  await drag(page, slider(page, 'Header height'), 0, 3);
  await expect(field(page, 'Header height')).toHaveValue('9');
  await expect(field(page, 'Top')).toHaveValue('12');
  await shot('06-header');
  await cancel(page);
  await drag(page, slider(page, 'Footer height'), 0, -3);
  await expect(field(page, 'Footer height')).toHaveValue('10');
  await expect(field(page, 'Bottom')).toHaveValue('14');
  await cancel(page);
  await drag(page, slider(page, 'Binding gutter'), -3, 0);
  await expect(field(page, 'Binding gutter')).toHaveValue('5');
  await expect(field(page, 'Inner')).toHaveValue('16');
  await shot('07-gutter');
  await cancel(page);
  await drag(page, sheet(page).getByRole('button', { name: 'top-left corner' }), 2, 4);
  await expect(field(page, 'Outer')).toHaveValue('12');
  await expect(field(page, 'Top')).toHaveValue('16');
  await shot('08-corner');
  await page.mouse.up();
  await page.keyboard.press('Control+z');
  await expect(field(page, 'Top')).toHaveValue('12');
  await expect(field(page, 'Outer')).toHaveValue('10');
  await expect(page.getByTitle('Undo')).toBeDisabled();
  await page.keyboard.press('Meta+Shift+z');
  await expect(field(page, 'Top')).toHaveValue('16');
  await expect(field(page, 'Outer')).toHaveValue('12');
  await page.getByTitle('Undo').click();
  await page.getByTitle('Facing').click();
  await drag(page, slider(page, 'Inner margin', 2), -5, 0, 2);
  await expect(slider(page, 'Inner margin')).toHaveAttribute('aria-valuenow', '21');
  await expect(field(page, 'Binding gutter')).toHaveValue('2');
  await shot('05-facing');
  await cancel(page);
  await expect(field(page, 'Inner')).toHaveValue('16');
  await expect(page.getByTitle('Undo')).toBeDisabled();
});

test('precision, numeric editor, guide modes, capture and scroll follow the paper', async ({
  page,
}) => {
  const top = slider(page, 'Top margin');
  await top.dblclick();
  const edit = page.getByRole('dialog', { name: 'Edit measurement' }).getByRole('spinbutton');
  await edit.fill('13');
  await edit.press('ArrowUp');
  await edit.press('Enter');
  await expect(field(page, 'Top')).toHaveValue('13.5');
  await top.press('Alt+ArrowUp');
  await top.press('Shift+ArrowDown');
  await expect(field(page, 'Top')).toHaveValue('12.6');
  await top.press('Enter');
  await edit.fill('20');
  await edit.press('Escape');
  await expect(field(page, 'Top')).toHaveValue('12.6');
  await field(page, 'Top').fill('12');
  await expect(top).toHaveAttribute('aria-valuenow', '12');
  await drag(page, top, 0, 5);
  await expect(field(page, 'Top')).toHaveValue('17');
  await cancel(page);
  await page.getByTitle('Show guides').click();
  const mode = page.getByLabel('Page guides');
  await page.getByLabel('Lock guides').check();
  await expect(top).toHaveCSS('pointer-events', 'none');
  await page.getByLabel('Lock guides').uncheck();
  await mode.selectOption('Hidden');
  await expect(top).toHaveCount(0);
  await mode.selectOption('Always visible');
  await page.getByTitle('Show guides').click();
  await page.keyboard.press('g');
  await expect(top).toHaveCount(0);
  await page.keyboard.press('g');
  await page.getByLabel('Zoom', { exact: true }).selectOption('Actual size');
  await drag(page, top, 0, 5);
  await expect(field(page, 'Top')).toHaveValue('17');
  await page.mouse.move(25, 25);
  await expect(field(page, 'Top')).toHaveValue('0');
  await expect(page.getByRole('tooltip')).toContainText('Minimum');
  await page.mouse.up();
  await expect(field(page, 'Top')).toHaveValue('0');
  await page.getByTitle('Undo').click();
  await page.getByTitle('Continuous').click();
  await page.getByTitle('Next page').click();
  await drag(page, slider(page, 'Top margin', 2), 0, 5, 2);
  await expect(field(page, 'Top')).toHaveValue('17');
  await slider(page, 'Top margin', 2).dispatchEvent('pointercancel');
  await page.mouse.up();
  await expect(field(page, 'Top')).toHaveValue('12');
  await expect(page.getByRole('spinbutton', { name: 'Page number', exact: true })).toHaveValue('2');
});

test('a changed margin reaches the PDF but editor overlays never do', async ({ page }, info) => {
  test.setTimeout(180000);
  await page.getByTitle('Show guides').click();
  await page.getByLabel('Page guides').selectOption('Always visible');
  await page.getByRole('checkbox', { name: 'Margins', exact: true }).check();
  await page.getByTitle('Show guides').click();
  await drag(page, slider(page, 'Top margin'), 0, 5);
  await page.mouse.up();
  await expect(page.getByTitle('Export PDF')).toBeEnabled({ timeout: 90000 });
  await expect(field(page, 'Top')).toHaveValue('17');
  await page.getByTitle('Export PDF').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('select').first().selectOption('Generated pages');
  await dialog.getByLabel('Last page').fill('2');
  const payload = page.waitForRequest('**/api/print-studio/pdf', { timeout: 60000 });
  const file = page.waitForEvent('download', { timeout: 90000 });
  await dialog.getByText('Generate PDF').click();
  const request = (await payload).postDataJSON();
  expect(request.settings.top).toBe(17);
  expect(request.pages).toHaveLength(2);
  expect(JSON.stringify(request)).not.toMatch(
    /#2563eb|#94a3b8|#12827a|Top margin|Binding gutter|guide-visibility/i,
  );
  await (await file).saveAs(info.outputPath('09-publication.pdf'));
});

test('physical drag distances survive zoom, fullscreen, and left-to-right facing pages', async ({
  page,
}) => {
  test.setTimeout(150000);
  const top = slider(page, 'Top margin');
  const zoom = page.getByLabel('Zoom', { exact: true });
  await zoom.selectOption('Fit width');
  await drag(page, top, 0, 5);
  await expect(field(page, 'Top')).toHaveValue('17');
  await cancel(page);
  await zoom.selectOption('Actual size');
  for (let i = 0; i < 5; i += 1) {
    // eslint-disable-next-line no-await-in-loop -- Each step is relative to the preceding scale.
    await page.getByTitle('Zoom out').click();
  }
  await drag(page, top, 0, 5);
  await expect(field(page, 'Top')).toHaveValue('17');
  await cancel(page);
  await zoom.selectOption('Fit page');
  await page.getByTitle('Fullscreen').click();
  await page.locator('#page-settings summary').filter({ hasText: 'Document' }).click();
  await page
    .locator('#page-settings')
    .getByLabel('Binding', { exact: true })
    .selectOption('Left to right');
  await expect(page.getByRole('status')).toHaveText('Preview checked', { timeout: 90000 });
  await expect(field(page, 'Inner')).toBeVisible();
  await page.getByTitle('Facing').click();
  await drag(page, slider(page, 'Inner margin', 2), 5, 0, 2);
  await expect(field(page, 'Inner')).toHaveValue('21');
  await expect(slider(page, 'Inner margin', 1)).toHaveAttribute('aria-valuenow', '21');
  await cancel(page);
  await drag(page, slider(page, 'Outer margin', 2), -5, 0, 2);
  await expect(field(page, 'Outer')).toHaveValue('15');
  await cancel(page);
});

test.describe('touch guides', () => {
  test.use({ hasTouch: true, deviceScaleFactor: 2 });
  test('touch capture respects physical units and Reset margins is undoable', async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    const top = slider(page, 'Top margin');
    const box = (await top.boundingBox())!;
    const paper = (await sheet(page).boundingBox())!;
    const x = box.x + box.width * 0.65;
    const y = box.y + box.height / 2 + 3;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y + (10 * paper.height) / 250 }],
    });
    await expect(field(page, 'Top')).toHaveValue('22');
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(field(page, 'Top')).toHaveValue('22');
    await page.getByTitle('Show guides').click();
    await page.getByRole('button', { name: 'Reset margins' }).click();
    await expect(field(page, 'Top')).toHaveValue('12');
    await page.getByTitle('Undo').click();
    await expect(field(page, 'Top')).toHaveValue('22');
  });
});

test('resizing a full-book preview retains the current passage and preserves opening space', async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.getByText('Calculate exact page count', { exact: true }).first().click();
  await expect(page.getByRole('status')).toHaveText('Layout checked');
  const number = page.getByRole('spinbutton', { name: 'Page number', exact: true });
  await number.fill('101');
  await number.press('Enter');
  await expect(sheet(page, 101)).toBeVisible();
  const firstWord = await sheet(page, 101)
    .locator('text[direction="rtl"][aria-label]')
    .first()
    .getAttribute('aria-label');
  await drag(page, slider(page, 'Top margin', 101), 0, 5, 101);
  await page.mouse.up();
  await expect(page.getByTitle('Export PDF')).toBeEnabled({ timeout: 90000 });
  await expect(page.getByTitle('Preview range')).toContainText('Full book');
  expect(Number(await number.inputValue())).toBeGreaterThan(6);
  const words = await page
    .getByRole('article')
    .locator('text[direction="rtl"][aria-label]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label')));
  expect(words).toContain(firstWord);
  await number.fill('1');
  await number.press('Enter');
  await drag(page, slider(page, 'Inner margin'), -165, 0);
  await expect(page.getByRole('tooltip')).toContainText(/opening|Minimum content/);
  await cancel(page);
  await expect(field(page, 'Inner')).toHaveValue('16');
});
