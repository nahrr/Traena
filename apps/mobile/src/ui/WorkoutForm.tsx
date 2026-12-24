import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { SaveWorkoutRequest, Workout } from '@/api/client';
import { parseReps, parseWeight, parseWholeNumber } from '@/training/numbers';

import { AppText, Button, Section, Field, IconButton } from './components';
import { ExercisePicker } from './ExercisePicker';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';
import { space } from './theme';

interface PlannedExercise {
  key: string;
  exerciseId: string;
  name: string;
  sets: string;
  reps: string;
  weight: string;
  rest: string;
}

const maxExercises = 50;

function toDraft(workout: Workout): PlannedExercise[] {
  return workout.exercises.map((exercise) => ({
    key: randomUUID(),
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    sets: String(exercise.targetSets),
    reps: String(exercise.targetReps),
    weight: exercise.targetWeightKg === null ? '' : String(exercise.targetWeightKg),
    rest: String(exercise.restSeconds),
  }));
}

/** Returns a message instead when something needs fixing. */
function toRequest(name: string, notes: string, exercises: PlannedExercise[]): SaveWorkoutRequest | string {
  if (!name.trim()) {
    return 'Give the workout a name.';
  }
  if (exercises.length === 0) {
    return 'Add at least one exercise.';
  }
  const request: SaveWorkoutRequest = { name: name.trim(), notes: notes.trim() || null, exercises: [] };
  for (const exercise of exercises) {
    const targetSets = parseWholeNumber(exercise.sets, 1, 30);
    const targetReps = parseReps(exercise.reps);
    const weight = parseWeight(exercise.weight);
    const restSeconds = parseWholeNumber(exercise.rest || '0', 0, 1800);
    if (targetSets === null || targetReps === null || weight === null || restSeconds === null) {
      return `Check the numbers for ${exercise.name}: 1–30 sets, 1–1000 reps, up to 1500 kg and 1800 seconds of rest.`;
    }
    request.exercises.push({
      exerciseId: exercise.exerciseId,
      targetSets,
      targetReps,
      targetWeightKg: exercise.weight.trim() ? weight : null,
      restSeconds,
    });
  }
  return request;
}

export function WorkoutForm({
  workout,
  busy,
  onSave,
  onDelete,
}: {
  workout?: Workout;
  busy: boolean;
  onSave: (request: SaveWorkoutRequest) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(workout?.name ?? '');
  const [notes, setNotes] = useState(workout?.notes ?? '');
  const [exercises, setExercises] = useState(() => (workout ? toDraft(workout) : []));
  const [picking, setPicking] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const request = toRequest(name, notes, exercises);
  const problem = attempted && typeof request === 'string' ? request : null;

  const edit = (key: string, values: Partial<PlannedExercise>) =>
    setExercises((all) => all.map((exercise) => (exercise.key === key ? { ...exercise, ...values } : exercise)));

  const move = (index: number, offset: number) =>
    setExercises((all) => {
      const next = [...all];
      const [moved] = next.splice(index, 1);
      next.splice(index + offset, 0, moved);
      return next;
    });

  const save = () => {
    setAttempted(true);
    if (typeof request !== 'string') {
      onSave(request);
    }
  };

  return (
    <KeyboardAwareScrollView contentContainerStyle={styles.page}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} placeholder="Push day" />
      <Field label="Notes" value={notes} onChangeText={setNotes} maxLength={1000} multiline style={styles.notes} />

      {exercises.map((exercise, index) => (
        <Section key={exercise.key}>
          <View style={styles.header}>
            <AppText size="heading" style={styles.name}>
              {exercise.name}
            </AppText>
            <IconButton icon="up" label={`Move ${exercise.name} up`} disabled={index === 0} onPress={() => move(index, -1)} />
            <IconButton
              icon="down"
              label={`Move ${exercise.name} down`}
              disabled={index === exercises.length - 1}
              onPress={() => move(index, 1)}
            />
            <IconButton
              icon="close"
              label={`Remove ${exercise.name}`}
              onPress={() => setExercises((all) => all.filter(({ key }) => key !== exercise.key))}
            />
          </View>
          <View style={styles.targets}>
            <View style={styles.target}>
              <Field
                label="Sets"
                value={exercise.sets}
                onChangeText={(sets) => edit(exercise.key, { sets })}
                keyboardType="number-pad"
                selectTextOnFocus
              />
            </View>
            <View style={styles.target}>
              <Field
                label="Reps"
                value={exercise.reps}
                onChangeText={(reps) => edit(exercise.key, { reps })}
                keyboardType="number-pad"
                selectTextOnFocus
              />
            </View>
            <View style={styles.target}>
              <Field
                label="Weight, kg"
                value={exercise.weight}
                onChangeText={(weight) => edit(exercise.key, { weight })}
                keyboardType="decimal-pad"
                placeholder="–"
                selectTextOnFocus
              />
            </View>
            <View style={styles.target}>
              <Field
                label="Rest, sec"
                value={exercise.rest}
                onChangeText={(rest) => edit(exercise.key, { rest })}
                keyboardType="number-pad"
                selectTextOnFocus
              />
            </View>
          </View>
        </Section>
      ))}

      {exercises.length < maxExercises && (
        <Button title="Add exercise" kind="secondary" onPress={() => setPicking(true)} />
      )}
      {problem && <AppText accessibilityRole="alert">{problem}</AppText>}
      <Button title="Save workout" busy={busy} onPress={save} />
      {onDelete && <Button title="Delete workout" kind="danger" onPress={onDelete} />}

      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={({ id, name: exerciseName }) => {
            setPicking(false);
            setExercises((all) => [
              ...all,
              { key: randomUUID(), exerciseId: id, name: exerciseName, sets: '3', reps: '10', weight: '', rest: '90' },
            ]);
          }}
        />
      )}
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.l, gap: space.l },
  notes: { paddingVertical: space.m },
  header: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
  targets: { flexDirection: 'row', gap: space.s },
  target: { flex: 1 },
});
