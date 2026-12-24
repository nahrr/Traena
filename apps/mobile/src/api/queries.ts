import { infiniteQueryOptions, type QueryClient, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';

import { api, type SaveExerciseRequest, type SaveWorkoutRequest, unwrap } from './client';

export const exercisesQuery = queryOptions({
  queryKey: ['exercises'],
  queryFn: () => unwrap(api.GET('/v1/exercises')),
});

export const progressQuery = (id: string) =>
  queryOptions({
    queryKey: ['exercises', id, 'progress'],
    queryFn: () => unwrap(api.GET('/v1/exercises/{id}/progress', { params: { path: { id } } })),
  });

export const workoutsQuery = queryOptions({
  queryKey: ['workouts'],
  queryFn: () => unwrap(api.GET('/v1/workouts')),
});

export const workoutQuery = (id: string) =>
  queryOptions({
    queryKey: ['workouts', id],
    queryFn: () => unwrap(api.GET('/v1/workouts/{id}', { params: { path: { id } } })),
  });

export const sessionsQuery = infiniteQueryOptions({
  queryKey: ['sessions'],
  queryFn: ({ pageParam }) =>
    unwrap(api.GET('/v1/sessions', { params: { query: pageParam ? { cursor: pageParam } : {} } })),
  initialPageParam: null as string | null,
  getNextPageParam: (page) => page.nextCursor,
});

export const sessionQuery = (id: string) =>
  queryOptions({
    queryKey: ['session', id],
    queryFn: () => unwrap(api.GET('/v1/sessions/{id}', { params: { path: { id } } })),
  });

/** Call after a session is added or removed: it changes history, progress and each workout's last sets. */
export function invalidateTraining(client: QueryClient) {
  return Promise.all(['sessions', 'workouts', 'exercises'].map((key) => client.invalidateQueries({ queryKey: [key] })));
}

export function useCreateExercise() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveExerciseRequest) => unwrap(api.POST('/v1/exercises', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: exercisesQuery.queryKey, exact: true }),
  });
}

export function useArchiveExercise() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/exercises/{id}', { params: { path: { id } } })),
    onSuccess: () => client.invalidateQueries({ queryKey: exercisesQuery.queryKey, exact: true }),
  });
}

export function useSaveWorkout(id: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: SaveWorkoutRequest): Promise<void> => {
      if (id) {
        await unwrap(api.PUT('/v1/workouts/{id}', { params: { path: { id } }, body }));
      } else {
        await unwrap(api.POST('/v1/workouts', { body }));
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['workouts'] }),
  });
}

export function useDeleteWorkout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/workouts/{id}', { params: { path: { id } } })),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: ['workouts', id] });
      return client.invalidateQueries({ queryKey: ['workouts'] });
    },
  });
}

export function useDeleteSession() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/v1/sessions/{id}', { params: { path: { id } } })),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: ['session', id] });
      return invalidateTraining(client);
    },
  });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: () => unwrap(api.DELETE('/v1/me')) });
}
