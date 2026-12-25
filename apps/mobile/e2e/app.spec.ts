import { expect, test } from './fixtures';

test('progress shows the best lifts', async ({ app, page }) => {
  await app.addPastSession('Bench Press', 30, 10, 60);
  await app.addPastSession('Bench Press', 10, 1, 85);

  await page.goto('/exercises');
  await page.getByLabel('Search exercises').fill('bench');
  await page.getByRole('button', { name: /^Bench Press/ }).click();

  await expect(page.getByLabel('Estimated one-rep max, from 80 kg to 85 kg.', { exact: false })).toBeVisible();
  await expect(page.getByText('Top 60 kg · 1RM 80 kg · Volume 600 kg')).toBeVisible();
});

test('the workout form explains what is missing', async ({ app, page }) => {
  await page.goto('/workout/new');
  await app.button('Save workout').click();
  await expect(page.getByText('Give the workout a name.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Leg day');
  await expect(page.getByText('Add at least one exercise.')).toBeVisible();
});

test('a new exercise can be created and used', async ({ app, page }) => {
  await page.goto('/exercises');
  await app.button('New exercise').click();
  await page.getByLabel('Name', { exact: true }).fill('Sled Push');
  await page.getByRole('radio', { name: 'Legs' }).click();
  await app.button('Save exercise').click();
  await expect(app.button('Save exercise')).toBeHidden();
  await page.getByLabel('Search exercises').fill('sled');
  await expect(page.getByText('Legs · Yours')).toBeVisible();
});

test('deleting all data signs out and leaves nothing behind', async ({ app, page }) => {
  await app.addPastSession('Bench Press', 1, 5, 80);
  await page.goto('/history');
  await expect(page.getByText('Earlier')).toBeVisible();

  await page.goto('/profile');
  await app.button('Delete all my data').click();
  await app.button('Delete').click();
  await app.button('Sign in or create account').click();
  await page.goto('/history');
  await expect(page.getByText('Finished workouts show up here.')).toBeVisible();
});
