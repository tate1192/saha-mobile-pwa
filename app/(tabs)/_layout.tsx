import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { useAuthStore } from '@/src/auth/store';
import { useTheme } from '@/src/theme/ThemeProvider';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

function tabIcon(name: SymbolName) {
  return ({ color }: { color: ColorValue | null }) => (
    <SymbolView name={name} tintColor={color ?? undefined} size={24} />
  );
}

export default function TabLayout() {
  const token = useAuthStore((state) => state.token);
  const { colors } = useTheme();

  if (!token) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryDark,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarHideOnKeyboard: true,
      }}>
      <Tabs.Screen
        name="jobs"
        options={{
          title: 'İşlerim',
          tabBarIcon: tabIcon({ ios: 'briefcase.fill', android: 'work', web: 'work' }),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: tabIcon({
            ios: 'person.crop.circle.fill',
            android: 'person',
            web: 'person',
          }),
        }}
      />
    </Tabs>
  );
}
