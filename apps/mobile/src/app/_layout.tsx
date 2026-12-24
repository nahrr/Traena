import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, useFonts } from '@expo-google-fonts/barlow-condensed';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';

import { persistMaxAge, queryClient } from '@/api/queryClient';
import { useAuth } from '@/auth/useAuth';
import { useOutboxSync } from '@/training/useOutboxSync';
import { font, isDarkScheme, useTheme } from '@/ui/theme';
import { WebDialog } from '@/ui/WebDialog';

SplashScreen.preventAutoHideAsync();

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'query-cache' });

export default function RootLayout() {
  const theme = useTheme();
  const base = isDarkScheme(useColorScheme()) ? DarkTheme : DefaultTheme;
  const { status, restore } = useAuth();
  const [fontsLoaded, fontError] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  // Without the fonts the app still works in the phone's own.
  const ready = status !== 'loading' && (fontsLoaded || fontError !== null);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    if (ready) {
      SplashScreen.hide();
    }
  }, [ready]);

  // Refetch stale data when the app comes back to the front. Browsers already do this themselves.
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => subscription.remove();
  }, []);

  if (!ready) {
    return null;
  }

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: persistMaxAge, buster: 'v1' }}>
      <ThemeProvider
        value={{
          ...base,
          colors: {
            primary: theme.text,
            background: theme.background,
            card: theme.background,
            text: theme.text,
            border: theme.border,
            notification: theme.danger,
          },
        }}>
        <StatusBar style="auto" />
        {status === 'signedIn' && <OutboxSync />}
        <Stack screenOptions={{
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            headerTitleStyle: { fontFamily: font.semiBold, fontSize: 24 },
          }}>
          <Stack.Protected guard={status === 'signedIn'}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="workout/new" options={{ title: 'New workout' }} />
            <Stack.Screen name="workout/[id]" options={{ title: 'Edit workout' }} />
            <Stack.Screen name="session/active" options={{ title: 'Workout' }} />
            <Stack.Screen name="session/[id]" options={{ title: '' }} />
            <Stack.Screen name="exercise/new" options={{ title: 'New exercise' }} />
            <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          </Stack.Protected>
        </Stack>
        {Platform.OS === 'web' && <WebDialog />}
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
}

function OutboxSync() {
  useOutboxSync();
  return null;
}
