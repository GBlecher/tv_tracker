import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { usePageStyle } from '@/components/Backdrop';
import { colors } from '@/constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (active: IconName, inactive: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={26} color={color as string} />
  );

export default function TabLayout() {
  const pageStyle = usePageStyle();
  return (
    <Tabs
      screenOptions={{
        sceneStyle: pageStyle,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: 'transparent', borderTopColor: colors.border },
        headerStyle: { backgroundColor: 'transparent' },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '800', fontSize: 22 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        // Disable the static render of the header on web to prevent a hydration error.
        headerShown: useClientOnlyValue(false, true),
      }}>
      <Tabs.Screen name="index" options={{ title: 'TV series', tabBarIcon: icon('tv', 'tv-outline') }} />
      <Tabs.Screen name="movies" options={{ title: 'Movies', tabBarIcon: icon('film', 'film-outline') }} />
      <Tabs.Screen
        name="discover"
        // Has its own title, which moves away when scrolling.
        options={{ title: 'Discover', headerShown: false, tabBarIcon: icon('compass', 'compass-outline') }}
      />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon('calendar', 'calendar-outline') }} />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: icon('person-circle', 'person-circle-outline') }}
      />
    </Tabs>
  );
}
