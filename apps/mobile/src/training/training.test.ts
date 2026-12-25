import { describe, expect, it, vi } from 'vitest';

import type { Workout } from '@/api/client';

import {
  addExercise,
  countSkippedSets,
  editSet,
  logNextSet,
  removeSet,
  startSession,
  toSaveRequest,
} from './activeSession';
import { parseReps, parseWeight } from './numbers';
import { type PendingSession, sendPending } from './outbox';

const now = new Date('2026-01-10T17:00:00.000Z');

function ids() {
  let next = 0;
  return () => `id-${next++}`;
}

const workout: Workout = {
  id: 'workout',
  name: 'Push day',
  notes: null,
  exercises: [
    {
      exerciseId: 'bench',
      name: 'Bench Press',
      targetSets: 3,
      targetReps: 8,
      targetWeightKg: 60,
      restSeconds: 90,
      lastSets: [
        { reps: 8, weightKg: 62.5 },
        { reps: 6, weightKg: 65 },
      ],
    },
    {
      exerciseId: 'dip',
      name: 'Dip',
      targetSets: 1,
      targetReps: 10,
      targetWeightKg: null,
      restSeconds: 0,
      lastSets: [],
    },
  ],
};

describe('number input', () => {
  it('accepts a decimal comma and treats empty as bodyweight', () => {
    expect(parseWeight('62,5')).toBe(62.5);
    expect(parseWeight('62.5')).toBe(62.5);
    expect(parseWeight('')).toBe(0);
  });

  it('rejects values the API would refuse', () => {
    expect(['-5', 'abc', '1501', '62,', '1.234', '1e3'].map(parseWeight)).toEqual(Array(6).fill(null));
    expect(['', '0', '1001', '2.5'].map(parseReps)).toEqual(Array(4).fill(null));
  });
});

describe('active session', () => {
  it('starts from the last performance, then from the targets', () => {
    const [bench, dip] = startSession(workout, now, ids()).exercises;
    expect(bench.sets.map((set) => [set.reps, set.weight])).toEqual([
      ['8', '62.5'],
      ['6', '65'],
      ['6', '65'],
    ]);
    expect(dip.sets.map((set) => [set.reps, set.weight])).toEqual([['10', '']]);
  });

  it('saves only logged sets and leaves out untouched exercises', () => {
    const newId = ids();
    let session = startSession(workout, now, newId);
    session = logNextSet(session, session.exercises[0].key, 0, newId);
    expect(toSaveRequest(session, now)?.exercises).toEqual([
      { exerciseId: 'bench', sets: [{ reps: 8, weightKg: 62.5 }] },
    ]);
    expect(countSkippedSets(session)).toBe(3);
  });

  it('has nothing to save when no set is logged', () => {
    expect(toSaveRequest(startSession(workout, now, ids()), now)).toBeNull();
  });

  it('lines up a copy of the last set once the plan is done, without counting it as skipped', () => {
    const newId = ids();
    let session = startSession({ ...workout, exercises: [workout.exercises[1]] }, now, newId);
    session = logNextSet(session, session.exercises[0].key, 0, newId);
    expect(session.exercises[0].sets).toMatchObject([
      { reps: '10', done: true, planned: true },
      { reps: '10', done: false, planned: false },
    ]);
    expect(countSkippedSets(session)).toBe(0);
  });

  it('does not log invalid values, and blocks saving when a logged set is made invalid', () => {
    const newId = ids();
    let session = addExercise(startSession(null, now, newId), { id: 'squat', name: 'Squat' }, newId);
    const { key, sets } = session.exercises[0];
    expect(logNextSet(session, key, 0, newId)).toBe(session);

    session = logNextSet(editSet(session, key, sets[0].key, { reps: '5', weight: '100' }), key, 0, newId);
    expect(toSaveRequest(session, now)?.exercises[0].sets).toEqual([{ reps: 5, weightKg: 100 }]);
    session = editSet(session, key, sets[0].key, { reps: '' });
    expect(toSaveRequest(session, now)).toBeNull();
  });

  it('starts the rest timer when a set is logged', () => {
    const newId = ids();
    const session = startSession(workout, now, newId);
    expect(logNextSet(session, session.exercises[0].key, 1000, newId).restEndsAt).toBe(91_000);
  });

  it('always leaves a set to log after removing one', () => {
    const newId = ids();
    const session = addExercise(startSession(null, now, newId), { id: 'squat', name: 'Squat' }, newId);
    const { key, sets } = session.exercises[0];
    expect(removeSet(session, key, sets[0].key, newId).exercises[0].sets).toHaveLength(1);
  });

  it('never ends before it starts, even if the clock moves back', () => {
    const newId = ids();
    let session = startSession(workout, now, newId);
    session = logNextSet(session, session.exercises[0].key, 0, newId);
    expect(toSaveRequest(session, new Date(now.getTime() - 60_000))?.completedAt).toBe(session.startedAt);
  });
});

describe('outbox', () => {
  const pending = ['a', 'b', 'c'].map((id) => ({ id, body: {}, rejection: null }) as unknown as PendingSession);
  const failure = (status?: number) => Object.assign(new Error('failed'), { status });

  it('stops at a temporary failure and keeps the rest', async () => {
    const send = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(failure());
    expect(await sendPending(pending, send, () => true)).toEqual({ sent: ['a'], rejected: {} });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('sets aside a refused session and continues', async () => {
    const send = vi.fn().mockRejectedValueOnce(failure(400)).mockResolvedValue(undefined);
    expect(await sendPending(pending, send, () => true)).toEqual({ sent: ['b', 'c'], rejected: { a: 'failed' } });
  });

  it('stops when another user signs in between two sessions', async () => {
    let sameUser = true;
    const send = vi.fn().mockImplementation(async () => {
      sameUser = false;
    });
    expect(await sendPending(pending, send, () => sameUser)).toEqual({ sent: ['a'], rejected: {} });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([401, 429, 503])('treats %i as temporary', async (status) => {
    const send = vi.fn().mockRejectedValue(failure(status));
    expect(await sendPending(pending, send, () => true)).toEqual({ sent: [], rejected: {} });
  });
});
