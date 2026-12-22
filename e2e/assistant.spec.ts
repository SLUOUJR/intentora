import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { resetApp } from './support';

async function ask(page: Page, text: string) {
  await page.getByTestId('assistant-input').fill(text);
  await page.getByTestId('assistant-send').click();
}

test.beforeEach(async ({ page }) => {
  await resetApp(page);
});

test('builds an Arabic site from one sentence, runs it and exports it without any AI key', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost') && !/^(data|blob):|fonts\.(googleapis|gstatic)\.com/.test(request.url())) outside.push(request.url());
  });
  await page.getByTestId('assistant-open').click();
  await ask(page, 'سو لي موقع مطعم اسمه بيت الشواء بألوان فخمة');
  await page.getByRole('button', { name: 'نعم، ابنِه' }).click();
  await expect(page.getByTestId('assistant-reply').last()).toContainText('بنيت «بيت الشواء»');
  await expect(page.getByTestId('project-name')).toHaveText('بيت الشواء');

  await ask(page, 'شغل الموقع');
  const site = page.frameLocator('[data-testid="build-preview"]');
  await expect(site.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(site.getByRole('heading', { level: 1 })).toBeVisible();

  // Pressed by keyboard: the browser can hand a mouse click to the editor while the sandboxed frame is new.
  await site.getByRole('link', { name: 'احجز طاولة' }).press('Enter');
  await expect(page.getByTestId('site-route')).toHaveValue(/.+[^/]$/);
  await site.getByRole('button', { name: 'إرسال' }).press('Enter');
  await expect(site.getByText('اكتب اسمك.')).toBeVisible();
  await site.getByLabel('الاسم').fill('نورة');
  await site.getByLabel('البريد الإلكتروني').fill('test@example.com');
  await site.getByLabel('الرسالة').fill('مرحبا');
  await site.getByRole('button', { name: 'إرسال' }).press('Enter');
  await expect(site.getByText('تم الإرسال، شكرًا لك!')).toBeVisible();

  await page.getByTestId('site-route').selectOption({ label: 'قائمة الطعام' });
  await expect(site.getByRole('heading', { name: 'قائمة الطعام' })).toBeVisible();
  await page.getByRole('radio', { name: 'Mobile' }).last().click();
  await expect(site.getByRole('button', { name: 'القائمة' })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByTestId('site-export').click();
  const html = readFileSync(await (await download).path(), 'utf8');
  expect(html).toContain('<!DOCTYPE html>');
  expect(html).not.toContain('postMessage');
  expect(outside).toEqual([]);
});

test('a request is one undo step, and undo disappears after a later edit', async ({ page }) => {
  await page.getByTestId('assistant-open').click();
  await ask(page, 'add pricing and faq');
  const layers = page.getByTestId('layers');
  await expect(layers.getByText('Plans', { exact: true }).first()).toBeVisible();
  await page.getByTestId('assistant-undo').click();
  await expect(layers.getByText('Plans', { exact: true })).toHaveCount(0);
  await expect(page.getByTestId('assistant-undo')).toHaveText('Undone');

  await ask(page, 'add a gallery');
  await ask(page, 'make it dark');
  await expect(page.getByTestId('assistant-reply')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Undo', exact: true }).and(page.getByTestId('assistant-undo'))).toHaveCount(1);
});

test('connects a free local model and lets it edit the design', async ({ page }) => {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.route('http://localhost:11434/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (request.url().endsWith('/v1/models')) return route.fulfill({ headers, json: { data: [{ id: 'qwen3.5:4b' }] } });
    return route.fulfill({ headers, json: { message: { content: JSON.stringify({ reply: 'Fresh and warm.', actions: [{ type: 'setTheme', mood: 'warm' }, { type: 'nonsense' }] }) }, done_reason: 'stop' } });
  });
  await page.getByTestId('assistant-open').click();
  await page.getByTestId('assistant-brain-toggle').click();
  await page.getByTestId('brain-find').click();
  await expect(page.getByTestId('assistant-brain-toggle')).toHaveText('Connected to qwen3.5:4b');
  await ask(page, 'something that feels like a bakery at sunrise');
  const reply = page.getByTestId('assistant-reply').last();
  await expect(reply).toContainText('Fresh and warm.');
  await expect(reply).toContainText('I skipped 1 steps');
  await expect(reply).toContainText('Changed the look');
});

test('falls back to built-in skills when the model is unreachable', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('intentora.ai.settings', JSON.stringify({ providerId: 'ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen3.5:4b', rememberKey: false })));
  await page.route('http://localhost:11434/**', (route) => route.abort());
  await page.reload();
  await page.getByTestId('assistant-open').click();
  await ask(page, 'add a team section');
  await expect(page.getByTestId('assistant-reply').first()).toContainText('I used my built-in skills instead');
  await expect(page.getByTestId('assistant-reply').last()).toContainText('Added the section');
});

test('works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByTestId('assistant-open').click();
  await expect(page.getByTestId('assistant-panel')).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Run the site' }).click();
  await expect(page.frameLocator('[data-testid="build-preview"]').getByText('Lumen').first()).toBeVisible();
});
