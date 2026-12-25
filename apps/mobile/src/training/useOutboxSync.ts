import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { api, unwrap } from '@/api/client';
import { invalidateTraining } from '@/api/queries';

import { sendPending } from './outbox';
import { useTraining } from './useTraining';

const retryIntervalMs = 60_000;

/** Sends finished sessions when one is added, when the app comes back to the front, and every minute until done. */
export function useOutboxSync() {
  const client = useQueryClient();
  const waiting = useTraining((state) => state.pending.filter((session) => !session.rejection).length);

  useEffect(() => {
    if (waiting === 0) {
      return;
    }

    let running = false;
    const sync = async () => {
      if (running) {
        return;
      }
      running = true;
      try {
        const { owner, pending } = useTraining.getState();
        const result = await sendPending(
          pending,
          ({ id, body }) => unwrap(api.PUT('/v1/sessions/{id}', { params: { path: { id } }, body })),
          () => useTraining.getState().owner === owner,
        );
        useTraining.getState().applySendResult(result);
        if (result.sent.length > 0) {
          await invalidateTraining(client);
        }
      } finally {
        running = false;
      }
    };

    void sync();
    const timer = setInterval(sync, retryIntervalMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void sync();
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [client, waiting]);
}
