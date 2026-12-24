import { randomUUID } from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import * as sessions from '@/training/activeSession';
import { useTraining } from '@/training/useTraining';
import { AppText, Button, Section, Field, Icon, IconButton } from '@/ui/components';
import { confirm } from '@/ui/dialogs';
import { ExercisePicker } from '@/ui/ExercisePicker';
import { formatClock, plural } from '@/ui/format';
import { KeyboardAwareScrollView } from '@/ui/KeyboardAwareScrollView';
import { RestTimer } from '@/ui/RestTimer';
import { font, radius, space, touch, useTheme } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

export default function ActiveSessionScreen() {
  useKeepAwake();
  const { active, update, finish, discard } = useTraining();
  const [picking, setPicking] = useState(false);

  if (!active) {
    return <Redirect href="/" />;
  }

  const doneSets = sessions.countDoneSets(active);
  const skippedSets = sessions.countSkippedSets(active);
  const hasInvalidSet = sessions.hasInvalidLoggedSet(active);

  const save = () => {
    if (finish()) {
      router.replace('/history');
    }
  };

  return (
    <SafeAreaView style={styles.fill} edges={['bottom']}>
      <KeyboardAwareScrollView contentContainerStyle={styles.page}>
        <Field
          label="Workout name"
          value={active.name}
          maxLength={80}
          onChangeText={(name) => update((session) => ({ ...session, name }))}
        />
        <Elapsed since={active.startedAt} doneSets={doneSets} />

        {active.exercises.map((exercise) => (
          <ExerciseCard key={exercise.key} exercise={exercise} />
        ))}

        <Button title="Add exercise" kind="secondary" onPress={() => setPicking(true)} />
        {hasInvalidSet && (
          <AppText accessibilityRole="alert">Fix the outlined sets: 1–1000 reps and up to 1500 kg.</AppText>
        )}
        <Button
          title="Finish workout"
          kind="secondary"
          disabled={doneSets === 0 || hasInvalidSet}
          onPress={() =>
            skippedSets > 0
              ? confirm('Finish workout?', `${plural(skippedSets, 'planned set')} not logged will be left out.`, 'Finish', save)
              : save()
          }
        />
        <Button
          title="Discard workout"
          kind="danger"
          onPress={() =>
            confirm('Discard this workout?', 'Nothing from it will be saved.', 'Discard', () => {
              discard();
              router.replace('/');
            })
          }
        />
      </KeyboardAwareScrollView>

      {active.restEndsAt !== null && (
        <RestTimer
          // A new rest period starts a new timer, so it can vibrate again.
          key={active.exercises.flatMap((exercise) => exercise.sets).filter((set) => set.done).length}
          endsAt={active.restEndsAt}
          onChange={(restEndsAt) => update((session) => ({ ...session, restEndsAt }))}
        />
      )}
      {picking && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(exercise) => {
            setPicking(false);
            update((session) => sessions.addExercise(session, exercise, randomUUID));
          }}
        />
      )}
    </SafeAreaView>
  );
}

function Elapsed({ since, doneSets }: { since: string; doneSets: number }) {
  const seconds = Math.floor((useNow() - Date.parse(since)) / 1000);
  return (
    <AppText muted style={styles.numbers}>
      {formatClock(seconds)} · {plural(doneSets, 'set')} done
    </AppText>
  );
}

function ExerciseCard({ exercise }: { exercise: sessions.ActiveExercise }) {
  const update = useTraining((state) => state.update);
  const next = sessions.nextSet(exercise);
  const remove = () => update((session) => sessions.removeExercise(session, exercise.key));

  return (
    <Section>
      <View style={styles.row}>
        <AppText size="heading" style={styles.fill}>
          {exercise.name}
        </AppText>
        <IconButton
          icon="close"
          label={`Remove ${exercise.name}`}
          onPress={() =>
            exercise.sets.some((set) => set.done)
              ? confirm(`Remove ${exercise.name}?`, 'Its logged sets are removed too.', 'Remove', remove)
              : remove()
          }
        />
      </View>
      <View style={[styles.row, styles.set]}>
        <AppText size="small" muted style={styles.setNumber}>
          Set
        </AppText>
        <AppText size="small" muted style={styles.fill}>
          kg
        </AppText>
        <AppText size="small" muted style={styles.fill}>
          Reps
        </AppText>
        <View style={styles.removeSet} />
      </View>
      {exercise.sets.map((set, index) => (
        <SetRow key={set.key} exercise={exercise} set={set} number={index + 1} isNext={set === next} />
      ))}
      {next && (
        <Button
          title={`Log set ${exercise.sets.indexOf(next) + 1}`}
          accessibilityLabel={`Log ${exercise.name} set ${exercise.sets.indexOf(next) + 1}`}
          disabled={!sessions.isSetValid(next)}
          onPress={() => {
            Haptics.impactAsync().catch(() => undefined);
            update((session) => sessions.logNextSet(session, exercise.key, Date.now(), randomUUID));
          }}
        />
      )}
    </Section>
  );
}

function SetRow({
  exercise,
  set,
  number,
  isNext,
}: {
  exercise: sessions.ActiveExercise;
  set: sessions.ActiveSet;
  number: number;
  isNext: boolean;
}) {
  const theme = useTheme();
  const update = useTraining((state) => state.update);
  const label = `${exercise.name} set ${number}`;
  const invalid = set.done && !sessions.isSetValid(set);
  const inkStyle = { color: isNext ? theme.onHighlight : set.done ? theme.text : theme.textMuted };
  const inputStyle = [styles.input, inkStyle, invalid && { borderWidth: 1, borderColor: theme.danger }];

  return (
    <View style={[styles.row, styles.set, isNext && { backgroundColor: theme.highlight }]}>
      <View style={styles.setNumber} accessible accessibilityLabel={`${label}${set.done ? ', logged' : ''}`}>
        {set.done ? <Icon name="check" color={theme.text} /> : <AppText style={[styles.numbers, inkStyle]}>{number}</AppText>}
      </View>
      <View style={styles.fill}>
        <Field
          label={`${label}, weight in kg`}
          hideLabel
          value={set.weight}
          onChangeText={(weight) => update((session) => sessions.editSet(session, exercise.key, set.key, { weight }))}
          keyboardType="decimal-pad"
          placeholder="Body"
          selectTextOnFocus
          placeholderTextColor={isNext ? theme.onHighlight : theme.textMuted}
          style={inputStyle}
        />
      </View>
      <View style={styles.fill}>
        <Field
          label={`${label}, reps`}
          hideLabel
          value={set.reps}
          onChangeText={(reps) => update((session) => sessions.editSet(session, exercise.key, set.key, { reps }))}
          keyboardType="number-pad"
          placeholder="0"
          selectTextOnFocus
          placeholderTextColor={isNext ? theme.onHighlight : theme.textMuted}
          style={inputStyle}
        />
      </View>
      <View style={styles.removeSet}>
        {(set.done || set.planned) && (
          <IconButton
            icon="close"
            label={`Remove ${label}`}
            color={isNext ? theme.onHighlight : theme.textMuted}
            onPress={() => update((session) => sessions.removeSet(session, exercise.key, set.key, randomUUID))}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: space.l, gap: space.l },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  numbers: { fontVariant: ['tabular-nums'] },
  setNumber: { width: 36 },
  removeSet: { width: touch },
  set: { paddingLeft: space.s, borderRadius: radius },
  input: { backgroundColor: 'transparent', fontFamily: font.semiBold, fontSize: 28, paddingHorizontal: 0 },
});
