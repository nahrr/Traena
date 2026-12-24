import { Modal, StyleSheet, View } from 'react-native';

import { AppText, Button } from './components';
import { useWebDialog } from './dialogs';
import { radius, space, useTheme } from './theme';

/** Stands in for the native dialog when the app runs in a browser. */
export function WebDialog() {
  const theme = useTheme();
  const dialog = useWebDialog((state) => state.dialog);
  if (!dialog) {
    return null;
  }

  const { title, message, action } = dialog;
  const close = () => useWebDialog.setState({ dialog: null });

  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.background }]}>
          <AppText size="heading" accessibilityRole="header">
            {title}
          </AppText>
          <AppText muted>{message}</AppText>
          <View style={styles.actions}>
            <View style={styles.grow}>
              <Button title={action ? 'Cancel' : 'OK'} kind="secondary" onPress={close} />
            </View>
            {action && (
              <View style={styles.grow}>
                <Button
                  title={action.label}
                  onPress={() => {
                    close();
                    action.onPress();
                  }}
                />
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: '#000000a0' },
  card: { width: '100%', maxWidth: 400, borderRadius: radius, padding: space.xl, gap: space.l },
  actions: { flexDirection: 'row', gap: space.s },
  grow: { flex: 1 },
});
