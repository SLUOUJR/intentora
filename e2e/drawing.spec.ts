import { expect, test, type Page } from '@playwright/test';
import { resetApp } from './support';

test.beforeEach(async ({ page }) => {
  await resetApp(page);
  await page.getByTestId('add-page').click();
});

async function draw(page: Page, tool: string, from: [number, number], to: [number, number]) {
  await page.getByTestId(`tool-${tool}`).click();
  const box = (await page.getByTestId('canvas').boundingBox())!;
  await page.mouse.move(box.x + from[0], box.y + from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + (from[0] + to[0]) / 2, box.y + (from[1] + to[1]) / 2);
  await page.mouse.move(box.x + to[0], box.y + to[1]);
  await page.mouse.up();
}

// A test can click before the canvas has painted what it just drew; a person cannot.
const nextPaint = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

const layers = (page: Page) => page.getByTestId('layers').locator('li');

test('types text on the canvas and keeps its box as tall as the words', async ({ page }) => {
  await draw(page, 'text', [250, 200], [400, 215]);
  const editor = page.getByTestId('canvas-text-editor');
  await expect(editor).toBeFocused();
  await editor.fill('A headline that needs more than one line');
  await editor.press('Escape');
  await expect(editor).toBeHidden();
  await expect(page.getByLabel('Text', { exact: true }).first()).toHaveValue('A headline that needs more than one line');

  const size = page.getByLabel('Font size');
  await size.press('Control+a');
  await size.pressSequentially('48');
  await expect(size).toHaveValue('48');
  await size.press('Tab');
  await expect(size).toHaveValue('48');

  const box = (await page.getByTestId('canvas').boundingBox())!;
  await nextPaint(page);
  await page.mouse.dblclick(box.x + 270, box.y + 215);
  await editor.fill('');
  await editor.press('Escape');
  await expect(layers(page)).toHaveCount(0);
});

test('a font that arrives during a drag does not interrupt it', async ({ page }) => {
  await draw(page, 'rect', [250, 200], [330, 240]);
  const x = page.getByLabel('X', { exact: true });
  const start = Number(await x.inputValue());
  const width = Number(await page.getByLabel('W', { exact: true }).inputValue());

  const box = (await page.getByTestId('canvas').boundingBox())!;
  await page.mouse.move(box.x + 290, box.y + 220);
  await page.mouse.down();
  await page.mouse.move(box.x + 310, box.y + 220);
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')));
  await nextPaint(page);
  await page.mouse.move(box.x + 410, box.y + 220);
  await page.mouse.up();
  await expect.poll(async () => Number(await x.inputValue()) - start).toBeGreaterThan(width);
});

test('draws a circle with a gradient and runs it', async ({ page }) => {
  await draw(page, 'circle', [300, 200], [400, 260]);
  const [width, height] = [page.getByLabel('W', { exact: true }), page.getByLabel('H', { exact: true })];
  expect(await width.inputValue()).toBe(await height.inputValue());
  await page.getByLabel('Fill #').fill('#b9a8ff');
  await page.getByLabel('Gradient to #').fill('7df3dc');
  await page.getByLabel('Shadow').selectOption('glow');
  await page.getByTestId('build').click();
  await page.getByTestId('site-route').selectOption({ label: 'Page 3' });
  const circle = page.frameLocator('[data-testid=build-preview]').locator('[data-route="/page-3"]:visible .el');
  await expect(circle).toHaveCSS('background-image', /linear-gradient\(135deg, rgb\(185, 168, 255\), rgb\(125, 243, 220\)\)/);
  await expect(circle).not.toHaveCSS('box-shadow', 'none');
});

test('makes the page longer, copies elements and aligns them', async ({ page }) => {
  await page.getByTestId('zoom-fit').click();
  await expect(page.getByLabel('Page height')).toHaveValue('1600');
  await page.getByTestId('canvas').hover();
  await page.mouse.wheel(0, 5000);
  await page.getByTestId('extend-page').click();
  await expect(page.getByLabel('Page height')).toHaveValue('2200');
  await page.mouse.wheel(0, -5000);

  await draw(page, 'rect', [250, 200], [330, 240]);
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect(layers(page)).toHaveCount(2);
  await page.keyboard.press('Control+a');
  await page.getByTestId('align-left').click();
  await layers(page).first().getByRole('button').first().click();
  const x = await page.getByLabel('X', { exact: true }).inputValue();
  await layers(page).last().getByRole('button').first().click();
  await expect(page.getByLabel('X', { exact: true })).toHaveValue(x);
});

test('lets a name be cleared while typing a new one', async ({ page }) => {
  const name = page.getByLabel('Page name');
  await name.press('Control+a');
  await name.press('Backspace');
  await expect(name).toHaveValue('');
  await name.pressSequentially('Pricing');
  await expect(name).toHaveValue('Pricing');
  await name.fill('');
  await name.blur();
  await expect(name).not.toHaveValue('');
});

test('a drawn dialog opens and its close button can be pressed', async ({ page }) => {
  await draw(page, 'rect', [250, 120], [350, 160]);
  await page.getByLabel('Component').selectOption('button');
  await page.getByLabel('Text', { exact: true }).first().fill('Open details');
  await page.getByLabel('Text', { exact: true }).first().blur();
  await draw(page, 'rect', [250, 220], [420, 330]);
  await page.getByLabel('Component').selectOption('modal');
  await page.getByLabel('Name', { exact: true }).fill('Details');
  await layers(page).filter({ hasText: 'Open details' }).getByRole('button').first().click();
  await page.getByTestId('tab-behavior').click();
  await page.getByLabel('Action').selectOption('openModal');
  await page.getByLabel('Target', { exact: true }).fill('Details');
  await page.getByTestId('build').click();
  await page.getByTestId('site-route').selectOption({ label: 'Page 3' });
  const site = page.frameLocator('[data-testid=build-preview]');
  // By keyboard, as the browser can hand a mouse click to the editor while the sandboxed frame is new.
  await site.getByRole('button', { name: 'Open details' }).press('Enter');
  await expect(site.locator('dialog[open]')).toBeVisible();
  // The preview is scaled down, which throws off the hit test in locator.click.
  await expect(async () => {
    const close = (await site.locator('dialog[open] .dialog-close').boundingBox())!;
    await page.mouse.click(close.x + close.width / 2, close.y + close.height / 2);
    await expect(site.locator('dialog[open]')).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 5000 });
});
