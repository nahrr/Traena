import { type AndroidSymbol, type SFSymbol, SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewProps,
} from 'react-native';

import { font, radius, space, touch, useTheme } from './theme';

const textSizes = StyleSheet.create({
  title: { fontFamily: font.bold, fontSize: 40, lineHeight: 44 },
  heading: { fontFamily: font.semiBold, fontSize: 24, lineHeight: 28 },
  body: { fontSize: 16 },
  small: { fontSize: 14 },
});

export function AppText({
  size = 'body',
  muted,
  style,
  ...props
}: TextProps & { size?: keyof typeof textSizes; muted?: boolean }) {
  const theme = useTheme();
  return <Text style={[textSizes[size], { color: muted ? theme.textMuted : theme.text }, style]} {...props} />;
}

const icons = {
  add: { ios: 'plus', android: 'add', web: 'add' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  down: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  exercises: { ios: 'chart.line.uptrend.xyaxis', android: 'show_chart', web: 'show_chart' },
  history: { ios: 'clock', android: 'history', web: 'history' },
  profile: { ios: 'person', android: 'person', web: 'person' },
  train: { ios: 'dumbbell', android: 'fitness_center', web: 'fitness_center' },
  up: { ios: 'chevron.up', android: 'keyboard_arrow_up', web: 'keyboard_arrow_up' },
} satisfies Record<string, { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol }>;

export type IconName = keyof typeof icons;

export function Icon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  return <SymbolView name={icons[name]} tintColor={color} size={size} />;
}

/** A block of the page, set off by a line above it. */
export function Section({ style, ...props }: ViewProps) {
  const theme = useTheme();
  return <View style={[styles.section, { borderColor: theme.border }, style]} {...props} />;
}

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  kind?: 'primary' | 'highlight' | 'secondary' | 'danger';
  busy?: boolean;
};

export function Button({ title, kind = 'primary', busy, disabled, ...props }: ButtonProps) {
  const theme = useTheme();
  const color = {
    primary: theme.onAccent,
    highlight: theme.onHighlight,
    secondary: theme.text,
    danger: theme.danger,
  }[kind];
  const backgroundColor = { primary: theme.accent, highlight: theme.highlight, secondary: undefined, danger: undefined }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={busy}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor: backgroundColor ?? theme.border },
        (pressed || disabled || busy) && styles.dimmed,
      ]}
      {...props}>
      {busy ? <ActivityIndicator color={color} /> : <Text style={[styles.buttonText, { color }]}>{title}</Text>}
    </Pressable>
  );
}

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  /** Read out by screen readers. */
  label: string;
  color?: string;
};

export function IconButton({ icon, label, color, disabled, ...props }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && styles.dimmed]}
      {...props}>
      <Icon name={icon} color={color ?? theme.textMuted} />
    </Pressable>
  );
}

/** `label` is shown above the field, or only read out when `hideLabel` is set. */
export function Field({ label, hideLabel, style, ...props }: TextInputProps & { label: string; hideLabel?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      {!hideLabel && (
        <AppText size="small" muted>
          {label}
        </AppText>
      )}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textMuted}
        style={[styles.input, { backgroundColor: theme.field, color: theme.text }, style]}
        {...props}
      />
    </View>
  );
}

/** Shown in place of a list or page that has no data yet. */
export function Placeholder({
  loading,
  error,
  onRetry,
  children,
}: {
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  const theme = useTheme();
  if (loading) {
    return <ActivityIndicator style={styles.placeholder} color={theme.accent} accessibilityLabel="Loading" />;
  }
  return (
    <View style={styles.placeholder}>
      <AppText muted style={styles.centered}>
        {error ? error.message : children}
      </AppText>
      {error && onRetry && <Button title="Try again" kind="secondary" onPress={onRetry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: 1, paddingTop: space.l, gap: space.m },
  button: {
    minHeight: touch,
    borderRadius: radius,
    borderWidth: 1,
    paddingHorizontal: space.l,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: font.semiBold, fontSize: 20 },
  dimmed: { opacity: 0.5 },
  iconButton: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  field: { gap: space.xs, flexShrink: 1 },
  input: { minHeight: touch, borderRadius: radius, paddingHorizontal: space.m, fontSize: 16 },
  placeholder: { padding: space.xl, gap: space.l, alignItems: 'center' },
  centered: { textAlign: 'center' },
});
