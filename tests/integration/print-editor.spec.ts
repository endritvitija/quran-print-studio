import { expect, Page, test } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ page, baseURL }) => {
  test.skip(
    !baseURL?.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/),
    'Local rendering only',
  );
  await page.route('**/*', (route) =>
    route.request().url().startsWith(baseURL!) ? route.continue() : route.abort(),
  );
  await page.goto('/print-studio');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
});
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const project = async (page: Page, label: string) => {
  await page.getByTitle('Project menu').click();
  await button(page, label).click();
};
const paper = (page: Page, n = 1) =>
  page.getByRole('article', { name: `Book page ${n}`, exact: true });
const svg = (page: Page, n = 1) => paper(page, n).locator('div > svg').first().innerHTML();
test('search, outline, ranked commands and keyboard focus navigate generated pages', async ({
  page,
}) => {
  await button(page, 'Outline').click();
  await button(page, 'Show ayahs of El-Bekare').click();
  await button(page, '2:5').click();
  const number = page.getByRole('spinbutton', { name: 'Page number', exact: true });
  await expect(number).toHaveValue('2');
  await button(page, 'Thumbnails').click();
  await page.locator('#filter-pages').selectOption('6');
  await expect(page.getByRole('button', { name: /^Go to page / })).toHaveCount(2);
  await button(page, 'Facing').click();
  await page.keyboard.press('Control+k');
  await page.getByLabel('Search commands').fill('translation size');
  await page.keyboard.press('Enter');
  await expect(page.locator('#design-translation')).toBeFocused();
  await button(page, 'Single').click();
  await page.keyboard.press('Control+f');
  const input = page.getByLabel('Search Quran');
  await expect(input).toBeFocused();
  await input.fill('Xhuzi 30');
  await expect(button(page, 'Xhuzi 30')).toBeVisible();
  await input.fill('2:255');
  await input.press('Enter');
  await expect.poll(async () => Number(await number.inputValue())).toBeGreaterThan(6);
  await expect(page.locator('article')).toHaveCount(1);
});
test('selection, rulers, focus, resize and theme do not alter the printed SVG', async ({
  page,
}) => {
  const before = await svg(page);
  await paper(page).locator('text[direction=rtl]').first().click();
  await expect(page.locator('#inspect-size')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#inspect-size')).toHaveCount(0);
  await paper(page).locator('text:has(tspan)').first().click();
  await expect(page.locator('#inspect-titleArabic')).toBeChecked();
  await page.keyboard.press('Escape');
  await button(page, 'Rulers').click();
  const ruler = paper(page).getByRole('slider', { name: 'Top margin ruler', exact: true });
  await expect(ruler).toHaveAttribute('aria-valuenow', '12');
  await ruler.press('ArrowDown');
  await expect(ruler).not.toHaveAttribute('aria-valuenow', '12');
  await button(page, 'Undo').click();
  await expect(ruler).toHaveAttribute('aria-valuenow', '12');
  await page.getByLabel('Book settings width').press('ArrowRight');
  await button(page, 'More options').click();
  await button(page, 'Appearance').click();
  await button(page, 'Dark').click();
  await button(page, 'Close').click();
  await button(page, 'Focus mode').click();
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await expect(ruler).toHaveCount(0);
  await button(page, 'Exit focus mode').click();
  await expect(page.getByRole('complementary')).toHaveCount(2);
  expect(await svg(page)).toBe(before);
});
test('opening changes stay local and snapshot restoration is reversible', async ({ page }) => {
  const original = await svg(page);
  await button(page, 'Next page').click();
  const third = await svg(page, 3);
  await button(page, 'Previous page').click();
  await project(page, 'Version history');
  await page.getByLabel('Version name').fill('Initial');
  await button(page, 'Create version').click();
  await button(page, 'Close').click();
  await button(page, 'Layout').click();
  await page.getByText('Opening pages', { exact: true }).click();
  await page.locator('#flow-openingVertical').selectOption('Bottom');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  expect(await svg(page)).not.toBe(original);
  await button(page, 'Next page').click();
  expect(await svg(page, 3)).toBe(third);
  await button(page, 'Previous page').click();
  await expect(button(page, 'All changes saved')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Layout')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await project(page, 'Version history');
  await button(page, 'Restore').click();
  await expect(page.locator('#flow-openingVertical')).toHaveValue('Center');
  await button(page, 'Undo').click();
  await expect(page.locator('#flow-openingVertical')).toHaveValue('Bottom');
});
test('theme persists before hydration and follows system changes without altering paper', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const original = await svg(page);
  const root = page.locator('html');
  await button(page, 'More options').click();
  await button(page, 'Appearance').click();
  await button(page, 'Dark').click();
  await expect(button(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Close').click();
  await expect(page.locator('header').first()).toHaveCSS('background-color', 'rgb(44, 44, 44)');
  await expect(paper(page)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const chunks = '**/_next/static/chunks/**';
  await page.route(chunks, (route) => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(root).toHaveAttribute('data-studio-theme', 'dark');
  await expect(root).toHaveCSS('background-color', 'rgb(30, 30, 30)');
  await page.unroute(chunks);
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await button(page, 'More options').click();
  await button(page, 'Appearance').click();
  await expect(button(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'System').click();
  await expect(root).toHaveAttribute('data-studio-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-studio-theme', 'dark');
  await button(page, 'Light').click();
  await expect(root).toHaveAttribute('data-studio-theme', 'light');
  expect(await svg(page)).toBe(original);
});
test('current preview export validates only the generated pages and checks the file', async ({
  page,
}, info) => {
  await button(page, 'More options').click();
  await button(page, 'Appearance').click();
  await button(page, 'Dark').click();
  await button(page, 'Close').click();
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/print-studio/words')) requests.push(r.url());
  });
  await button(page, '0 warnings').click();
  await button(page, 'Validate preview range').click();
  await expect(page.getByRole('dialog')).toContainText('Drawing and layout checks');
  await button(page, 'Close').click();
  await button(page, 'Export PDF').click();
  await page.locator('#print-content').selectOption('Current preview');
  await page.locator('#export-file').fill('Sample');
  const file = page.waitForEvent('download');
  await button(page, 'Generate PDF').click();
  expect((await file).suggestedFilename()).toBe('Sample.pdf');
  await (await file).saveAs(info.outputPath('Dark-six.pdf'));
  expect(requests).toEqual([]);
  await button(page, '0 warnings').click();
  await page.locator('#check-scope').selectOption('Exported PDF');
  await button(page, 'Validate exported PDF').click();
  await expect(page.getByRole('dialog')).toContainText('Exported PDF checked · 6 pages');
});

test('arrow keys turn spreads and pages in binding order without stealing input focus', async ({
  page,
}) => {
  const number = page.getByRole('spinbutton', { name: 'Page number', exact: true });
  const turn = async (key: string, expected: number) => {
    await page.keyboard.press(key);
    await expect(number).toHaveValue(String(expected));
    await expect(paper(page, expected)).toBeVisible();
  };
  await turn('ArrowRight', 1);
  await turn('ArrowLeft', 3);
  await turn('ArrowLeft', 5);
  await turn('ArrowLeft', 5);
  await turn('ArrowRight', 3);
  await number.press('ArrowLeft');
  await expect(number).toHaveValue('3');
  await button(page, 'Edit page').click();
  await turn('ArrowLeft', 4);
  await button(page, 'Done editing').click();
  await button(page, 'Single').click();
  await turn('ArrowRight', 3);
  await button(page, 'Continuous').click();
  await turn('ArrowLeft', 4);
  await button(page, 'Single').click();
  await page.locator('#page-settings summary').filter({ hasText: 'Document' }).click();
  await page
    .locator('#page-settings')
    .getByLabel('Binding', { exact: true })
    .selectOption('Left to right');
  await expect(page.getByRole('status')).toHaveText('Preview checked');
  await page.getByRole('region', { name: 'Document workspace' }).focus();
  await turn('ArrowRight', 5);
  await turn('ArrowLeft', 4);
  await paper(page, 4)
    .getByRole('slider', { name: 'Inner margin', exact: true })
    .press('ArrowLeft');
  await expect(number).toHaveValue('4');
});
