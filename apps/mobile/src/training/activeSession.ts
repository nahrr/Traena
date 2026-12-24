import type { SaveSessionRequest, Workout } from '@/api/client';

import { parseReps, parseWeight } from './numbers';

/** Inputs stay text while editing, so half-typed values like "62," survive. */
export interface ActiveSet {
  key: string;
  reps: string;
  weight: string;
  done: boolean;
  /** Part of the workout's plan, as opposed to an extra set. */
  planned: boolean;
}

export interface ActiveExercise {
  key: string;
  exerciseId: string;
  name: string;
  restSeconds: number;
  sets: ActiveSet[];
}

export interface ActiveSession {
  id: string;
  workoutId: string | null;
  name: string;
  startedAt: string;
  restEndsAt: number | null;
  exercises: ActiveExercise[];
}

const maxExercises = 50;
const maxSets = 30;
const defaultRestSeconds = 90;

type NewId = () => string;

const emptySet = (newId: NewId): ActiveSet => ({ key: newId(), reps: '', weight: '', done: false, planned: false });

/** Starts from last time's reps and weight where there are any, otherwise from the plan's targets. */
export function startSession(workout: Workout | null, now: Date, newId: NewId): ActiveSession {
  return {
    id: newId(),
    workoutId: workout?.id ?? null,
    name: workout?.name ?? 'Quick workout',
    startedAt: now.toISOString(),
    restEndsAt: null,
    exercises: (workout?.exercises ?? []).map((exercise) => ({
      key: newId(),
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      restSeconds: exercise.restSeconds,
      sets: Array.from({ length: exercise.targetSets }, (_, index) => {
        const last = exercise.lastSets[index] ?? exercise.lastSets.at(-1);
        const weight = last?.weightKg ?? exercise.targetWeightKg;
        return {
          key: newId(),
          reps: String(last?.reps ?? exercise.targetReps),
          weight: weight ? String(weight) : '',
          done: false,
          planned: true,
        };
      }),
    })),
  };
}

export function addExercise(
  session: ActiveSession,
  exercise: { id: string; name: string },
  newId: NewId,
): ActiveSession {
  if (session.exercises.length >= maxExercises) {
    return session;
  }
  const added: ActiveExercise = {
    key: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    restSeconds: defaultRestSeconds,
    sets: [emptySet(newId)],
  };
  return { ...session, exercises: [...session.exercises, added] };
}

export function removeExercise(session: ActiveSession, exerciseKey: string): ActiveSession {
  return { ...session, exercises: session.exercises.filter((exercise) => exercise.key !== exerciseKey) };
}

function mapSets(
  session: ActiveSession,
  exerciseKey: string,
  change: (sets: ActiveSet[]) => ActiveSet[],
): ActiveSession {
  return {
    ...session,
    exercises: session.exercises.map((exercise) =>
      exercise.key === exerciseKey ? { ...exercise, sets: change(exercise.sets) } : exercise,
    ),
  };
}

/** Keeps one open set at the end, copied from the previous one, so the next set is always ready to log. */
function withNextSet(sets: ActiveSet[], newId: NewId): ActiveSet[] {
  if (sets.length >= maxSets || sets.some((set) => !set.done)) {
    return sets;
  }
  return [...sets, { ...(sets.at(-1) ?? emptySet(newId)), key: newId(), done: false, planned: false }];
}

export function removeSet(session: ActiveSession, exerciseKey: string, setKey: string, newId: NewId): ActiveSession {
  return mapSets(session, exerciseKey, (sets) => withNextSet(sets.filter((set) => set.key !== setKey), newId));
}

export function editSet(
  session: ActiveSession,
  exerciseKey: string,
  setKey: string,
  values: Partial<Pick<ActiveSet, 'reps' | 'weight'>>,
): ActiveSession {
  return mapSets(session, exerciseKey, (sets) =>
    sets.map((set) => (set.key === setKey ? { ...set, ...values } : set)),
  );
}

export const isSetValid = (set: ActiveSet) => parseReps(set.reps) !== null && parseWeight(set.weight) !== null;

export const nextSet = (exercise: ActiveExercise) => exercise.sets.find((set) => !set.done);

/** Logs the exercise's next set, starts the rest timer and lines up another set. */
export function logNextSet(session: ActiveSession, exerciseKey: string, now: number, newId: NewId): ActiveSession {
  const exercise = session.exercises.find((candidate) => candidate.key === exerciseKey);
  const next = exercise && nextSet(exercise);
  if (!next || !isSetValid(next)) {
    return session;
  }
  const updated = mapSets(session, exerciseKey, (sets) =>
    withNextSet(
      sets.map((set) => (set.key === next.key ? { ...set, done: true } : set)),
      newId,
    ),
  );
  return { ...updated, restEndsAt: exercise.restSeconds > 0 ? now + exercise.restSeconds * 1000 : null };
}

const countSets = (session: ActiveSession, matches: (set: ActiveSet) => boolean) =>
  session.exercises.reduce((total, exercise) => total + exercise.sets.filter(matches).length, 0);

export const countDoneSets = (session: ActiveSession) => countSets(session, (set) => set.done);

/** Sets from the plan that were not done. The extra set that is always lined up does not count. */
export const countSkippedSets = (session: ActiveSession) => countSets(session, (set) => !set.done && set.planned);

/** Logged sets stay editable, so they can end up with values that cannot be saved. */
export const hasInvalidLoggedSet = (session: ActiveSession) =>
  countSets(session, (set) => set.done && !isSetValid(set)) > 0;

/** Returns null when nothing is logged, or when a logged set has invalid values. */
export function toSaveRequest(session: ActiveSession, now: Date): SaveSessionRequest | null {
  if (hasInvalidLoggedSet(session)) {
    return null;
  }
  const exercises = session.exercises
    .map((exercise) => ({
      exerciseId: exercise.exerciseId,
      sets: exercise.sets
        .filter((set) => set.done)
        .map((set) => ({ reps: parseReps(set.reps) ?? 1, weightKg: parseWeight(set.weight) ?? 0 })),
    }))
    .filter((exercise) => exercise.sets.length > 0);
  if (exercises.length === 0) {
    return null;
  }

  // The phone's clock can be moved back during a session, and the API rejects an end before the start.
  const completedAt = new Date(Math.max(now.getTime(), Date.parse(session.startedAt)));
  return {
    workoutId: session.workoutId,
    name: session.name.trim() || 'Workout',
    startedAt: session.startedAt,
    completedAt: completedAt.toISOString(),
    exercises,
  };
}
