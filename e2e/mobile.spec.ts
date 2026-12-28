import { expect, test, type Page } from '@playwright/test';
import { appVersion, resetApp } from './support';

test.describe('desktop onboarding', () => {
  test('first visit runs the guided tour once, pointing at each control', async ({ page }) => {
    await resetApp(page, { onboarding: true });
    const tour = page.getByTestId('tour');
    await expect(tour).toContainText('Welcome to Intentora');
    await page.getByTestId('tour-next').click();
    await expect(tour).toContainText('Drawing tools');
    await expect(tour.locator('[data-side]')).not.toHaveAttribute('data-side', 'center');

    for (let step = 0; step < 20 && (await page.getByTestId('tour-skip').isVisible()); step += 1) await page.getByTestId('tour-next').click();
    await expect(tour).toContainText('Run the site');
    await page.getByTestId('tour-next').click();
    await expect(tour).toBeHidden();

    await page.reload();
    await expect(page.getByTestId('canvas').locator('canvas').first()).toBeVisible();
    await expect(tour).toBeHidden();
    await page.getByTestId('guide').click();
    await expect(tour).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tour).toBeHidden();
  });

  test('shows the version and its release notes', async ({ page }) => {
    await resetApp(page);
    await page.getByTestId('account-menu').click();
    await page.getByTestId('version').click();
    await expect(page.getByTestId('whats-new')).toContainText(`What’s new in v${appVersion}`);
    await expect(page.getByTestId('source-link')).toHaveAttribute('href', 'https://github.com/SLUOUJR/intentora');
    await page.getByTestId('whats-new-close').click();
    await expect(page.getByTestId('whats-new')).toBeHidden();
  });
});

async function pinch(page: Page, center: { x: number; y: number }, from: number, to: number) {
  const session = await page.context().newCDPSession(page);
  const points = (gap: number) => [
    { x: center.x - gap / 2, y: center.y, id: 0 },
    { x: center.x + gap / 2, y: center.y, id: 1 },
  ];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(from) });
  for (let step = 1; step <= 6; step += 1) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(from + ((to - from) * step) / 6) });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('phone layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('uses a phone layout with slide-up panels and pinch to zoom', async ({ page }) => {
    await resetApp(page);
    await expect(page.getByTestId('viewport-mobile')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('layers')).toBeHidden();

    await page.getByTestId('sheet-layers').click();
    await page.getByTestId('sheet-panel-layers').getByText('Why Lumen').click();
    await page.getByTestId('sheet-edit').click();
    await expect(page.getByTestId('sheet-panel-edit').getByTestId('tab-behavior')).toBeVisible();
    await page.getByTestId('sheet-edit').click();
    await expect(page.getByTestId('sheet-panel-edit')).toBeHidden();

    await page.getByTestId('sheet-pages').click();
    await page.getByTestId('sheet-panel-pages').getByRole('button', { name: /^Menu/ }).click();
    await page.getByRole('button', { name: 'Close panel' }).last().click();

    const zoomLabel = page.getByTestId('canvas').getByText(/^\d+%$/);
    const before = Number((await zoomLabel.textContent())?.replace('%', ''));
    const box = (await page.getByTestId('canvas').boundingBox())!;
    await pinch(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, 80, 240);
    await expect.poll(async () => Number((await zoomLabel.textContent())?.replace('%', ''))).toBeGreaterThan(before * 2);

    await page.getByTestId('more').click();
    await page.getByTestId('sheet-panel-more').getByTestId('language-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    await page.getByTestId('generate').click();
    const dialog = page.getByTestId('prompt-dialog');
    const dialogBox = (await dialog.boundingBox())!;
    expect(dialogBox.width).toBeGreaterThanOrEqual(389);
  });

  test('runs the phone version of the tour', async ({ page }) => {
    await resetApp(page, { onboarding: true });
    const tour = page.getByTestId('tour');
    await expect(tour).toBeVisible();
    const titles: string[] = [];
    for (let step = 0; step < 12 && (await tour.isVisible()); step += 1) {
      titles.push((await tour.locator('#tour-title').textContent()) ?? '');
      const callout = (await tour.locator('[data-side]').boundingBox())!;
      expect(callout.x).toBeGreaterThanOrEqual(0);
      expect(callout.x + callout.width).toBeLessThanOrEqual(390);
      await page.getByTestId('tour-next').click();
    }
    expect(titles).toContain('Panels');
    expect(titles).toContain('More actions');
    expect(titles).not.toContain('Layers');
  });
});
