import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { exercisesQuery } from '@/api/queries';
import { AppText, Button, Field, Placeholder } from '@/ui/components';
import { filterExercises } from '@/ui/ExercisePicker';
import { muscleGroupNames } from '@/ui/muscleGroups';
import { space, touch, useTheme } from '@/ui/theme';

export default function Exercises() {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const { data, error, isPending, isRefetching, refetch } = useQuery(exercisesQuery);

  return (
    <View style={styles.page}>
      <Field label="Search exercises" hideLabel placeholder="Search" value={search} onChangeText={setSearch} />
      <FlatList
        data={filterExercises(data ?? [], search)}
        keyExtractor={(exercise) => exercise.id}
        keyboardShouldPersistTaps="handled"
        refreshing={isRefetching}
        onRefresh={refetch}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.id } })}
            style={[styles.row, { borderColor: theme.border }]}>
            <AppText>{item.name}</AppText>
            <AppText size="small" muted>
              {muscleGroupNames[item.muscleGroup]}
              {item.isCustom ? ' · Yours' : ''}
            </AppText>
          </Pressable>
        )}
        ListEmptyComponent={
          <Placeholder loading={isPending} error={error} onRetry={refetch}>
            No matching exercise.
          </Placeholder>
        }
      />
      <Button title="New exercise" kind="secondary" onPress={() => router.push('/exercise/new')} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: space.l, gap: space.m },
  row: {
    minHeight: touch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
