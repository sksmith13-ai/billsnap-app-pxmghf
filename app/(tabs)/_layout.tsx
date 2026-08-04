import React from 'react';
import { View } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import FloatingTabBar from '@/components/FloatingTabBar';
import type { TabBarItem } from '@/components/FloatingTabBar';

const TABS: TabBarItem[] = [
  {
    name: '(home)',
    route: '/(tabs)/(home)',
    icon: 'camera-alt',
    label: 'Scan',
  },
  {
    name: 'history',
    route: '/(tabs)/history',
    icon: 'history',
    label: 'History',
  },
  {
    name: 'profile',
    route: '/(tabs)/profile',
    icon: 'person',
    label: 'Profile',
  },
];

export default function TabLayout() {
  const pathname = usePathname();

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={() => <FloatingTabBar tabs={TABS} />}
      >
        <Tabs.Screen name="(home)" />
        <Tabs.Screen name="history" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </View>
  );
}
