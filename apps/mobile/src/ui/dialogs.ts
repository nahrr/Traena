import { Alert, Platform } from 'react-native';
import { create } from 'zustand';

export interface Dialog {
  title: string;
  message: string;
  /** Missing for a plain message, which only has an OK button. */
  action?: { label: string; onPress: () => void };
}

/** Only used on web, where Alert does nothing. WebDialog shows it. */
export const useWebDialog = create<{ dialog: Dialog | null }>(() => ({ dialog: null }));

function show(dialog: Dialog) {
  if (Platform.OS === 'web') {
    useWebDialog.setState({ dialog });
    return;
  }
  const { title, message, action } = dialog;
  Alert.alert(
    title,
    message,
    action && [
      { text: 'Cancel', style: 'cancel' },
      { text: action.label, style: 'destructive', onPress: action.onPress },
    ],
  );
}

export function showError(error: unknown) {
  show({ title: 'That did not work', message: error instanceof Error ? error.message : 'Something went wrong.' });
}

export function confirm(title: string, message: string, label: string, onPress: () => void) {
  show({ title, message, action: { label, onPress } });
}
