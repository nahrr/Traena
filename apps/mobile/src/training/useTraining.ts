import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Workout } from '@/api/client';

import * as sessions from './activeSession';
import type { PendingSession, SendResult } from './outbox';

interface TrainingState {
  /** Subject of the user this data belongs to. */
  owner: string | null;
  active: sessions.ActiveSession | null;
  pending: PendingSession[];
  start(workout: Workout | null): void;
  update(change: (session: sessions.ActiveSession) => sessions.ActiveSession): void;
  /** Moves the session to the outbox. Returns false when there is nothing valid to save. */
  finish(): boolean;
  discard(): void;
  applySendResult(result: SendResult): void;
  discardPending(id: string): void;
  reset(owner: string | null): void;
}

let markLoaded: () => void;
/** Resolves once the saved state has been read from the phone, or reading it failed. */
export const trainingLoaded = new Promise<void>((resolve) => {
  markLoaded = resolve;
});

/** Saved to the phone on every change, so a closed app or lost signal never loses a set. */
export const useTraining = create<TrainingState>()(
  persist(
    (set, get) => ({
      owner: null,
      active: null,
      pending: [],
      start: (workout) => set({ active: sessions.startSession(workout, new Date(), randomUUID) }),
      update: (change) => set(({ active }) => ({ active: active && change(active) })),
      finish() {
        const { active, pending } = get();
        const body = active && sessions.toSaveRequest(active, new Date());
        if (!active || !body) {
          return false;
        }
        set({ active: null, pending: [...pending, { id: active.id, body, rejection: null }] });
        return true;
      },
      discard: () => set({ active: null }),
      applySendResult: ({ sent, rejected }) =>
        set(({ pending }) => ({
          pending: pending
            .filter((session) => !sent.includes(session.id))
            .map((session) => ({ ...session, rejection: rejected[session.id] ?? session.rejection })),
        })),
      discardPending: (id) => set(({ pending }) => ({ pending: pending.filter((session) => session.id !== id) })),
      reset: (owner) => set({ owner, active: null, pending: [] }),
    }),
    {
      name: 'training',
      version: 1,
      onRehydrateStorage: () => () => markLoaded(),
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ owner, active, pending }) => ({ owner, active, pending }),
    },
  ),
);
