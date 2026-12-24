import Constants from 'expo-constants';
import { ScrollView, StyleSheet } from 'react-native';

import { useDeleteAccount } from '@/api/queries';
import { useAuth } from '@/auth/useAuth';
import { useTraining } from '@/training/useTraining';
import { AppText, Button, Section } from '@/ui/components';
import { confirm, showError } from '@/ui/dialogs';
import { space } from '@/ui/theme';

export default function Profile() {
  const signOut = useAuth((state) => state.signOut);
  const hasUnsaved = useTraining((state) => state.active !== null || state.pending.length > 0);
  const deleteAccount = useDeleteAccount();

  const leave = () => void signOut().catch(showError);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Button
        title="Sign out"
        kind="secondary"
        onPress={() =>
          hasUnsaved
            ? confirm('Sign out and lose workouts?', 'This phone has workouts that are not uploaded yet.', 'Sign out', leave)
            : leave()
        }
      />
      <Section>
        <AppText size="heading">Delete my data</AppText>
        <AppText muted>Permanently removes your workouts, history and exercises.</AppText>
        <Button
          title="Delete all my data"
          kind="danger"
          busy={deleteAccount.isPending}
          onPress={() =>
            confirm('Delete all your data?', 'This cannot be undone.', 'Delete', () =>
              deleteAccount.mutate(undefined, { onSuccess: leave, onError: showError }),
            )
          }
        />
      </Section>
      <AppText size="small" muted>
        Version {Constants.expoConfig?.version}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ page: { padding: space.l, gap: space.xl } });
