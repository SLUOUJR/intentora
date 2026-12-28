import { createHmac } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createSampleProject } from '../src/model/sample';
import { deleteAllProjects, PASSWORD, signIn, skipOnboarding } from './support';

const HEADERS = { 'x-intentora': '1' };

function currentCode(secret: string, offset = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = Array.from(secret, (letter) => alphabet.indexOf(letter).toString(2).padStart(5, '0')).join('');
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + offset));
  const digest = createHmac('sha1', Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)))).update(counter).digest();
  const start = (digest.at(-1) ?? 0) & 0xf;
  return String((digest.readUInt32BE(start) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function visitor(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await skipOnboarding(page);
  return page;
}

test('invites a member, whose plan limits and request reach the admin page', async ({ page, browser }) => {
  await skipOnboarding(page);
  await signIn(page);
  await page.goto('/admin');
  await page.getByTestId('admin-invites').click();
  await page.getByTestId('create-invite').click();
  const link = await page.getByTestId('invite-link').inputValue();
  expect(link).toContain('/join#');

  const guest = await visitor(browser);
  await guest.goto(link);
  const form = guest.getByTestId('signup-form');
  const username = `guest-${Date.now()}`;
  await form.getByLabel('Username').fill(username);
  await form.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await form.getByLabel('Confirm password').fill(PASSWORD);
  await guest.getByTestId('auth-submit').click();
  await expect(guest.getByTestId('projects-empty')).toBeVisible();
  expect(guest.url()).not.toContain('#');

  for (let index = 0; index < 3; index += 1) await guest.request.post('/api/projects', { headers: HEADERS, data: createSampleProject() });
  await guest.reload();
  await guest.getByTestId('new-project').click();
  await expect(guest.getByText('Your plan has no room for another project.')).toBeVisible();

  await guest.goto('/admin');
  await expect(guest.getByTestId('project-card').first()).toBeVisible();
  await guest.getByTestId('account-menu').click();
  await expect(guest.getByTestId('open-admin')).toHaveCount(0);
  await guest.getByTestId('open-account').click();
  await guest.getByTestId('request-pro').click();
  await guest.getByTestId('send-request').click();
  await expect(guest.getByTestId('plan-request')).toContainText('You asked for Pro');

  await page.getByTestId('admin-overview').click();
  await expect(page.getByTestId('plan-requests')).toContainText(username);
  await page.getByTestId('approve-request').click();
  await expect(page.getByTestId('plan-requests')).toHaveCount(0);
  await guest.reload();
  await expect(guest.getByTestId('plan-card')).toContainText('Pro plan');

  // A reset link lets the member back in with a new password.
  await page.getByTestId('admin-members').click();
  await page.getByTestId('member-search').fill(username);
  await expect(page.getByTestId('member-row')).toHaveCount(1);
  await page.getByTestId(`manage-${username}`).click();
  await page.getByTestId('reset-link').click();
  await guest.goto(await page.getByTestId('reset-link-value').inputValue());
  await guest.reload();
  const reset = guest.getByTestId('reset-form');
  await reset.getByLabel('New password').fill('a different passphrase');
  await reset.getByLabel('Confirm password').fill('a different passphrase');
  await guest.getByTestId('auth-submit').click();
  await expect(guest.getByTestId('reset-done')).toBeVisible();

  await page.getByTestId('toggle-suspend').click();
  await expect(page.getByTestId('toggle-suspend')).toHaveText('Restore');
  await guest.getByTestId('to-login').click();
  await guest.getByLabel('Username').fill(username);
  await guest.getByLabel('Password').fill('a different passphrase');
  await guest.getByTestId('auth-submit').click();
  await expect(guest.getByTestId('auth-error')).toHaveText('This account is suspended. Contact the owner.');
  await guest.context().close();
});

test('turns on two-step sign-in and asks for the code next time', async ({ page, browser }) => {
  await signIn(page);
  await page.request.put('/api/admin/signup', { headers: HEADERS, data: { signup: 'open' } });
  const member = await visitor(browser);
  const username = `careful-${Date.now()}`;
  await member.goto('/');
  await member.getByTestId('to-signup').click();
  const form = member.getByTestId('signup-form');
  await form.getByLabel('Username').fill(username);
  await form.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await form.getByLabel('Confirm password').fill(PASSWORD);
  await member.getByTestId('auth-submit').click();
  await expect(member.getByTestId('projects-empty')).toBeVisible();

  await member.goto('/account');
  await member.getByTestId('two-factor').click();
  await member.getByLabel('Current password').fill(PASSWORD);
  await member.getByTestId('identity-confirm').click();
  await expect(member.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible();
  const secret = await member.getByTestId('two-factor-secret').inputValue();
  await member.getByTestId('two-factor-code').fill(currentCode(secret));
  await member.getByTestId('two-factor-enable').click();
  const codes = member.getByTestId('recovery-codes').getByRole('listitem');
  await expect(codes).toHaveCount(8);
  const recovery = (await codes.first().textContent()) ?? '';
  await member.getByTestId('recovery-done').click();
  await expect(member.getByTestId('security-card')).toContainText('Recovery codes left: 8');

  await member.getByTestId('account-menu').click();
  await member.getByTestId('sign-out').click();
  await member.getByLabel('Username').fill(username);
  await member.getByLabel('Password').fill(PASSWORD);
  await member.getByTestId('auth-submit').click();
  await member.getByLabel('Sign-in code').fill('000000');
  await member.getByTestId('auth-submit').click();
  await expect(member.getByTestId('auth-error')).toContainText('wrong or already used');
  await member.getByLabel('Sign-in code').fill(recovery);
  await member.getByTestId('auth-submit').click();
  await expect(member.getByTestId('devices-card')).toBeVisible();

  await member.getByTestId('delete-account').click();
  await member.getByLabel('Current password').fill(PASSWORD);
  await member.getByTestId('identity-confirm').click();
  await member.getByLabel('Sign-in code').fill(currentCode(secret, 1));
  await member.getByTestId('identity-confirm').click();
  await expect(member.getByTestId('login-form')).toBeVisible();
  await page.request.put('/api/admin/signup', { headers: HEADERS, data: { signup: 'invite' } });
  await member.context().close();
});

test('account and admin pages fit a phone in Arabic', async ({ page }) => {
  await skipOnboarding(page);
  await signIn(page);
  await deleteAllProjects(page);
  await page.addInitScript(() => localStorage.setItem('intentora.locale', 'ar'));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/account', '/admin']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(path === '/admin' ? 'الإدارة' : 'الحساب');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});
