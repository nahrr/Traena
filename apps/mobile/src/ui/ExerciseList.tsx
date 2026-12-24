import { useQuery } from '@tanstack/react-query';
import { FlatList, Pressable, StyleSheet } from 'react-native';

import type { Exercise } from '@/api/client';
import { exercisesQuery } from '@/api/queries';

import { AppText, Field, Placeholder } from './components';
import { muscleGroupNames } from './muscleGroups';
import { space, touch, useTheme } from './theme';
import { useRefresh } from './useRefresh';

function filterExercises(exercises: Exercise[], search: string): Exercise[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return exercises.filter((exercise) => {
    const text = `${exercise.name} ${muscleGroupNames[exercise.muscleGroup]}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Search field and list. The parent keeps the search text, so it can offer to create what was not found. */
export function ExerciseList({
  search,
  onSearch,
  onSelect,
}: {
  search: string;
  onSearch: (search: string) => void;
  onSelect: (exercise: Exercise) => void;
}) {
  const theme = useTheme();
  const { data, error, isPending, refetch } = useQuery(exercisesQuery);
  const refresh = useRefresh(refetch);

  return (
    <>
      <Field label="Search exercises" hideLabel placeholder="Search" value={search} onChangeText={onSearch} />
      <FlatList
        data={filterExercises(data ?? [], search)}
        keyExtractor={(exercise) => exercise.id}
        keyboardShouldPersistTaps="handled"
        {...refresh}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onSelect(item)}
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
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
