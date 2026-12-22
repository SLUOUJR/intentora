import { expect, test, type Page } from '@playwright/test';
import { resetApp } from './support';

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}

const field = async (page: Page, label: string) => Number(await page.getByLabel(label, { exact: true }).inputValue());

test('keeps an element inside the site while drawing, dragging and typing', async ({ page }) => {
  await resetApp(page);
  await page.getByRole('button', { name: 'Add page' }).click();
  const box = (await page.getByTestId('canvas').boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + 260 };

  await page.getByTestId('tool-rect').click();
  await drag(page, middle, { x: box.x + box.width - 4, y: middle.y + 80 });
  expect((await field(page, 'X')) + (await field(page, 'W'))).toBe(1440);

  await drag(page, { x: middle.x + 40, y: middle.y + 40 }, { x: box.x + 4, y: middle.y + 40 });
  expect(await field(page, 'X')).toBe(0);

  await page.getByLabel('X', { exact: true }).fill('9999');
  expect((await field(page, 'X')) + (await field(page, 'W'))).toBe(1440);
});

test('mobile follows desktop until it is edited, and can follow again', async ({ page }) => {
  await resetApp(page);
  const companion = page.getByTestId('companion');
  await expect(companion).toContainText('Follows desktop');

  await page.getByTestId('viewport-mobile').click();
  await page.getByTestId('layers').getByText('First-order promo').click();
  expect(await field(page, 'W')).toBe(358);
  const automatic = await field(page, 'Y');
  await page.getByLabel('Y', { exact: true }).fill(String(automatic + 60));

  await page.getByTestId('viewport-desktop').click();
  await expect(companion).toContainText('Edited separately');
  await page.getByTestId('layers').getByText('First-order promo').click();
  await page.keyboard.press('Escape');
  await page.getByTestId('match-desktop').click();
  await expect(companion).toContainText('Follows desktop');

  await page.getByTestId('viewport-mobile').click();
  await page.getByTestId('layers').getByText('First-order promo').click();
  expect(await field(page, 'Y')).toBe(automatic);
});

test('keeps the tools and the top bar in place on a small laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await resetApp(page);
  const canvas = (await page.getByTestId('canvas').boundingBox())!;
  for (const tool of ['tool-select', 'preview-enter']) {
    const button = (await page.getByTestId(tool).boundingBox())!;
    expect(button.x).toBeGreaterThanOrEqual(canvas.x);
    expect(button.x + button.width).toBeLessThanOrEqual(canvas.x + canvas.width);
  }

  await page.getByLabel('Project name').fill('A project with a name far too long for the top bar');
  for (const locale of ['en', 'ar']) {
    await page.evaluate((value) => localStorage.setItem('intentora.locale', value), locale);
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    for (const control of ['project-name', 'generate', 'account-menu']) await expect(page.getByTestId(control)).toBeInViewport({ ratio: 1 });
  }
});

test('uses the touch layout on a tablet', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await resetApp(page);
  await expect(page.getByTestId('sheet-pages')).toBeVisible();
  await expect(page.getByTestId('layers')).toHaveCount(0);
});
