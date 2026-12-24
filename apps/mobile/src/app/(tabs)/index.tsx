import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { workoutQuery, workoutsQuery } from '@/api/queries';
import { countDoneSets } from '@/training/activeSession';
import { useTraining } from '@/training/useTraining';
import { AppText, Button, Section, Placeholder } from '@/ui/components';
import { showError } from '@/ui/dialogs';
import { formatDate, plural } from '@/ui/format';
import { radius, space, useTheme } from '@/ui/theme';
import { useRefresh } from '@/ui/useRefresh';

const maxPrefetched = 20;

export default function Train() {
  const theme = useTheme();
  const client = useQueryClient();
  const { data: workouts, error, isPending, refetch } = useQuery(workoutsQuery);
  const refresh = useRefresh(refetch);
  const { active, start } = useTraining();
  const [startingId, setStartingId] = useState<string | null>(null);

  // Load the details too, so workouts can be started without a connection.
  useEffect(() => {
    for (const { id } of workouts?.slice(0, maxPrefetched) ?? []) {
      void client.prefetchQuery(workoutQuery(id));
    }
  }, [client, workouts]);

  const startWorkout = async (id: string) => {
    setStartingId(id);
    try {
      const query = workoutQuery(id);
      const saved = client.getQueryData(query.queryKey);
      const isStale = client.getQueryState(query.queryKey)?.isInvalidated;
      // A stale copy only means older "last time" numbers, which beats not being able to start.
      const workout = await client.fetchQuery({ ...query, retry: false, staleTime: isStale ? 0 : Infinity }).catch((e) => {
        if (saved) {
          return saved;
        }
        throw e;
      });
      start(workout);
      router.push('/session/active');
    } catch (e) {
      showError(e);
    } finally {
      setStartingId(null);
    }
  };

  return (
    <FlatList
      data={workouts}
      keyExtractor={(workout) => workout.id}
      contentContainerStyle={styles.page}
      {...refresh}
      ListHeaderComponent={
        active ? (
          <View style={[styles.active, { backgroundColor: theme.highlight }]}>
            <View style={styles.grow}>
              <AppText size="heading" style={{ color: theme.onHighlight }}>
                {active.name}
              </AppText>
              <AppText size="small" style={{ color: theme.onHighlight }}>
                In progress · {plural(countDoneSets(active), 'set')} done
              </AppText>
            </View>
            <Button title="Continue" onPress={() => router.push('/session/active')} />
          </View>
        ) : (
          <Button
            title="Start empty workout"
            kind="secondary"
            onPress={() => {
              start(null);
              router.push('/session/active');
            }}
          />
        )
      }
      renderItem={({ item }) => (
        <Section style={styles.workout}>
          <View style={styles.grow}>
            <AppText size="heading">{item.name}</AppText>
            <AppText size="small" muted>
              {plural(item.exerciseCount, 'exercise')}
              {item.lastPerformedAt ? ` · Last done ${formatDate(item.lastPerformedAt)}` : ''}
            </AppText>
          </View>
          <Button
            title="Edit"
            accessibilityLabel={`Edit ${item.name}`}
            kind="secondary"
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: item.id } })}
          />
          <Button
            title="Start"
            accessibilityLabel={`Start ${item.name}`}
            disabled={Boolean(active)}
            busy={startingId === item.id}
            onPress={() => startWorkout(item.id)}
          />
        </Section>
      )}
      ListEmptyComponent={
        <Placeholder loading={isPending} error={error} onRetry={refetch}>
          Create a workout to plan your exercises, sets and rest.
        </Placeholder>
      }
      ListFooterComponent={
        workouts ? <Button title="New workout" kind="secondary" onPress={() => router.push('/workout/new')} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  page: { padding: space.l, gap: space.l },
  active: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, borderRadius: radius },
  workout: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  grow: { flex: 1 },
});
