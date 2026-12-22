import { expect, test, type Page } from '@playwright/test';
import type { Project } from '../src/model/schema';
import type { Settings } from '../src/settings/schema';
import { resetApp } from './support';

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await resetApp(page);
});

async function storedSettings(page: Page): Promise<Settings | null> {
  return ((await (await page.request.get('/api/settings')).json()) as { settings: Settings | null }).settings;
}

test('copying a prompt saves a version, and later edits become a change prompt', async ({ page }) => {
  await page.getByTestId('generate').click();
  await page.getByTestId('copy-prompt').click();
  await page.getByTestId('open-changes').click();
  await expect(page.getByTestId('no-changes')).toBeVisible();
  await page.getByTestId('studio-tab-colors').click();
  await page.getByTestId('palette-light').click();
  await page.getByTestId('apply-palette').click();

  await page.getByTestId('studio').click();
  await page.getByTestId('studio-tab-versions').click();
  const prompt = page.getByTestId('change-prompt');
  await expect(prompt).toContainText('Token `--color-background`: from `#eef1ec`');
  await expect(prompt).not.toContainText('Hero headline');

  await page.getByTestId('restore-version').click();
  await page.getByTestId('studio').click();
  await expect(page.getByTestId('version-list').getByRole('listitem')).toHaveCount(2);
});

test('inserts a ready section and saves a selection as a reusable one', async ({ page }) => {
  await page.keyboard.press('b');
  await page.getByTestId('block-faq').click();
  await expect(page.getByTestId('studio-dialog')).toBeHidden();
  await expect(page.getByText('4 elements selected')).toBeVisible();

  await page.keyboard.press('b');
  await page.getByLabel('Name for the 4 selected elements').fill('My FAQ');
  await page.getByTestId('save-block').click();
  await expect(page.getByTestId('saved-blocks')).toContainText('My FAQ');
});

test('the motion timeline edits when an element enters', async ({ page }) => {
  await page.keyboard.press('m');
  await page.getByTestId('motion-crisp').click();
  const bar = page.getByRole('slider', { name: 'Start time of See the menu' });
  const before = Number(await bar.getAttribute('aria-valuenow'));
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 6, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 126, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const dragged = Number(await bar.getAttribute('aria-valuenow'));
  expect(dragged).toBeGreaterThan(before + 100);
  await bar.focus();
  await page.keyboard.press('ArrowRight');
  await expect(bar).toHaveAttribute('aria-valuenow', String(dragged + 50));
});

test('flips the site to right-to-left', async ({ page }) => {
  await page.getByTestId('studio').click();
  await page.getByTestId('studio-tab-mirror').click();
  await page.getByTestId('apply-mirror').click();
  await page.getByTestId('generate').click();
  await expect(page.getByTestId('prompt-output')).toContainText('dir="rtl"');
  await expect(page.getByTestId('prompt-output')).toContainText('lang="ar"');
});

test('settings apply at once, follow the account and rebind shortcuts', async ({ page }) => {
  await page.keyboard.press('Control+,');
  await page.getByTestId('accent-ffb38a').click();
  await page.getByTestId('scale-large').click();
  await expect(page.locator('html')).toHaveCSS('font-size', '18px');

  await page.getByTestId('settings-tab-prompt').click();
  await page.getByLabel('House rules added to every prompt').fill('Use pnpm only.');
  await page.getByTestId('default-target-cursor').click();

  await page.getByTestId('settings-tab-shortcuts').click();
  const shortcut = page.getByTestId('shortcut-studio.blocks');
  await shortcut.click();
  await page.keyboard.press('v');
  await expect(page.getByText('Used by “Select tool”')).toBeVisible();
  await page.keyboard.press('j');
  await expect(shortcut).toHaveText('J');
  await expect.poll(async () => Object.keys((await storedSettings(page))?.shortcuts ?? {})).toContain('studio.blocks');

  await page.evaluate(() => localStorage.removeItem('intentora.settings'));
  await page.reload();
  await expect(page.locator('html')).toHaveCSS('--holo-sky', '#ffb38a');
  await expect(page.getByTestId('generate')).toBeVisible();
  await page.keyboard.press('j');
  await expect(page.getByTestId('studio-dialog')).toBeVisible();
  await page.getByTestId('modal-close').click();
  await page.getByTestId('generate').click();
  await expect(page.getByTestId('prompt-output')).toContainText('Use pnpm only.');
  await expect(page.getByTestId('target-cursor')).toHaveAttribute('aria-checked', 'true');

  await page.getByTestId('modal-close').click();
  await page.keyboard.press('Control+,');
  await page.getByTestId('settings-tab-data').click();
  const reset = page.waitForResponse((response) => response.url().endsWith('/api/settings') && response.request().method() === 'PUT');
  await page.getByTestId('reset-settings').click();
  await reset;
});

test('the command palette finds commands, pages and Arabic names', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await page.getByTestId('command-search').fill('menu');
  await page.getByRole('option', { name: /\/menu/ }).click();
  await expect(page.getByTestId('command-palette')).toBeHidden();

  await page.keyboard.press('Control+k');
  await page.getByTestId('command-search').fill('switch language');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Control+k');
  await page.getByTestId('command-search').fill('الالوان');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('studio-tab-colors')).toHaveAttribute('aria-current', 'page');
});

test('new projects start from the saved defaults, and drawing snaps to the grid', async ({ page }) => {
  await page.getByTestId('account-menu').click();
  await page.getByTestId('settings').click();
  await page.getByTestId('settings-tab-canvas').click();
  await page.getByTestId('snap').click();
  await page.getByLabel('Grid', { exact: true }).fill('40');
  await page.getByTestId('grid-none').click();
  await page.getByTestId('settings-tab-newProject').click();
  await page.getByTestId('settings-dialog').getByLabel('Site direction').selectOption('rtl');
  await page.getByTestId('modal-close').click();
  await expect(page.getByTestId('canvas')).toHaveCSS('background-image', 'none');

  await page.getByTestId('breadcrumb-projects').click();
  await page.getByTestId('new-project').click();
  await expect(page.getByLabel('Site direction')).toHaveValue('rtl');

  await page.keyboard.press('r');
  const box = (await page.getByTestId('canvas').boundingBox())!;
  await page.mouse.move(box.x + 303, box.y + 251);
  await page.mouse.down();
  await page.mouse.move(box.x + 467, box.y + 333, { steps: 5 });
  await page.mouse.up();
  const id = page.url().split('/').at(-1) ?? '';
  const drawn = async () => {
    const { project } = (await (await page.request.get(`/api/projects/${id}`)).json()) as { project: Project };
    return project.pages[0]?.elements[0]?.frames.desktop;
  };
  await expect.poll(drawn).toBeTruthy();
  for (const value of Object.values((await drawn()) ?? {})) expect(value % 40).toBe(0);

  await page.request.put('/api/settings', { headers: { 'x-intentora': '1' }, data: {} });
});

test('a setting changed right before leaving the page is still saved', async ({ page }) => {
  await page.keyboard.press('Control+,');
  await page.getByTestId('theme-ember').click();
  await page.goto('about:blank');
  await expect.poll(async () => (await storedSettings(page))?.appearance.theme).toBe('ember');
  await page.request.put('/api/settings', { headers: { 'x-intentora': '1' }, data: {} });
});
