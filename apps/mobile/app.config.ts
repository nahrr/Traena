import type { ExpoConfig } from 'expo/config';

const applicationId = 'com.nahrr.personaltrainer';

const config: ExpoConfig = {
  name: 'Personal Trainer',
  slug: 'personal-trainer',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'personaltrainer',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: applicationId, icon: './assets/expo.icon' },
  android: {
    package: applicationId,
    // Workout data stays out of Google's automatic backups.
    allowBackup: false,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
  },
  web: { output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      { backgroundColor: '#0e0e0e', image: './assets/images/splash-icon.png', imageWidth: 76 },
    ],
    [
      'react-native-auth0',
      // The native build needs some domain, even when only the development token is used.
      { domain: process.env.EXPO_PUBLIC_AUTH0_DOMAIN || 'auth0.invalid', customScheme: 'personaltrainer' },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
