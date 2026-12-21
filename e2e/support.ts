import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

// Starts from empty storage. Onboarding is marked as seen unless a test is
// about onboarding itself.
export async function resetApp(page: Page, { onboarding = false }: { onboarding?: boolean } = {}) {
  await page.goto('/');
  await page.evaluate(
    ({ seen, appVersion }) =>
      new Promise<void>((resolve) => {
        localStorage.clear();
        sessionStorage.clear();
        if (seen) {
          localStorage.setItem('intentora.tourDone', '1');
          localStorage.setItem('intentora.seenVersion', appVersion);
        }
        const request = indexedDB.deleteDatabase('intentora');
        request.onsuccess = request.onerror = request.onblocked = () => resolve();
      }),
    { seen: !onboarding, appVersion: version },
  );
  await page.reload();
  await expect(page.getByTestId('canvas').locator('canvas').first()).toBeVisible();
}

export const appVersion = version;
