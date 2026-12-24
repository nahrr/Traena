import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { sessionsQuery } from '@/api/queries';
import type { PendingSession } from '@/training/outbox';
import { useTraining } from '@/training/useTraining';
import { AppText, Button, Section, Placeholder } from '@/ui/components';
import { confirm } from '@/ui/dialogs';
import { formatDate, formatDuration, formatVolume, plural } from '@/ui/format';
import { space } from '@/ui/theme';
import { useRefresh } from '@/ui/useRefresh';

export default function History() {
  const pending = useTraining((state) => state.pending);
  const { data, error, isPending, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery(sessionsQuery);
  const refresh = useRefresh(refetch);
  const sessions = data?.pages.flatMap((page) => page.items);

  return (
    <FlatList
      data={sessions}
      keyExtractor={(session) => session.id}
      contentContainerStyle={styles.page}
      {...refresh}
      onEndReached={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
      ListHeaderComponent={
        pending.length > 0 ? (
          <View style={styles.pending}>
            {pending.map((session) => (
              <PendingCard key={session.id} session={session} />
            ))}
          </View>
        ) : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/session/[id]', params: { id: item.id } })}>
          <Section>
            <View style={styles.row}>
              <AppText size="heading" style={styles.name}>
                {item.name}
              </AppText>
              <AppText size="small" muted>
                {formatDate(item.startedAt)}
              </AppText>
            </View>
            <AppText size="small" muted>
              {[
                formatDuration(item.startedAt, item.completedAt),
                plural(item.exerciseCount, 'exercise'),
                plural(item.setCount, 'set'),
                formatVolume(item.volumeKg),
              ].join(' · ')}
            </AppText>
          </Section>
        </Pressable>
      )}
      ListEmptyComponent={
        <Placeholder loading={isPending} error={error} onRetry={refetch}>
          {pending.length === 0 && 'Finished workouts show up here.'}
        </Placeholder>
      }
      ListFooterComponent={isFetchingNextPage ? <Placeholder loading /> : undefined}
    />
  );
}

function PendingCard({ session }: { session: PendingSession }) {
  const discardPending = useTraining((state) => state.discardPending);
  return (
    <Section>
      <AppText size="heading">{session.body.name}</AppText>
      <AppText size="small" muted>
        {session.rejection
          ? `Could not be saved: ${session.rejection}`
          : 'Saved on this phone. It uploads when you are online.'}
      </AppText>
      {session.rejection && (
        <Button
          title="Delete"
          kind="danger"
          onPress={() =>
            confirm('Delete this workout?', 'It only exists on this phone and cannot be restored.', 'Delete', () =>
              discardPending(session.id),
            )
          }
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.l, gap: space.m },
  pending: { gap: space.m },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.m },
  name: { flexShrink: 1 },
});
