import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type { Exercise } from '@/api/client';
import { exercisesQuery } from '@/api/queries';

import { AppText, Button, Field, IconButton, Placeholder } from './components';
import { ExerciseForm } from './ExerciseForm';
import { muscleGroupNames } from './muscleGroups';
import { space, touch, useTheme } from './theme';

export function filterExercises(exercises: Exercise[], search: string): Exercise[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return exercises.filter((exercise) => {
    const text = `${exercise.name} ${muscleGroupNames[exercise.muscleGroup]}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function ExercisePicker({ onPick, onClose }: { onPick: (exercise: Exercise) => void; onClose: () => void }) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const { data, error, isPending, refetch } = useQuery(exercisesQuery);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.page, { backgroundColor: theme.background }]}>
          <View style={styles.header}>
            <AppText size="heading" accessibilityRole="header">
              {creating ? 'New exercise' : 'Add exercise'}
            </AppText>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          {creating ? (
            <ExerciseForm initialName={search.trim()} onCreated={onPick} />
          ) : (
            <>
              <Field label="Search exercises" hideLabel placeholder="Search" value={search} onChangeText={setSearch} />
              <FlatList
                data={filterExercises(data ?? [], search)}
                keyExtractor={(exercise) => exercise.id}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onPick(item)}
                    style={[styles.row, { borderColor: theme.border }]}>
                    <AppText>{item.name}</AppText>
                    <AppText size="small" muted>
                      {muscleGroupNames[item.muscleGroup]}
                    </AppText>
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Placeholder loading={isPending} error={error} onRetry={refetch}>
                    No matching exercise.
                  </Placeholder>
                }
              />
              <Button title="Create new exercise" kind="secondary" onPress={() => setCreating(true)} />
            </>
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: space.l, gap: space.m },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: {
    minHeight: touch + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
