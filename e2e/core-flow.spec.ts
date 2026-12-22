import { expect, test } from '@playwright/test';
import { resetApp } from './support';

test.beforeEach(async ({ page }) => {
  await resetApp(page);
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
  await page.getByTestId('account-menu').click();
  await page.getByTestId('language-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByTestId('generate')).toHaveText('ولّد البرومت');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('saves the project to the server and keeps it after a reload', async ({ page }) => {
  const status = page.getByTestId('save-status');
  await page.getByRole('button', { name: 'Add page' }).click();
  await expect(page.getByText('Page 3')).toBeVisible();
  await expect(status).toHaveAttribute('data-status', 'saving');
  await expect(status).toHaveAttribute('data-status', 'saved');
  await page.reload();
  await expect(page.getByText('Page 3')).toBeVisible();
});

test('is ready for a shortcut and a drawing the moment the editor appears', async ({ page }) => {
  await page.getByTestId('breadcrumb-projects').click();
  await page.evaluate(() => {
    // The observer runs right after the editor enters the page, before anyone could react.
    new MutationObserver((_, observer) => {
      if (!document.querySelector('[data-testid="tool-rect"]')) return;
      observer.disconnect();
      document.body.dataset.canvasReady = String(document.querySelector('[data-testid="canvas"] canvas') !== null);
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true }));
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByTestId('project-card').click();
  await expect(page.getByTestId('tool-rect')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('body')).toHaveAttribute('data-canvas-ready', 'true');
});
