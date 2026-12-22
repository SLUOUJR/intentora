import { expect, test } from '@playwright/test';
import { createSampleProject } from '../src/model/sample';
import { deleteAllProjects, PASSWORD, signIn, skipOnboarding, USERNAME } from './support';

test('signs in, manages projects from the projects page, and signs out', async ({ page }) => {
  await skipOnboarding(page);
  await signIn(page);
  await deleteAllProjects(page);
  await page.request.post('/api/auth/logout', { headers: { 'x-intentora': '1' } });

  await page.goto('/');
  const form = page.getByTestId('login-form');
  await expect(form).toBeVisible();
  await form.getByLabel('Username').fill(USERNAME);
  await form.getByLabel('Password').fill('not the password');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('auth-error')).toHaveText('Wrong username or password.');
  await form.getByLabel('Password').fill(PASSWORD);
  await page.getByTestId('auth-submit').click();

  await expect(page.getByTestId('projects-empty')).toBeVisible();
  await page.getByTestId('new-sample').click();
  await expect(page.getByTestId('project-name')).toHaveText('Lumen Coffee');
  await page.getByTestId('breadcrumb-projects').click();

  const cards = page.getByTestId('project-card');
  await expect(cards).toHaveCount(1);
  await page.getByTestId('project-menu').click();
  // The menu must not be clipped by its card.
  await expect(page.getByRole('menuitem', { name: 'Duplicate' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(cards).toHaveCount(2);
  await expect(page.getByText('Lumen Coffee (copy)')).toBeVisible();

  await page.getByTestId('project-search').fill('copy');
  await expect(cards).toHaveCount(1);
  await page.getByTestId('project-search').fill('');

  await page.getByTestId('project-menu').first().click();
  await page.getByTestId('delete-project').click();
  await page.getByTestId('confirm-delete').click();
  await expect(cards).toHaveCount(1);

  await page.getByTestId('account-menu').click();
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('login-form')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('login-form')).toBeVisible();
});

test('copies a project saved in the browser before accounts existed', async ({ page }) => {
  const userId = await signIn(page);
  await deleteAllProjects(page);
  await skipOnboarding(page);
  await page.goto('/');
  // The first visit records that this browser had nothing to copy; wait for it.
  await expect(page.getByTestId('projects-empty')).toBeVisible();
  const local = { ...createSampleProject(), name: 'Saved before 0.0.3' };
  await page.evaluate(
    ({ project, user }) =>
      new Promise<void>((resolve, reject) => {
        localStorage.removeItem(`intentora.localImported.${user}`);
        const open = indexedDB.open('intentora', 10);
        open.onupgradeneeded = () => open.result.createObjectStore('projects', { keyPath: 'slot' });
        open.onerror = () => reject(new Error('IndexedDB failed'));
        open.onsuccess = () => {
          const tx = open.result.transaction('projects', 'readwrite');
          tx.objectStore('projects').put({ slot: 'current', project });
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    { project: local, user: userId },
  );
  await page.reload();
  await expect(page.getByText('The project saved in this browser was added to your projects.')).toBeVisible();
  await expect(page.getByText('Saved before 0.0.3')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('project-card')).toHaveCount(1);
});
