import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

import { type APIRequestContext, expect, type Page, test as base } from '@playwright/test';

const apiUrl = 'http://localhost:5080';
const apiProject = path.resolve(__dirname, '../../api/src/PersonalTrainer.Api');

function createToken(): string {
  return execFileSync(
    'dotnet',
    ['user-jwts', 'create', '--name', `e2e-${randomUUID()}`, '--audience', apiUrl, '--output', 'token'],
    { cwd: apiProject, encoding: 'utf8' },
  ).trim();
}

/** Drives the app the way a person would. */
export class TrainerApp {
  private offline = false;

  constructor(
    readonly page: Page,
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  /** Sends every API call as this test's own user, so tests never touch each other's or your data. */
  async connect() {
    await this.page.route(`${apiUrl}/**`, async (route) => {
      if (this.offline) {
        return route.abort();
      }
      const headers = route.request().headers();
      if (route.request().method() !== 'OPTIONS') {
        headers.authorization = `Bearer ${this.token}`;
      }
      return route.continue({ headers });
    });
  }

  setOffline(offline: boolean) {
    this.offline = offline;
  }

  /** Screens below the current one stay in the page, so the last match is the visible one. */
  button(name: string | RegExp) {
    return this.page.getByRole('button', { name, exact: true }).last();
  }

  async addExercise(name: string) {
    await this.button('Add exercise').click();
    await this.page.getByLabel('Search exercises').last().fill(name);
    await this.page.getByRole('button', { name: new RegExp(`^${name}`) }).last().click();
  }

  async createWorkout(name: string, exercises: string[], weight: string) {
    await this.page.goto('/');
    await this.button('New workout').click();
    await this.page.getByLabel('Name', { exact: true }).last().fill(name);
    for (const exercise of exercises) {
      await this.addExercise(exercise);
    }
    await this.page.getByLabel('Weight, kg').first().fill(weight);
    // The Train screen downloads the details, so that the workout can be started offline.
    const downloaded = this.page.waitForResponse((response) => /\/v1\/workouts\/[^/]+$/.test(response.url()));
    await this.button('Save workout').click();
    await (await downloaded).finished();
    await expect(this.button(`Start ${name}`)).toBeVisible();
  }

  /** Adds a finished session directly through the API. */
  async addPastSession(exerciseName: string, daysAgo: number, reps: number, weightKg: number) {
    const headers = { Authorization: `Bearer ${this.token}` };
    const exercises = (await (await this.request.get(`${apiUrl}/v1/exercises`, { headers })).json()) as {
      id: string;
      name: string;
    }[];
    const exerciseId = exercises.find(({ name }) => name === exerciseName)?.id;
    const startedAt = Date.now() - daysAgo * 24 * 60 * 60 * 1000;
    const response = await this.request.put(`${apiUrl}/v1/sessions/${randomUUID()}`, {
      headers,
      data: {
        name: 'Earlier',
        startedAt: new Date(startedAt),
        completedAt: new Date(startedAt + 60 * 60 * 1000),
        exercises: [{ exerciseId, sets: [{ reps, weightKg }] }],
      },
    });
    expect(response.status()).toBe(204);
  }
}

export const test = base.extend<{ app: TrainerApp }>({
  app: async ({ page, request }, provide) => {
    const app = new TrainerApp(page, request, createToken());
    await app.connect();
    await provide(app);
  },
});

export { expect };
