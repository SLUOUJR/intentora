import { expect, test, type Page } from '@playwright/test';
import { resetApp } from './support';

type Spot = [x: number, y: number];

async function canvasBox(page: Page) {
  return (await page.getByTestId('canvas').boundingBox())!;
}

async function stroke(page: Page, ...spots: Spot[]) {
  const box = await canvasBox(page);
  const [start, ...rest] = spots.map(([x, y]): Spot => [box.x + x, box.y + y]);
  await page.mouse.move(...start);
  await page.mouse.down();
  for (const spot of rest) await page.mouse.move(...spot, { steps: 6 });
  await page.mouse.up();
}

async function promptText(page: Page): Promise<string> {
  await page.getByTestId('generate').click();
  const text = await page.getByTestId('prompt-output').innerText();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('prompt-dialog')).toBeHidden();
  return text;
}

test('draws an app flow by hand and turns it into pages', async ({ page }) => {
  await resetApp(page);
  await page.getByTestId('add-page').click();
  await page.getByTestId('tool-pen').click();
  await expect(page.getByTestId('pen-bar')).toBeVisible();
  await stroke(page, [230, 200], [350, 202], [349, 330], [231, 329], [232, 206]);
  await stroke(page, [520, 200], [640, 202], [639, 330], [521, 329], [522, 206]);
  await stroke(page, [358, 265], [508, 265], [490, 250], [508, 265], [490, 280]);

  const box = await canvasBox(page);
  for (const [x, name] of [[290, 'Login'], [580, 'Dashboard']] as const) {
    await page.getByTestId('tool-note').click();
    await page.mouse.click(box.x + x, box.y + 265);
    await page.getByTestId('note-editor').fill(name);
    await page.getByTestId('note-editor').press('Enter');
  }

  expect(await promptText(page)).toContain('Arrow from hand-drawn frame “Login” to hand-drawn frame “Dashboard”.');

  await page.getByTestId('pen-explain').click();
  await expect(page.getByTestId('assistant-reply')).toContainText('Arrow from hand-drawn frame “Login”');
  await page.getByRole('button', { name: 'Apply it to the design' }).click();
  await expect(page.getByTestId('assistant-reply').last()).toContainText('Added the page “Dashboard”');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

  await page.reload();
  await page.getByRole('button', { name: /^Page 3/ }).click();
  expect(await promptText(page)).toContain('Hand-drawn explanation');
});

test('erases, undoes and hides ink without touching the design', async ({ page }) => {
  await resetApp(page);
  const drawings = async () => ((await promptText(page)).match(/Freehand|Circled|Arrow|Line joining|Drew/g) ?? []).length;
  await page.getByTestId('tool-pen').click();
  await stroke(page, [300, 640], [330, 650], [310, 660], [340, 670]);
  expect(await drawings()).toBe(1);
  await page.getByTestId('tool-eraser').click();
  await stroke(page, [280, 660], [350, 660]);
  expect(await drawings()).toBe(0);
  await page.keyboard.press('Control+z');
  expect(await drawings()).toBe(1);
  await page.getByTestId('pen-done').click();
  await page.getByTestId('sketch-toggle').click();
  await expect(page.getByTestId('sketch-toggle')).toHaveAttribute('aria-label', 'Show the drawing');

  await page.getByTestId('build').click();
  await expect(page.frameLocator('[data-testid=build-preview]').locator('body')).not.toContainText('Freehand');
  const download = page.waitForEvent('download');
  await page.getByTestId('site-export-files').click();
  expect((await download).suggestedFilename()).toBe('lumen-coffee.zip');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('one finger draws, two fingers zoom without leaving ink', async ({ page }) => {
    await resetApp(page);
    await page.getByTestId('tool-pen').click();
    const assistant = await page.getByTestId('assistant-open').boundingBox();
    const clear = await page.getByTestId('pen-clear').boundingBox();
    expect(assistant!.y + assistant!.height).toBeLessThanOrEqual(clear!.y);
    const box = await canvasBox(page);
    const session = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: Spot[]) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x: box.x + x, y: box.y + y, id })) });

    await touch('touchStart', [80, 200]);
    for (const spot of [[120, 230], [180, 210], [240, 260]] as Spot[]) await touch('touchMove', spot);
    await touch('touchEnd');
    await expect(page.getByTestId('pen-explain')).toBeVisible();

    await page.getByTestId('pen-clear').click();
    await expect(page.getByTestId('pen-explain')).toBeHidden();
    const zoom = page.getByTestId('canvas').getByText(/^\d+%$/);
    const before = await zoom.textContent();
    await touch('touchStart', [150, 300]);
    await touch('touchStart', [150, 300], [230, 300]);
    for (const spread of [20, 50, 80]) await touch('touchMove', [150 - spread, 300], [230 + spread, 300]);
    await touch('touchEnd');
    await expect(zoom).not.toHaveText(before ?? '');
    await expect(page.getByTestId('pen-explain')).toBeHidden();
  });
});
