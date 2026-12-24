import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/useAuth';
import { AppText, Button } from '@/ui/components';
import { showError } from '@/ui/dialogs';
import { space } from '@/ui/theme';

export default function SignIn() {
  const signIn = useAuth((state) => state.signIn);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    setBusy(true);
    signIn()
      .catch(showError)
      .finally(() => setBusy(false));
  };

  return (
    <SafeAreaView style={styles.page}>
      <AppText size="title" accessibilityRole="header">
        Personal Trainer
      </AppText>
      <AppText muted>Plan your workouts, log every set and see your lifts improve.</AppText>
      <Button title="Sign in or create account" busy={busy} onPress={submit} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.l },
});
