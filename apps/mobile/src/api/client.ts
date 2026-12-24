import createClient from 'openapi-fetch';

import { tokenSource } from '@/auth/tokenSource';
import { useAuth } from '@/auth/useAuth';
import { apiUrl } from '@/config';

import type { components, paths } from './schema';

type Schemas = components['schemas'];
export type Exercise = Schemas['ExerciseResponse'];
export type ExerciseProgress = Schemas['ExerciseProgressResponse'];
export type MuscleGroup = Schemas['MuscleGroup'];
export type ProgressPoint = Schemas['ProgressPoint'];
export type SaveExerciseRequest = Schemas['SaveExerciseRequest'];
export type SaveSessionRequest = Schemas['SaveSessionRequest'];
export type SaveWorkoutRequest = Schemas['SaveWorkoutRequest'];
export type Session = Schemas['SessionResponse'];
export type SessionSummary = Schemas['SessionSummary'];
export type Workout = Schemas['WorkoutResponse'];
export type WorkoutSummary = Schemas['WorkoutSummary'];

const requestTimeoutMs = 15_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function fetchWithTimeout(request: Request): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

export const api = createClient<paths>({ baseUrl: apiUrl, fetch: fetchWithTimeout });

api.use({
  async onRequest({ request }) {
    const token = await tokenSource.getToken();
    if (!token) {
      // The stored login is gone. Local data stays, so nothing is lost when the same user signs back in.
      useAuth.setState({ status: 'signedOut' });
      throw new ApiError(401, 'Please sign in again.');
    }
    request.headers.set('Authorization', `Bearer ${token}`);
    return request;
  },
});

/** Returns the data of a successful response and throws an ApiError for the rest. */
export async function unwrap<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok) {
    const problem = (typeof error === 'object' ? error : null) as {
      title?: string;
      detail?: string;
      errors?: Record<string, string[]>;
    } | null;
    const firstError = Object.values(problem?.errors ?? {})[0]?.[0];
    throw new ApiError(
      response.status,
      firstError ?? problem?.detail ?? problem?.title ?? `Something went wrong (${response.status}).`,
    );
  }
  return data as T;
}
