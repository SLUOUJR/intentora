import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { createSampleProject } from '../src/model/sample';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

export const appVersion = version;
export const USERNAME = 'designer';
export const PASSWORD = 'a long test passphrase';
const HEADERS = { 'x-intentora': '1' };

// Signs in through the API (creating the account on the first test of a run).
export async function signIn(page: Page): Promise<string> {
  const state = (await (await page.request.get('/api/auth/state')).json()) as { setupRequired: boolean };
  const response = await page.request.post(state.setupRequired ? '/api/auth/setup' : '/api/auth/login', { headers: HEADERS, data: { username: USERNAME, password: PASSWORD } });
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { user: { id: string } }).user.id;
}

export async function skipOnboarding(page: Page): Promise<void> {
  await page.addInitScript((seenVersion) => {
    localStorage.setItem('intentora.tourDone', '1');
    localStorage.setItem('intentora.seenVersion', seenVersion);
  }, version);
}

export async function deleteAllProjects(page: Page): Promise<void> {
  const { projects } = (await (await page.request.get('/api/projects')).json()) as { projects: { id: string }[] };
  for (const project of projects) await page.request.delete(`/api/projects/${project.id}`, { headers: HEADERS });
}

// Starts each test signed in, with default settings and only the example project, opened in the editor.
// Onboarding is marked as seen unless the test is about it.
export async function resetApp(page: Page, { onboarding = false }: { onboarding?: boolean } = {}): Promise<string> {
  const userId = await signIn(page);
  await deleteAllProjects(page);
  await page.request.put('/api/settings', { headers: HEADERS, data: {} });
  const created = await page.request.post('/api/projects', { headers: HEADERS, data: createSampleProject() });
  const { project } = (await created.json()) as { project: { id: string } };
  await page.goto('/');
  await page.evaluate(
    ({ seen, appVersion, user }) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem(`intentora.localImported.${user}`, 'test');
      if (seen) {
        localStorage.setItem('intentora.tourDone', '1');
        localStorage.setItem('intentora.seenVersion', appVersion);
      }
    },
    { seen: !onboarding, appVersion: version, user: userId },
  );
  await page.goto(`/p/${project.id}`);
  await expect(page.getByTestId('canvas').locator('canvas').first()).toBeVisible();
  return project.id;
}
