import { Tabs } from 'expo-router/tabs';

import { PillTabBar, TvRail } from '@/components/tab-bar';
import { useColors } from '@/components/ui';
import { TV } from '@/lib/tv';

/**
 * Home, Network (with the rarely used security modes at its foot) and Settings, under the floating pill tab bar the Butter
 * design draws (icons only, the current tab in butter). The bar is ours, so it
 * follows the theme in every scheme. On a TV it is a rail down the left side, one press of Left away.
 */
export default function TabLayout() {
  const c = useColors();
  return (
    <Tabs
      tabBar={(props) => (TV ? <TvRail {...props} /> : <PillTabBar {...props} />)}
      screenOptions={{ headerShown: false, tabBarPosition: TV ? 'left' : 'bottom', sceneStyle: { backgroundColor: c.background } }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="network" options={{ title: 'Network' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
