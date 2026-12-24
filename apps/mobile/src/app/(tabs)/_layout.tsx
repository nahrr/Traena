import { Tabs } from 'expo-router';

import { Icon, type IconName } from '@/ui/components';
import { font } from '@/ui/theme';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Train', icon: 'train' },
  { name: 'history', title: 'History', icon: 'history' },
  { name: 'exercises', title: 'Exercises', icon: 'exercises' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
];

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontFamily: font.bold, fontSize: 36 },
      }}>
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: ({ color }) => <Icon name={icon} color={String(color)} size={24} /> }}
        />
      ))}
    </Tabs>
  );
}
