import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';

const isRefusal = (error: Error) => 'status' in error && typeof error.status === 'number' && error.status < 500;

// Must stay under 24.8 days. Longer timers overflow and fire at once, which empties the cache.
const cacheLifetimeMs = 1000 * 60 * 60 * 24 * 14;

/** Kept for two weeks and saved to disk, so workouts open in a gym with no signal. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: cacheLifetimeMs,
      retry: (failures, error) => failures < 2 && !isRefusal(error),
    },
  },
});

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'query-cache' });
export const persistOptions = { persister, maxAge: cacheLifetimeMs, buster: 'v1' };

/** Forgets the user's data. The saved copy goes too, because the persister only catches up a second later. */
export async function clearCache() {
  queryClient.clear();
  await persister.removeClient();
}
