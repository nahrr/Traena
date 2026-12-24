import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ExerciseForm } from '@/ui/ExerciseForm';
import { KeyboardAwareScrollView } from '@/ui/KeyboardAwareScrollView';
import { space } from '@/ui/theme';

export default function NewExercise() {
  return (
    <KeyboardAwareScrollView contentContainerStyle={styles.page}>
      <ExerciseForm onCreated={() => router.back()} />
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({ page: { padding: space.l } });
