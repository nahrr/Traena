import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { sessionQuery, useDeleteSession } from '@/api/queries';
import { AppText, Button, Section, Placeholder } from '@/ui/components';
import { confirm, showError } from '@/ui/dialogs';
import { formatDate, formatDuration, formatSet, formatTime } from '@/ui/format';
import { space } from '@/ui/theme';

export default function SessionDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isPending, refetch } = useQuery(sessionQuery(id));
  const remove = useDeleteSession();

  if (!data) {
    return <Placeholder loading={isPending} error={error} onRetry={refetch} />;
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: data.name }} />
      <AppText muted>
        {formatDate(data.startedAt)}, {formatTime(data.startedAt)} · {formatDuration(data.startedAt, data.completedAt)}
      </AppText>
      {data.exercises.map((exercise, index) => (
        <Section key={index}>
          <AppText size="heading">{exercise.name}</AppText>
          {exercise.sets.map((set, setIndex) => (
            <AppText key={setIndex}>
              {setIndex + 1}. {formatSet(set)}
            </AppText>
          ))}
        </Section>
      ))}
      <Button
        title="Delete from history"
        kind="danger"
        busy={remove.isPending}
        onPress={() =>
          confirm('Delete this workout?', 'It is also removed from your progress.', 'Delete', () =>
            remove.mutate(id, { onSuccess: () => router.back(), onError: showError }),
          )
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({ page: { padding: space.l, gap: space.l } });
