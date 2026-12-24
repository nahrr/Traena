import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from './components';
import { formatClock } from './format';
import { space, useTheme } from './theme';
import { useNow } from './useNow';

/** Counts down to a fixed time, so it stays right after the phone has been locked. */
export function RestTimer({ endsAt, onChange }: { endsAt: number; onChange: (endsAt: number | null) => void }) {
  const theme = useTheme();
  const seconds = Math.ceil((endsAt - useNow()) / 1000);
  const over = seconds <= 0;

  useEffect(() => {
    if (over) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  }, [over]);

  return (
    <View style={[styles.bar, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <View style={styles.grow}>
        <AppText size="small" muted>
          Rest
        </AppText>
        <AppText size={over ? 'heading' : 'title'} style={styles.clock} accessibilityRole="timer">
          {over ? 'Time for the next set' : formatClock(seconds)}
        </AppText>
      </View>
      {!over && <Button title="+30 s" kind="secondary" onPress={() => onChange(endsAt + 30_000)} />}
      <Button title={over ? 'OK' : 'Skip'} kind="secondary" onPress={() => onChange(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.l,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  grow: { flex: 1 },
  clock: { fontVariant: ['tabular-nums'] },
});
