import { expect, test } from './fixtures';

test('a workout logged offline survives a restart and uploads later', async ({ app, page }) => {
  await app.createWorkout('Push day', ['Bench Press', 'Dip'], '62,5');

  app.setOffline(true);
  await app.button('Start Push day').click();
  await app.button('Log Bench Press set 1').click();
  await expect(page.getByRole('timer')).toHaveText(/^1:(30|2\d)$/);
  await app.button('Log Bench Press set 2').click();

  await page.reload();
  await expect(page.getByLabel('Bench Press set 2, logged')).toBeVisible();
  await expect(app.button('Log Bench Press set 3')).toBeVisible();

  await app.button('Finish workout').click();
  await expect(page.getByText('4 planned sets not logged will be left out.')).toBeVisible();
  await app.button('Finish').click();
  await expect(page.getByText('It uploads when you are online.')).toBeVisible();

  app.setOffline(false);
  await page.reload();
  await expect(page.getByText('1 exercise · 2 sets')).toBeVisible();
  await expect(page.getByText('It uploads when you are online.')).toBeHidden();
  await page.getByRole('button', { name: /^Push day/ }).click();
  await expect(page.getByText('2. 62,5 kg × 10')).toBeVisible();
});

test('the next workout starts from what was lifted last time', async ({ app, page }) => {
  await app.addPastSession('Bench Press', 3, 6, 70);
  await app.createWorkout('Push day', ['Bench Press'], '50');
  await app.button('Start Push day').click();

  await expect(page.getByLabel('Bench Press set 1, weight in kg')).toHaveValue('70');
  await expect(page.getByLabel('Bench Press set 1, reps')).toHaveValue('6');
});

test('an unplanned workout always has a next set ready', async ({ app, page }) => {
  await page.goto('/');
  await app.button('Start empty workout').click();
  await app.addExercise('Back Squat');

  await expect(app.button('Log Back Squat set 1')).toBeDisabled();
  await page.getByLabel('Back Squat set 1, reps').fill('5');
  await page.getByLabel('Back Squat set 1, weight in kg').fill('100');
  await app.button('Log Back Squat set 1').click();
  await expect(page.getByLabel('Back Squat set 2, weight in kg')).toHaveValue('100');

  await page.getByLabel('Back Squat set 1, reps').fill('0');
  await expect(app.button('Finish workout')).toBeDisabled();
  await page.getByLabel('Back Squat set 1, reps').fill('5');
  await app.button('Finish workout').click();
  await expect(page.getByText('1 exercise · 1 set')).toBeVisible();
});
