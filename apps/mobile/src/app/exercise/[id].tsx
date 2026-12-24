import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { ExerciseProgress } from '@/api/client';
import { progressQuery, useArchiveExercise } from '@/api/queries';
import { AppText, Button, Section, Placeholder } from '@/ui/components';
import { confirm, showError } from '@/ui/dialogs';
import { formatFullDate, formatVolume, formatWeight } from '@/ui/format';
import { ProgressChart } from '@/ui/ProgressChart';
import { space } from '@/ui/theme';

export default function ExerciseDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isPending, refetch } = useQuery(progressQuery(id));
  const archive = useArchiveExercise();

  if (!data) {
    return <Placeholder loading={isPending} error={error} onRetry={refetch} />;
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: data.exercise.name }} />
      {data.points.length > 0 ? (
        <Progress progress={data} />
      ) : (
        <Placeholder>Log this exercise in a workout to see your progress.</Placeholder>
      )}
      {data.exercise.isCustom && (
        <Button
          title="Delete exercise"
          kind="danger"
          busy={archive.isPending}
          onPress={() =>
            confirm('Delete this exercise?', 'Workouts and history that use it are kept.', 'Delete', () =>
              archive.mutate(id, { onSuccess: () => router.back(), onError: showError }),
            )
          }
        />
      )}
    </ScrollView>
  );
}

function Progress({ progress }: { progress: ExerciseProgress }) {
  const { points } = progress;
  const usesWeight = (progress.bestWeightKg ?? 0) > 0;

  return (
    <>
      {usesWeight && (
        <>
          <View style={styles.tiles}>
            <Tile label="Heaviest set" value={formatWeight(progress.bestWeightKg ?? 0)} />
            <Tile label="Best estimated 1RM" value={formatWeight(progress.bestEstimatedOneRepMaxKg ?? 0)} />
          </View>
          <ProgressChart
            title="Estimated one-rep max"
            points={points.map((point) => ({ date: point.performedAt, value: point.estimatedOneRepMaxKg }))}
          />
        </>
      )}
      <Section>
        <AppText size="heading">Sessions</AppText>
        {points.toReversed().map((point) => (
          <View key={point.sessionId} style={styles.session}>
            <AppText>{formatFullDate(point.performedAt)}</AppText>
            <AppText size="small" muted>
              {usesWeight
                ? `Top ${formatWeight(point.topWeightKg)} · 1RM ${formatWeight(point.estimatedOneRepMaxKg)} · Volume ${formatVolume(point.volumeKg)}`
                : `${point.totalReps} reps`}
            </AppText>
          </View>
        ))}
      </Section>
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Section style={styles.tile}>
      <AppText size="small" muted>
        {label}
      </AppText>
      <AppText size="title">{value}</AppText>
    </Section>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.l, gap: space.l },
  tiles: { flexDirection: 'row', gap: space.m },
  tile: { flex: 1, gap: space.xs },
  session: { gap: space.xs },
});
