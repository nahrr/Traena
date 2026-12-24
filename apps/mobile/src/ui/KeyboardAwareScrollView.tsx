import { KeyboardAvoidingView, Platform, ScrollView, type ScrollViewProps, StyleSheet } from 'react-native';

export function KeyboardAwareScrollView(props: ScrollViewProps) {
  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      // Roughly the height of the navigation header above this view.
      keyboardVerticalOffset={100}>
      <ScrollView keyboardShouldPersistTaps="handled" {...props} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
