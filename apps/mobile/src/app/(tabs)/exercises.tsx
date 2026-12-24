import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/ui/components';
import { ExerciseList } from '@/ui/ExerciseList';
import { space } from '@/ui/theme';

export default function Exercises() {
  const [search, setSearch] = useState('');
  return (
    <View style={styles.page}>
      <ExerciseList
        search={search}
        onSearch={setSearch}
        onSelect={({ id }) => router.push({ pathname: '/exercise/[id]', params: { id } })}
      />
      <Button title="New exercise" kind="secondary" onPress={() => router.push('/exercise/new')} />
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, padding: space.l, gap: space.m } });
