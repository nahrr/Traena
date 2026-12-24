import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type { Exercise } from '@/api/client';

import { AppText, Button, IconButton } from './components';
import { ExerciseForm } from './ExerciseForm';
import { ExerciseList } from './ExerciseList';
import { space, useTheme } from './theme';

export function ExercisePicker({ onPick, onClose }: { onPick: (exercise: Exercise) => void; onClose: () => void }) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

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
              <ExerciseList search={search} onSearch={setSearch} onSelect={onPick} />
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
});
