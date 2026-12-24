import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Exercise, MuscleGroup } from '@/api/client';
import { useCreateExercise } from '@/api/queries';

import { AppText, Button, Field } from './components';
import { showError } from './dialogs';
import { muscleGroupNames } from './muscleGroups';
import { space, touch, useTheme } from './theme';

export function ExerciseForm({
  initialName = '',
  onCreated,
}: {
  initialName?: string;
  onCreated: (exercise: Exercise) => void;
}) {
  const theme = useTheme();
  const [name, setName] = useState(initialName);
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | null>(null);
  const create = useCreateExercise();

  return (
    <View style={styles.form}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} autoFocus />
      <AppText size="small" muted>
        Muscle group
      </AppText>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {(Object.keys(muscleGroupNames) as MuscleGroup[]).map((group) => {
          const selected = group === muscleGroup;
          return (
            <Pressable
              key={group}
              accessibilityRole="radio"
              aria-checked={selected}
              onPress={() => setMuscleGroup(group)}
              style={[styles.chip, { backgroundColor: selected ? theme.accent : theme.field }]}>
              <AppText style={{ color: selected ? theme.onAccent : theme.text }}>{muscleGroupNames[group]}</AppText>
            </Pressable>
          );
        })}
      </View>
      <Button
        title="Save exercise"
        disabled={!name.trim() || !muscleGroup}
        busy={create.isPending}
        onPress={() =>
          muscleGroup &&
          create.mutate({ name: name.trim(), muscleGroup }, { onSuccess: onCreated, onError: showError })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.m },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { minHeight: touch, justifyContent: 'center', paddingHorizontal: space.l, borderRadius: touch / 2 },
});
