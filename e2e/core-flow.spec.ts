import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => new Promise<void>((resolve) => {
    localStorage.clear();
    const request = indexedDB.deleteDatabase('intentora');
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  }));
  await page.reload();
  await expect(page.getByTestId('canvas').locator('canvas').first()).toBeVisible();
});

test('sketch a button, give it behavior, and generate a prompt', async ({ page }) => {
  await page.getByRole('button', { name: 'Add page' }).click();
  await page.getByTestId('tool-rect').click();

  const canvas = page.getByTestId('canvas');
  const box = (await canvas.boundingBox())!;
  const start = { x: box.x + box.width / 2 - 60, y: box.y + 220 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 70, start.y + 20, { steps: 4 });
  await page.mouse.move(start.x + 120, start.y + 34, { steps: 4 });
  await page.mouse.up();

  await expect(page.getByTestId('suggestion')).toContainText('Button');
  await page.getByTestId('apply-suggestion').click();
  await page.getByLabel('Name').fill('Join waitlist');
  await page.locator('#element-text-input').fill('Join the waitlist');

  await page.getByTestId('tab-behavior').click();
  await page.getByLabel('Appears').selectOption('afterDelay');
  await page.getByLabel('Delay (ms)').fill('2500');
  await page.getByLabel('Motion').selectOption('fade');
  await page.getByLabel('Effect').selectOption('glow');
  await page.getByLabel('Action').selectOption('openModal');
  await page.getByLabel('Target', { exact: true }).fill('Waitlist form');

  await page.getByTestId('generate').click();
  const output = page.getByTestId('prompt-output');
  await expect(output).toContainText('Button “Join waitlist”');
  await expect(output).toContainText('Hidden on load; appears after 2500ms and fades in');
  await expect(output).toContainText('On hover: gets a soft glow in the accent color');
  await expect(output).toContainText('On click: opens a modal: Waitlist form');

  await page.getByTestId('target-v0').click();
  await expect(output).toContainText('Use Next.js App Router');
});

test('switches the interface to Arabic with right-to-left layout', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByTestId('language-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByTestId('generate')).toHaveText('ولّد البرومت');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('keeps the project after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Add page' }).click();
  await expect(page.getByText('Page 3')).toBeVisible();
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByText('Page 3')).toBeVisible();
});
