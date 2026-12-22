import { expect, test, type Page } from '@playwright/test';
import { resetApp } from './support';

const MOCK_BASE = 'https://llm.mock.test/v1';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };

async function mockModel(page: Page, reply: (body: { messages: { role: string; content: string }[] }) => string) {
  const requests: { authorization: string | undefined; body: unknown }[] = [];
  await page.route(`${MOCK_BASE}/**`, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (request.url().endsWith('/models')) return route.fulfill({ headers: CORS, json: { data: [{ id: 'mock-large' }, { id: 'mock-small' }] } });
    const body = request.postDataJSON() as { messages: { role: string; content: string }[] };
    requests.push({ authorization: await request.headerValue('authorization') ?? undefined, body });
    return route.fulfill({ headers: CORS, json: { choices: [{ message: { content: reply(body) } }] } });
  });
  return requests;
}

async function connectMockProvider(page: Page) {
  await page.getByTestId('ai-settings').click();
  const dialog = page.getByTestId('ai-dialog');
  await dialog.getByLabel('Provider').selectOption('custom');
  await dialog.getByLabel('Base URL').fill(MOCK_BASE);
  await dialog.getByTestId('ai-key').fill('sk-e2e-secret');
  await dialog.getByRole('button', { name: 'Load models' }).click();
  await expect(dialog.getByText('2 models available')).toBeVisible();
  await dialog.getByLabel('Model').fill('mock-large');
  await dialog.getByRole('button', { name: 'Test connection' }).click();
  await expect(dialog.getByText('Connected. The model replied.')).toBeVisible();
  await dialog.getByTestId('ai-save').click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => resetApp(page));

test('refines the prompt and suggests behavior through any OpenAI-compatible provider', async ({ page }) => {
  const requests = await mockModel(page, (body) => {
    const system = body.messages[0]?.content ?? '';
    if (system.includes('interaction designer')) {
      return JSON.stringify({
        appear: { trigger: 'scrollIntoView', delayMs: 0, event: '' },
        animation: { type: 'scale', durationMs: 250, easing: 'easeOut' },
        hover: { effect: 'glow', note: '' },
        click: { action: 'none', targetPageId: null, target: '', effect: 'pulse' },
        states: { empty: '', loading: '', error: '' },
        notes: 'Suggested by the model',
      });
    }
    if (system.includes('improve build prompts')) return '# Refined spec\n\nEverything, but clearer.';
    return 'OK';
  });

  await connectMockProvider(page);

  await page.getByTestId('generate').click();
  await page.getByTestId('refine').click();
  await expect(page.getByTestId('prompt-output')).toContainText('# Refined spec');
  await page.getByTestId('view-original').click();
  await expect(page.getByTestId('prompt-output')).toContainText('Lumen Coffee — build specification');
  await page.keyboard.press('Escape');

  await page.getByTestId('layers').getByText('Why Lumen').click();
  await page.getByTestId('tab-behavior').click();
  await page.getByTestId('suggest-behavior').click();
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Suggested by the model');
  await expect(page.getByLabel('Effect')).toHaveValue('glow');

  expect(requests.every((request) => request.authorization === 'Bearer sk-e2e-secret')).toBe(true);
  const exported = await page.evaluate(() => localStorage.getItem('intentora.ai.settings'));
  expect(exported).not.toContain('sk-e2e-secret');
});

test('spec check lists gaps and jumps to the element', async ({ page }) => {
  await page.getByTestId('tool-rect').click();
  const box = (await page.getByTestId('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 100, box.y + 330, { steps: 5 });
  await page.mouse.up();
  await page.getByTestId('apply-suggestion').click();

  await page.keyboard.press('Escape');
  await page.getByTestId('check').click();
  const dialog = page.getByTestId('check-dialog');
  await expect(dialog.getByTestId('health-score')).toContainText('/100');
  await dialog.getByText('does nothing when clicked').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('tab-element')).toBeVisible();
});

test('preview plays behavior and follows navigation', async ({ page }) => {
  await page.getByTestId('preview-enter').click();
  await expect(page.getByText('Preview: hover and click elements')).toBeVisible();
  await expect(page.getByTestId('tool-rect')).toHaveCount(0);

  // Mirrors the canvas layout: the device is centered, fitted, and starts 112px from the top.
  const box = (await page.getByTestId('canvas').boundingBox())!;
  const zoom = Math.min(1, (box.width - 96) / 1440, (box.height - 160) / 900);
  const left = box.x + (box.width - 1440 * zoom) / 2;
  const sampleButton = { x: 120, y: 410, width: 200, height: 56 };
  await page.mouse.click(left + (sampleButton.x + sampleButton.width / 2) * zoom, box.y + 112 + (sampleButton.y + sampleButton.height / 2) * zoom);

  await expect(page.getByRole('button', { name: /Menu/ }).and(page.locator('[aria-current=page]'))).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('preview-enter')).toBeVisible();
});

test('preview scrolls the page inside the phone', async ({ page }) => {
  await page.getByTestId('viewport-mobile').click();
  await page.getByTestId('preview-enter').click();
  const box = (await page.getByTestId('canvas').boundingBox())!;
  const zoom = Math.min(1, (box.height - 152) / 844);
  await page.mouse.move(box.x + box.width / 2, box.y + 300);
  await page.mouse.wheel(0, 3000);
  // The promo starts at 806 of 1238, and the page can scroll by 1238 - 844.
  await page.waitForTimeout(100);
  await page.mouse.click(box.x + box.width / 2, box.y + 104 + (806 + 90 - 394) * zoom);
  await expect(page.getByRole('status').filter({ hasText: 'Sign-up modal' })).toBeVisible();
});

test('builds the whole site with AI and previews it in a sandbox', async ({ page }) => {
  const site = '<!DOCTYPE html><html lang="en"><head><title>Lumen</title></head><body><h1 id="hero">Built by the model</h1><script>document.getElementById("hero").dataset.ran = "yes";</script></body></html>';
  const requests = await mockModel(page, (body) => (body.messages[0]?.content.includes('senior front-end engineer') ? `Here you go:\n\`\`\`html\n${site}\n\`\`\`` : 'OK'));

  await page.getByTestId('build').click();
  await page.getByRole('radio', { name: 'AI version' }).click();
  await page.getByTestId('build-start').click();
  await expect(page.getByTestId('ai-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('build-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await connectMockProvider(page);

  await page.getByTestId('build').click();
  await page.getByRole('radio', { name: 'AI version' }).click();
  await page.getByTestId('build-start').click();
  const preview = page.frameLocator('[data-testid="build-preview"]');
  await expect(preview.locator('#hero')).toHaveText('Built by the model');
  await expect(preview.locator('#hero')).toHaveAttribute('data-ran', 'yes');
  await expect(page.getByTestId('build-preview')).toHaveAttribute('sandbox', 'allow-scripts');

  const prompt = requests.at(-1)?.body as { messages: { content: string }[] };
  expect(prompt.messages.at(-1)?.content).toContain('/menu');
  await page.getByRole('radio', { name: 'Code' }).click();
  await expect(page.getByTestId('build-code')).toContainText('<!DOCTYPE html>');
});
